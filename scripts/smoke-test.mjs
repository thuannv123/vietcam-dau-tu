// Kiểm thử nhanh toàn bộ API trên một DB thật (Postgres local hoặc Supabase staging).
//   npm test                 → chạy với http://localhost:3400
//   BASE_URL=https://... npm test
// Tạo dữ liệu mẫu có tiền tố "smoke-" rồi XOÁ ở cuối. KHÔNG chạy trên DB production thật.

import postgres from 'postgres';

const BASE = (process.env.BASE_URL || 'http://localhost:3400').replace(/\/+$/, '');
// Chốt an toàn: bộ kiểm thử tạo rồi xoá dữ liệu — chỉ chạy trên DB máy cục bộ (Docker).
// Muốn chạy trên DB khác (staging) phải đặt rõ SMOKE_ALLOW_REMOTE=1.
{
  let dbHost = '';
  try { dbHost = new URL(process.env.DATABASE_URL || '').hostname; } catch (_) { dbHost = ''; }
  const LOCAL = /^(localhost|127\.0\.0\.1|::1|host\.docker\.internal)$/;
  let baseHost = '';
  try { baseHost = new URL(BASE).hostname; } catch (_) { baseHost = ''; }
  const local = LOCAL.test(dbHost) && LOCAL.test(baseHost);
  if (!local && process.env.SMOKE_ALLOW_REMOTE !== '1') {
    console.error('[smoke] DỪNG: DB (' + (dbHost || 'chưa đặt') + ') hoặc BASE_URL (' + (baseHost || '?') + ') không phải máy cục bộ. Bộ kiểm thử ghi và xoá dữ liệu — không chạy trên DB thật.');
    process.exit(2);
  }
}
const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} });
const run = Date.now().toString(36);
const runStartSec = Math.floor(Date.now() / 1000) - 1;
const results = [];
let token = '';
async function call(label, method, path, body, { expect = [200, 201], auth = true, form } = {}) {
  const headers = {};
  if (auth && token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + '/api' + path, { method, headers, body: payload });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch (_) { data = text; }
  const ok = expect.includes(res.status);
  results.push({ ok, label, status: res.status, note: ok ? '' : String((data && data.error) || text).slice(0, 140) });
  return data;
}

/** Gọi API đăng nhập/refresh trả về cả cookie refresh (HttpOnly) để kiểm tra luồng xoay vòng. */
async function rawAuth(path, { body, cookie, csrf = true, bearer } = {}) {
  const headers = { 'Content-Type': 'application/json', Origin: BASE };
  if (csrf) headers['X-VC-CSRF'] = '1';
  if (cookie) headers.Cookie = cookie;
  if (bearer) headers.Authorization = 'Bearer ' + bearer;
  const res = await fetch(BASE + '/api' + path, { method: 'POST', headers, body: JSON.stringify(body || {}) });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const raw = setCookies.map((c) => c.split(';')[0]).find((c) => /^vci_art=./.test(c)) || '';
  let data = null;
  try { data = await res.json(); } catch (_) { /* rỗng */ }
  return { status: res.status, data, cookie: raw, setCookies };
}

function check(label, condition, note = '') {
  results.push({ ok: Boolean(condition), label, status: '-', note: condition ? '' : note });
}

