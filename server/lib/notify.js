// Thông báo cho khu quản trị (có nhà đầu tư để lại thông tin…). Nhân viên chỉ thấy thông báo của phân hệ mình được xem.
// notify() không bao giờ làm hỏng nghiệp vụ: lỗi ghi thông báo chỉ được ghi log.
// Trình duyệt hỏi thông báo mới định kỳ (routes/admin/notifications.js) vì Vercel không giữ kết nối lâu.

import { MODULE_KEYS } from './roles.js';

const RETENTION_DAYS = 90;

/**
 * Ghi một thông báo. n = { type, module, title, body?, link?, ref? }.
 * `env.waitUntil` (nếu nền tảng có) không cần: lệnh chèn rất nhẹ, chạy tuần tự để chắc chắn đã ghi trước khi hàm kết thúc.
 */
export async function notify(env, n) {
  try {
    if (!n || !MODULE_KEYS.includes(n.module)) throw new Error('module không hợp lệ: ' + (n && n.module));
    const now = Math.floor(Date.now() / 1000);
    await env.DB.prepare(
      'INSERT INTO admin_notifications (id, type, module, title, body, link, ref, created_at) VALUES (?,?,?,?,?,?,?,?)',
    ).bind(
      crypto.randomUUID(), String(n.type).slice(0, 40), n.module, String(n.title).slice(0, 160),
      n.body ? String(n.body).slice(0, 300) : null, n.link ? String(n.link).slice(0, 200) : null,
      n.ref ? String(n.ref).slice(0, 80) : null, now,
    ).run();
    // Dọn thông báo cũ thỉnh thoảng (khoảng 1/50 lần ghi) để bảng không phình mãi.
    if (Math.random() < 0.02) {
      await env.DB.prepare('DELETE FROM admin_notifications WHERE created_at < ?').bind(now - RETENTION_DAYS * 86400).run();
    }
  } catch (error) {
    console.error('[notify] không ghi được thông báo', (error && error.message) || error);
  }
}
