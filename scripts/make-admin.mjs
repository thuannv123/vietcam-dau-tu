// Tạo tài khoản Quản trị cấp cao đầu tiên, hoặc cấp lại quyền / mật khẩu khi không ai vào được /admin.
//   npm run admin -- ten@congty.vn "Họ tên"
// Mật khẩu được tạo ngẫu nhiên và CHỈ hiện một lần. Chạy sau khi website đã mở ít nhất một lần (để có bảng).
// Dùng DATABASE_URL trong .env.local; đặt chuỗi của Supabase để tạo cho website thật.

import postgres from 'postgres';
import { hashPassword } from '../server/lib/auth.js';
import { randomToken } from '../server/lib/jwt.js';

const email = String(process.argv[2] || '').trim().toLowerCase();
const name = String(process.argv[3] || 'Quản trị').trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('Cách dùng: npm run admin -- <email> "<họ tên>"'); process.exit(1); }
if (!process.env.DATABASE_URL) { console.error('Thiếu DATABASE_URL'); process.exit(1); }

const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} });
try {
  const [shop] = await sql`SELECT 1 FROM pg_tables WHERE schemaname = current_schema() AND tablename = 'products'`;
  if (shop) throw new Error('DATABASE_URL đang trỏ vào dữ liệu của web gạo. Dùng tài khoản web_dautu, xem README.');
  const password = randomToken(12);
  const hash = await hashPassword(password);
  const now = Math.floor(Date.now() / 1000);
  await sql.begin(async (tx) => {
    const [user] = await tx`INSERT INTO app_users (id, email, password_hash, name, role, status, created_at)
      VALUES (${crypto.randomUUID()}, ${email}, ${hash}, ${name}, 'super_admin', 'active', ${now})
      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'super_admin', status = 'active', failed_logins = 0, locked_until = 0
      RETURNING id`;
    await tx`INSERT INTO user_roles (user_id, role_key, granted_at) VALUES (${user.id}, 'customer', ${now}), (${user.id}, 'super_admin', ${now}) ON CONFLICT DO NOTHING`;
    await tx`UPDATE user_sessions SET revoked_at = ${now}, revoked_reason = 'password_reset' WHERE user_id = ${user.id} AND revoked_at IS NULL`;
  });
  console.log('Tài khoản: ' + email + '\nMật khẩu:  ' + password + '\nĐăng nhập ở /admin. Mật khẩu này không hiện lại.');
} catch (error) {
  console.error(error.code === '42P01' ? 'Database chưa có bảng. Mở website một lần rồi chạy lại.' : error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
