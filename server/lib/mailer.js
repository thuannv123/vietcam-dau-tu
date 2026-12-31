// Gửi email báo có nhà đầu tư mới, qua SMTP (mặc định Gmail + mật khẩu ứng dụng).
// Chưa đặt SMTP_USER / SMTP_PASS / LEAD_NOTIFY_EMAIL thì bỏ qua. Lỗi gửi chỉ ghi log: thông tin nhà đầu tư đã lưu trong database.

import { INVESTOR_TYPE_LABELS } from './invest.js';

const oneLine = (text) => String(text || '').replace(/\s+/g, ' ').trim();

export async function mailNewLead(env, lead, siteUrl) {
  const c = env.MAIL;
  if (!c || !c.user || !c.pass || !c.to) return false;
  try {
    const { default: nodemailer } = await import('nodemailer');
    const transport = nodemailer.createTransport({
      host: c.host, port: c.port, secure: c.port === 465, requireTLS: c.port === 587, auth: { user: c.user, pass: c.pass },
      // Người gửi form đang chờ: máy chủ email chậm thì bỏ qua.
      connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 7000,
    });
    const rows = [
      ['Họ tên', lead.name], ['Điện thoại', lead.phone], ['Email', lead.email], ['Công ty', lead.company],
      ['Là', INVESTOR_TYPE_LABELS[lead.type]], ['Dự án quan tâm', lead.project || 'Chưa chọn, muốn được tư vấn'],
    ].filter(([, value]) => value).map(([label, value]) => label + ': ' + oneLine(value));
    await transport.sendMail({
      from: { name: 'Việt Cam Đầu Tư', address: c.user },
      to: c.to,
      replyTo: lead.email || undefined,
      subject: 'Nhà đầu tư mới: ' + oneLine(lead.name) + (lead.project ? ' — ' + oneLine(lead.project) : ''),
      text: rows.join('\n') + (lead.message ? '\n\nNội dung:\n' + lead.message : '') + '\n\nXem và cập nhật: ' + siteUrl + '/admin/nha-dau-tu\n',
    });
    return true;
  } catch (error) {
    console.error('[email] không gửi được: ' + String((error && (error.code || error.message)) || error));
    return false;
  }
}
