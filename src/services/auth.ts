// API đăng nhập khu quản trị.

import { get, post } from '../lib/api.ts';
import type { AuthResponse, MeResponse } from '../types/index.ts';

export const fetchMe = (): Promise<MeResponse> => get<MeResponse>('/auth/me');

export const login = (email: string, password: string): Promise<AuthResponse> =>
  post<AuthResponse>('/auth/login', { email, password });

export const changePassword = (current: string, next: string) =>
  post<{ ok: boolean; revoked: number }>('/auth/change-password', { current, next });

/** Thu hồi phiên trên server và xoá refresh cookie (cần header chống CSRF). */
export async function logout(token: string): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-VC-CSRF': '1' };
  if (token) headers.Authorization = 'Bearer ' + token;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: '{}',
    });
  } catch (_) {
    /* mất mạng: phía trình duyệt vẫn đăng xuất; refresh cookie tự hết hạn */
  }
}
