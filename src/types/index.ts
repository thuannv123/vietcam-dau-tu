// Kiểu dữ liệu phiên đăng nhập.

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: string;
  /** Mọi vai trò của tài khoản (khách / sỉ / đại lý / nhân viên…). */
  roles?: string[];
}

/** Quyền theo phân hệ quản trị: 'r' = chỉ xem, 'w' = xem + thao tác. */
export type PermissionMap = Record<string, 'r' | 'w'>;

export interface SessionState {
  user: PublicUser | null;
  /** true = đang đăng nhập phiên QUẢN TRỊ bằng tài khoản nhân viên (/admin). */
  isAdmin: boolean;
  /** true = tài khoản có vai trò nhân viên (dù đang ở phiên mua hàng) — để hiện link "Quản trị". */
  isStaff?: boolean;
  loaded: boolean;
  role?: string;
  roleLabel?: string;
  permissions?: PermissionMap;
}

export interface MeResponse {
  user: PublicUser | null;
  isAdmin: boolean;
  isStaff?: boolean;
  roles?: { key: string; label: string; kind: string }[];
  role?: string;
  roleLabel?: string;
  permissions?: PermissionMap;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: PublicUser;
}