try {
  // ---------- đăng nhập & phân quyền ----------
  await fetch(BASE + '/'); // tạo bảng nếu database còn trống
  await fetch(BASE + '/api/invest');
  await sql`DELETE FROM _rate_limits`;
  const { hashPassword } = await import('../server/lib/auth.js');
  const password = 'smokepass123';
  const makeUser = async (suffix, role) => {
    const id = crypto.randomUUID();
    const email = 'smoke-' + run + suffix + '@test.local';
    await sql`INSERT INTO app_users (id, email, password_hash, name, role, created_at) VALUES (${id}, ${email}, ${await hashPassword(password)}, 'Smoke', ${role}, ${runStartSec})`;
    await sql`INSERT INTO user_roles (user_id, role_key, granted_at) VALUES (${id}, ${role}, ${runStartSec})`;
    return { id, email };
  };
  const boss = await makeUser('-boss', 'super_admin');
  const none = await makeUser('-none', 'customer');
  for (const [method, path] of [['GET', 'invest'], ['GET', 'staff'], ['GET', 'roles'], ['GET', 'audit'], ['GET', 'notifications'], ['POST', 'upload'], ['POST', 'invest/projects'], ['POST', 'staff']]) {
    await call('chưa đăng nhập: ' + method + ' ' + path + ' → 401', method, '/admin/' + path, method === 'POST' ? {} : undefined, { auth: false, expect: [401] });
  }
  await call('không mở đăng ký tài khoản → 404', 'POST', '/auth/signup', { email: 'x@test.local', password, name: 'X' }, { auth: false, expect: [404] });
  check('tài khoản không có quyền quản trị → 403', (await rawAuth('/auth/login', { body: { email: none.email, password } })).status === 403);
  check('sai mật khẩu → 401', (await rawAuth('/auth/login', { body: { email: boss.email, password: 'sai-mat-khau' } })).status === 401);
  const login = await rawAuth('/auth/login', { body: { email: boss.email, password } });
  token = login.data.accessToken;
  check('đăng nhập trả token và cookie HttpOnly', login.status === 200 && token && /HttpOnly/.test(login.setCookies.join()) && /SameSite=Strict/.test(login.setCookies.join()));
  const me = await call('thông tin tài khoản', 'GET', '/auth/me');
  check('đúng quyền Quản trị cấp cao', me.isAdmin && me.role === 'super_admin' && me.permissions['dau-tu'] === 'w');
  check('làm mới thiếu header chống CSRF → 403', (await rawAuth('/auth/refresh', { cookie: login.cookie, csrf: false })).status === 403);
  const renewed = await rawAuth('/auth/refresh', { cookie: login.cookie });
  check('làm mới phiên', renewed.status === 200 && renewed.data.accessToken && renewed.cookie !== login.cookie);
  {
    const forged = token.split('.').slice(0, 2).join('.') + '.chuky-gia';
    const res = await fetch(BASE + '/api/admin/staff', { headers: { Authorization: 'Bearer ' + forged } });
    check('token sửa chữ ký → 401', res.status === 401, String(res.status));
  }
  const bossToken = token;
  const role = await call('tạo vai trò chỉ xem', 'POST', '/admin/roles', { label: 'Smoke ' + run, description: '', permissions: { 'dau-tu': 'r' } });
  await call('phân hệ lạ → 400', 'POST', '/admin/roles', { label: 'Smoke x' + run, permissions: { 'don-hang': 'w' } }, { expect: [400] });
  const hired = await call('thêm nhân viên', 'POST', '/admin/staff', { email: 'smoke-' + run + '-nv@test.local', name: 'Smoke NV', phone: '', roles: [role.key] });
  await call('không tự khoá chính mình → 409', 'PATCH', '/admin/staff/' + boss.id, { status: 'locked' }, { expect: [409] });
  token = (await rawAuth('/auth/login', { body: { email: hired.staff.email, password: hired.password } })).data.accessToken;
  await call('nhân viên chỉ xem: đọc được', 'GET', '/admin/invest');
  await call('nhân viên chỉ xem: không sửa được', 'POST', '/admin/invest/projects', {}, { expect: [403] });
  await call('nhân viên chỉ xem: không tải ảnh được', 'POST', '/admin/upload', {}, { expect: [403] });
  await call('nhân viên chỉ xem: không vào được Nhân viên', 'GET', '/admin/staff', undefined, { expect: [403] });
  {
    const email = hired.staff.email;
    const next = 'smoke-moi-456';
    const other = (await rawAuth('/auth/login', { body: { email, password: hired.password } })).data.accessToken;
    await call('đổi mật khẩu: chưa đăng nhập → 401', 'POST', '/auth/change-password', { current: hired.password, next }, { auth: false, expect: [401] });
    await call('đổi mật khẩu: sai mật khẩu hiện tại → 400', 'POST', '/auth/change-password', { current: 'sai', next }, { expect: [400] });
    await call('đổi mật khẩu: mật khẩu mới quá ngắn → 400', 'POST', '/auth/change-password', { current: hired.password, next: '123' }, { expect: [400] });
    await call('đổi mật khẩu', 'POST', '/auth/change-password', { current: hired.password, next });
    await call('đổi mật khẩu: phiên hiện tại vẫn dùng được', 'GET', '/admin/invest');
    const mine = token;
    token = other;
    await call('đổi mật khẩu: thiết bị khác bị đăng xuất', 'GET', '/admin/invest', undefined, { expect: [401] });
    token = mine;
    check('đổi mật khẩu: mật khẩu cũ hết dùng được', (await rawAuth('/auth/login', { body: { email, password: hired.password } })).status === 401);
    check('đổi mật khẩu: đăng nhập bằng mật khẩu mới', (await rawAuth('/auth/login', { body: { email, password: next } })).status === 200);
  }
  const staffToken = token;
  token = bossToken;
  const audit = await call('nhật ký thao tác', 'GET', '/admin/audit?q=' + encodeURIComponent('Bị từ chối'));
  check('thao tác bị từ chối có ghi nhật ký', audit.logs.some((l) => l.actorEmail === hired.staff.email && l.status === 403));
  await call('đặt lại mật khẩu nhân viên', 'POST', '/admin/staff/' + hired.staff.id + '/reset-password', {});
  token = staffToken;
  await call('phiên cũ hết hiệu lực ngay sau khi đặt lại mật khẩu', 'GET', '/admin/invest', undefined, { expect: [401] });
  token = bossToken;
  {
    const wrong = [];
    for (let i = 0; i < 5; i += 1) wrong.push((await rawAuth('/auth/login', { body: { email: hired.staff.email, password: 'sai' } })).status);
    check('sai 5 lần → tạm khoá', wrong.join() === '401,401,401,401,429', wrong.join());
  }
  await call('khoá nhân viên', 'PATCH', '/admin/staff/' + hired.staff.id, { status: 'locked' });

  // ---------- ảnh tải lên ----------
  {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const send = (type, name) => { const form = new FormData(); form.append('file', new Blob([png], { type }), name); return form; };
    const up = await call('tải ảnh lên', 'POST', '/admin/upload', undefined, { form: send('image/png', 'a.png') });
    const got = await fetch(BASE + up.url);
    check('ảnh mở được công khai', got.status === 200 && got.headers.get('content-type') === 'image/png');
    const withImage = await call('giấy tờ: lưu kèm ảnh vừa tải lên', 'POST', '/admin/invest/docs', { title: 'Smoke ảnh ' + run, category: 'other', pages: [up.url], published: true });
    if (withImage && withImage.id) await call('giấy tờ: xoá mục thử', 'DELETE', '/admin/invest/docs/' + withImage.id);
    await call('tải tệp không phải ảnh → 400', 'POST', '/admin/upload', undefined, { form: send('text/html', 'a.html'), expect: [400] });
  }

  // ---------- trang ----------
  {
    const robots = await (await fetch(BASE + '/robots.txt')).text();
    check('robots.txt', robots.includes('Disallow: /admin') && robots.includes('/sitemap.xml'));
    const map = await (await fetch(BASE + '/sitemap.xml')).text();
    check('sitemap có dự án, không có bản nháp', map.includes('/du-an/chuoi-lua-gao-viet-cam') && !map.includes('long-phung') && !map.includes('tim-kiem'));
    const home = await (await fetch(BASE + '/')).text();
    check('trang chủ dựng sẵn nội dung', home.includes('<title>Việt Cam Đầu Tư') && home.includes('rel="canonical"'));
    const admin = await fetch(BASE + '/admin/nhan-vien');
    check('trang quản trị', admin.status === 200 && (await admin.text()).includes('noindex'));
  }

  // ---------- website đầu tư ----------
  {
    const T = 'Smoke dự án ' + run;
    const N = 'Smoke NĐT ' + run;
    const project = { title: T, category: 'factory', phase: 'active', summary: 'Mô tả ngắn cho dự án kiểm thử.', facts: [{ label: 'Quy mô', value: '1 ha' }], milestones: [], gallery: [], progress: 40, published: false };
    const lead0 = { name: N, phone: '0900 000 000', investorType: 'personal', consent: true };
    const made = await call('đầu tư: thêm dự án nháp', 'POST', '/admin/invest/projects', project);
    let site = await call('đầu tư: trang công khai', 'GET', '/invest', undefined, { auth: false });
    check('đầu tư: bản nháp không lộ ra ngoài', !JSON.stringify(site).includes(T));
    await call('đầu tư: quan tâm dự án nháp → 400', 'POST', '/invest/inquiries', { ...lead0, projectId: made.id }, { auth: false, expect: [400] });
    await call('đầu tư: ảnh javascript: → 400', 'POST', '/admin/invest/projects', { ...project, cover: 'javascript:alert(1)' }, { expect: [400] });
    await call('đầu tư: đăng khi thiếu mô tả → 400', 'PUT', '/admin/invest/projects/' + made.id, { ...project, summary: '', published: true }, { expect: [400] });
    await call('đầu tư: đăng dự án', 'PUT', '/admin/invest/projects/' + made.id, { ...project, published: true });
    site = await call('đầu tư: tải lại trang công khai', 'GET', '/invest', undefined, { auth: false });
    const shown = site.projects.find((p) => p.title === T);
    check('đầu tư: dự án đã đăng hiện đủ thông số', shown && shown.progress === 40 && shown.facts[0].value === '1 ha');
    const page = await fetch(BASE + '/du-an/' + shown.slug);
    check('đầu tư: trang dự án dựng sẵn tiêu đề', page.status === 200 && (await page.text()).includes('<title>' + T));
    for (const [path, name] of [['du-an', 'Dự án'], ['doi-tac', 'Đối tác'], ['gioi-thieu', 'Giới thiệu'], ['giay-to', 'Giấy tờ'], ['hop-tac', 'Hợp tác đầu tư'], ['linh-vuc', 'Lĩnh vực hoạt động'], ['linh-vuc/nong-nghiep', 'Nông nghiệp'], ['linh-vuc/cong-nghiep', 'Bất động sản, công nghiệp'], ['linh-vuc/thuong-mai', 'Thương mại, xuất nhập khẩu'], ['tin-tuc', 'Tin tức'], ['lien-he', 'Liên hệ đầu tư'], ['chinh-sach-bao-mat', 'Chính sách bảo mật'], ['tim-kiem?q=gao', 'Tìm kiếm']]) {
      const res = await fetch(BASE + '/' + path);
      check('đầu tư: trang ' + name, res.status === 200 && (await res.text()).includes('<title>' + name + ' — Việt Cam Đầu Tư</title>'), String(res.status));
    }
    check('đầu tư: trang lạ → 404', (await fetch(BASE + '/constructor')).status === 404);
    check('đầu tư: dự án không tồn tại → 404', (await fetch(BASE + '/du-an/khong-co')).status === 404);
    await call('đầu tư: thiếu đồng ý liên hệ → 400', 'POST', '/invest/inquiries', { ...lead0, consent: false }, { auth: false, expect: [400] });
    await call('đầu tư: nhà đầu tư để lại thông tin', 'POST', '/invest/inquiries', { ...lead0, projectId: made.id }, { auth: false });
    const adm = await call('đầu tư: admin xem danh sách', 'GET', '/admin/invest');
    const lead = adm.leads.find((l) => l.name === N);
    check('đầu tư: admin nhận đúng nhà đầu tư', lead && lead.phone === '0900000000' && lead.projectTitle === T && lead.status === 'new');
    await call('đầu tư: cập nhật nhà đầu tư', 'PATCH', '/admin/invest/leads/' + lead.id, { status: 'contacted', note: 'smoke' });
    await call('đầu tư: chưa đăng nhập không xem được nhà đầu tư', 'GET', '/admin/invest', undefined, { auth: false, expect: [401] });
    const doc = { title: T, kind: 'Giấy chứng nhận', category: 'license', issuedOn: '2026-01-15', pages: ['/images/chung-nhan/oto-1.jpg'], projectId: made.id, published: true };
    await call('đầu tư: đăng giấy tờ chưa có ảnh → 400', 'POST', '/admin/invest/docs', { ...doc, pages: [] }, { expect: [400] });
    const madeDoc = await call('đầu tư: thêm giấy tờ', 'POST', '/admin/invest/docs', doc);
    site = await call('đầu tư: giấy tờ ra trang công khai', 'GET', '/invest', undefined, { auth: false });
    check('đầu tư: giấy tờ đúng dự án, đúng ngày', site.docs.some((d) => d.id === madeDoc.id && d.projectId === made.id && d.issuedOn === '2026-01-15'));
    await call('đầu tư: ẩn giấy tờ', 'PUT', '/admin/invest/docs/' + madeDoc.id, { ...doc, published: false });
    site = await call('đầu tư: tải lại sau khi ẩn', 'GET', '/invest', undefined, { auth: false });
    check('đầu tư: giấy tờ ẩn không lộ ra ngoài', !site.docs.some((d) => d.id === madeDoc.id));
    await call('đầu tư: xoá giấy tờ', 'DELETE', '/admin/invest/docs/' + madeDoc.id);
    const post = { title: T, summary: 'Mô tả ngắn cho bài viết kiểm thử.', body: 'Nội dung bài viết kiểm thử, đủ dài để được phép đăng lên website.', postedOn: '2026-01-15', published: false };
    await call('đầu tư: bài viết thiếu ngày → 400', 'POST', '/admin/invest/news', { ...post, postedOn: '' }, { expect: [400] });
    const madePost = await call('đầu tư: thêm bài viết nháp', 'POST', '/admin/invest/news', post);
    site = await call('đầu tư: tin tức công khai', 'GET', '/invest', undefined, { auth: false });
    check('đầu tư: bài nháp không lộ ra ngoài', !site.news.some((n) => n.id === madePost.id));
    await call('đầu tư: đăng bài viết', 'PUT', '/admin/invest/news/' + madePost.id, { ...post, published: true });
    site = await call('đầu tư: tin tức sau khi đăng', 'GET', '/invest', undefined, { auth: false });
    const shownPost = site.news.find((n) => n.id === madePost.id);
    const postPage = await fetch(BASE + '/tin-tuc/' + shownPost.slug);
    check('đầu tư: trang bài viết dựng sẵn tiêu đề', postPage.status === 200 && (await postPage.text()).includes('<title>' + T));
    check('đầu tư: bài viết không tồn tại → 404', (await fetch(BASE + '/tin-tuc/khong-co')).status === 404);
    await call('đầu tư: xoá bài viết', 'DELETE', '/admin/invest/news/' + madePost.id);
    const oldSettings = adm.settings;
    await call('đầu tư: email nội dung trang sai → 400', 'PUT', '/admin/invest/settings', { email: 'sai' }, { expect: [400] });
    await call('đầu tư: ảnh đầu trang từ web ngoài → 400', 'PUT', '/admin/invest/settings', { heroImage: 'https://example.com/a.jpg' }, { expect: [400] });
    await call('đầu tư: lưu nội dung trang', 'PUT', '/admin/invest/settings', { ...oldSettings, headline: T, heroImage: '/images/dau-tu/bong-lua.jpg' });
    site = await call('đầu tư: nội dung trang mới', 'GET', '/invest', undefined, { auth: false });
    check('đầu tư: tiêu đề trang đổi theo admin', site.settings.headline === T && site.settings.heroImage === '/images/dau-tu/bong-lua.jpg');
    await call('đầu tư: trả lại nội dung trang', 'PUT', '/admin/invest/settings', oldSettings);
    await call('đầu tư: xoá nhà đầu tư', 'DELETE', '/admin/invest/leads/' + lead.id);
    await call('đầu tư: xoá dự án', 'DELETE', '/admin/invest/projects/' + made.id);
  }
} catch (error) {
  results.push({ ok: false, label: 'LỖI SCRIPT', status: '-', note: String(error.stack || error).slice(0, 300) });
} finally {
  // dọn dữ liệu kiểm thử
  try {
    await sql`DELETE FROM app_users WHERE email LIKE ${'smoke-' + run + '%'}`;
    await sql`DELETE FROM roles WHERE key LIKE 'custom_smoke%'`;
    await sql`DELETE FROM admin_notifications WHERE created_at >= ${runStartSec}`;
    for (const table of ['invest_projects', 'invest_docs', 'invest_news']) await sql`DELETE FROM ${sql(table)} WHERE title = ${'Smoke dự án ' + run}`;
    await sql`DELETE FROM invest_leads WHERE name = ${'Smoke NĐT ' + run}`;
    await sql`DELETE FROM _rate_limits`;
  } catch (error) {
    console.warn('[smoke] dọn dữ liệu lỗi: ' + error.message);
  }
  await sql.end();
}

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log((r.ok ? '  ✓ ' : '  ✗ ') + r.label + (r.status !== '-' ? ' [' + r.status + ']' : '') + (r.note ? '  → ' + r.note : ''));
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' đạt');
process.exit(failed.length ? 1 : 0);
