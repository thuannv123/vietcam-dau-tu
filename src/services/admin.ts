// API khu quản trị dùng chung: tải ảnh, nhân viên, vai trò, nhật ký, thông báo. API nội dung website: services/invest.ts.

import { ApiError, authFetch, del, get, patch, post, put } from '../lib/api.ts';
import type { AuditResponse, RolesResponse, StaffMember, StaffResponse } from '../types/admin.ts';

type Query = Record<string, string | number | undefined>;

/** Cỡ trang tạm thời khi gom dữ liệu để xuất file (xem withExportPageSize). 0 = mặc định của server. */
let exportPageSize = 0;

/**
 * Gọi một hàm fetch danh sách với cỡ trang lớn (500). Cờ chỉ bật trong lúc hàm dựng URL
 * (đồng bộ, trước lần await đầu tiên) nên không ảnh hưởng request khác đang chạy song song.
 */
export function withExportPageSize<T>(call: () => Promise<T>): Promise<T> {
  exportPageSize = 500;
  try {
    return call();
  } finally {
    exportPageSize = 0;
  }
}

function qs(params: Query): string {
  const search = new URLSearchParams();
  if (exportPageSize && params.page !== undefined) search.set('size', String(exportPageSize));
  Object.keys(params).forEach((key) => {
    const value = params[key];
    if (value === undefined || value === '') return;
    search.set(key, String(value));
  });
  const text = search.toString();
  return text ? '?' + text : '';
}

export interface UploadResult {
  ok: boolean;
  key: string;
  url: string;
}

/** Tải ảnh từ máy lên kho công khai; trả về URL nội bộ. */
export async function uploadImage(file: File): Promise<UploadResult> {
  // Không đặt Content-Type: trình duyệt tự thêm boundary của multipart.
  const form = new FormData();
  form.append('file', file);

  let response: Response;
  try {
    response = await authFetch('/admin/upload', { method: 'POST', body: form });
  } catch (_) {
    throw new ApiError('Không tải được ảnh lên. Vui lòng kiểm tra mạng.');
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch (_) {
    data = null;
  }

  if (!response.ok) throw new ApiError((data && data.error) || 'Tải ảnh thất bại', response.status);
  return data as UploadResult;
}

// -------------------------------------------------------------- nhân viên & nhật ký

export const fetchStaff = (q = ''): Promise<StaffResponse> => get<StaffResponse>('/admin/staff' + qs({ q }));

export const createStaff = (payload: { email: string; name: string; phone: string; roles: string[] }) =>
  post<{ staff: StaffMember; password?: string; promoted?: boolean }>('/admin/staff', payload);

export const updateStaff = (id: string, payload: Partial<{ roles: string[]; status: string; name: string; phone: string }>) =>
  patch<{ staff: StaffMember; removed: boolean }>('/admin/staff/' + encodeURIComponent(id), payload);

export const revokeStaffSessions = (id: string) =>
  post<{ ok: boolean; revoked: number }>('/admin/staff/' + encodeURIComponent(id) + '/revoke-sessions', {});

export const fetchRoles = (): Promise<RolesResponse> => get<RolesResponse>('/admin/roles');

export const createRole = (payload: { label: string; description: string; permissions: Record<string, 'r' | 'w'> }) =>
  post<{ ok: boolean; key: string }>('/admin/roles', payload);

export const updateRole = (key: string, payload: { label?: string; description?: string; permissions?: Record<string, 'r' | 'w'> }) =>
  put<{ ok: boolean }>('/admin/roles/' + encodeURIComponent(key), payload);

export const deleteRole = (key: string) => del<{ ok: boolean }>('/admin/roles/' + encodeURIComponent(key));

export const resetStaffPassword = (id: string) =>
  post<{ ok: boolean; password: string }>('/admin/staff/' + encodeURIComponent(id) + '/reset-password', {});

export const fetchAudit = (params: { page?: number; q?: string; module?: string; actor?: string; denied?: string; from?: number; to?: number }) =>
  get<AuditResponse>('/admin/audit' + qs(params as Query));

// ---- Thông báo khu quản trị (server/routes/admin/notifications.js) ----
export interface AdminNotification {
  id: string;
  type: string;
  module: string;
  title: string;
  body: string;
  link: string;
  createdAt: number;
}
export interface AdminNotificationsResponse {
  items: AdminNotification[];
  unread: number;
  seenAt: number;
  now: number;
}
export const fetchNotifications = (after = 0): Promise<AdminNotificationsResponse> =>
  get<AdminNotificationsResponse>('/admin/notifications' + (after > 0 ? '?after=' + after : ''));
export const markNotificationsSeen = (): Promise<{ ok: boolean; seenAt: number }> =>
  post<{ ok: boolean; seenAt: number }>('/admin/notifications/seen', {});
