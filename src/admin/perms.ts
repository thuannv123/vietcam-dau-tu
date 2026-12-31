// Quyền của nhân viên đang đăng nhập, theo phân hệ (/admin/<key>). Bảng quyền do server trả về ở
// /api/auth/me (server/lib/roles.js) — UI chỉ dùng để ẩn menu / nút; server vẫn kiểm tra lại.

import { getSession } from '../features/auth/store.ts';

export function permissionOf(key: string): 'r' | 'w' | undefined {
  const perms = getSession().permissions || {};
  return perms[key];
}

export function canRead(key: string): boolean {
  return !!permissionOf(key);
}

export function canWrite(key: string): boolean {
  return permissionOf(key) === 'w';
}

/** Tên hiển thị của từng quyền (khớp server/lib/roles.js MODULE_KEYS). */
export const PERMISSION_LABELS: Record<string, string> = {
  'dau-tu': 'Nội dung website (dự án, đối tác, giấy tờ, tin tức, nhà đầu tư quan tâm)',
  'nhan-vien': 'Nhân viên',
  'phan-quyen': 'Vai trò & phân quyền',
  'nhat-ky': 'Nhật ký thao tác',
};
