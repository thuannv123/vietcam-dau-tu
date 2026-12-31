// Nhật ký thao tác (audit trail) — ai, lúc nào, làm gì, trên đối tượng nào.
//
// Ghi TỰ ĐỘNG ở router quản trị cho mọi request thay đổi dữ liệu (POST/PATCH/PUT/DELETE), kể cả
// request bị từ chối vì thiếu quyền — để phát hiện người cố làm việc ngoài phạm vi. Bảng audit_logs
// chỉ cho thêm (trigger Postgres chặn UPDATE/DELETE), không có API sửa/xoá.

import { clientIp } from './http.js';

const SENSITIVE_KEYS = /password|passwd|token|secret|salt|hash|apikey|api_key/i;
const MAX_DETAIL = 4000;

const MODULE_LABELS = { upload: 'Tải ảnh', staff: 'Nhân viên', roles: 'Vai trò & phân quyền', invest: 'Website', auth: 'Đăng nhập' };

const METHOD_LABELS = { POST: 'Tạo / thực hiện', PATCH: 'Cập nhật', PUT: 'Cập nhật', DELETE: 'Xoá / ẩn' };

/** Bỏ mật khẩu / token khỏi dữ liệu trước khi lưu, cắt ngắn chuỗi dài. */
export function sanitize(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '…';
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitize(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_KEYS.test(key) ? '***' : sanitize(item, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string' && value.length > 300) return value.slice(0, 300) + '…';
  return value;
}

/** Câu mô tả riêng cho các thao tác hay gặp: "<module> <METHOD> <có id?>". */
const SPECIFIC = {
  'upload POST': 'Tải ảnh lên',
  'staff POST': 'Thêm nhân viên',
  'staff PATCH id': 'Cập nhật nhân viên',
  'roles POST': 'Tạo vai trò',
  'roles PUT id': 'Sửa vai trò / phân quyền',
  'roles DELETE id': 'Xoá vai trò',
};

export function describe(method, rest) {
  const head = rest[0] || '';
  const target = rest.slice(1).filter((part) => part && !['reset-password', 'revoke-sessions', 'reorder'].includes(part)).join('/').slice(0, 120);
  let summary = SPECIFIC[head + ' ' + method + (rest[1] ? ' id' : '')] || '';
  if (head === 'staff' && rest[2] === 'reset-password') summary = 'Đặt lại mật khẩu nhân viên';
  if (head === 'staff' && rest[2] === 'revoke-sessions') summary = 'Thu hồi phiên đăng nhập';
  if (head === 'invest') {
    const what = { projects: 'dự án', partners: 'đối tác', docs: 'giấy tờ', news: 'bài viết', settings: 'nội dung trang', leads: 'nhà đầu tư' }[rest[1]] || '';
    const verb = rest[2] === 'reorder' ? 'Sắp xếp' : { POST: 'Thêm', PUT: 'Sửa', PATCH: 'Cập nhật', DELETE: 'Xoá' }[method] || 'Xem';
    summary = verb + ' ' + what;
  }
  if (!summary) summary = (METHOD_LABELS[method] || method) + ' ' + (MODULE_LABELS[head] || head).toLowerCase();
  const action = summary;
  if (target) summary += ' ' + target;
  return { module: head || 'admin', action, target, summary };
}

/**
 * Ghi một dòng nhật ký. Không bao giờ ném lỗi ra ngoài: hỏng nhật ký không được làm hỏng
 * nghiệp vụ, nhưng được log ra console để vận hành phát hiện.
 */
export async function writeAudit(env, request, entry) {
  try {
    const actor = entry.actor || null;
    let detail = entry.detail === undefined ? null : JSON.stringify(sanitize(entry.detail));
    if (detail && detail.length > MAX_DETAIL) detail = detail.slice(0, MAX_DETAIL) + '…';
    await env.DB.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_email, actor_role, module, action, target, summary, detail, ip, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(
      crypto.randomUUID(),
      actor ? actor.id : null,
      actor ? actor.email : entry.email || null,
      actor ? actor.role : null,
      entry.module,
      entry.action,
      entry.target || null,
      String(entry.summary || '').slice(0, 300),
      detail,
      clientIp(request) || null,
      entry.status || 200,
      Math.floor(Date.now() / 1000),
    ).run();
  } catch (error) {
    console.error('[audit] write failed: ' + String((error && error.message) || error));
  }
}
