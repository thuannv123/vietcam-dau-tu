// Kiểu dữ liệu của khu quản trị: nhân viên, vai trò, nhật ký.

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: string;
  roleLabel: string;
  /** Mọi vai trò nhân viên của tài khoản (một người có thể kiêm nhiều bộ phận). */
  roles: string[];
  roleLabels: string[];
  status: 'active' | 'locked';
  createdAt: number;
  lastActiveAt: number | null;
  lastLoginAt: number | null;
  activeSessions: number;
}

export interface RoleDef {
  key: string;
  label: string;
  kind: 'staff' | 'customer';
  description: string;
  isSystem: boolean;
  permissionsLocked: boolean;
  permissions: Record<string, 'r' | 'w'>;
  members: number;
}

export interface RolesResponse {
  roles: RoleDef[];
  modules: string[];
}

export interface StaffRole {
  key: string;
  label: string;
  permissions: Record<string, 'r' | 'w'>;
}

export interface StaffResponse {
  staff: StaffMember[];
  roles: StaffRole[];
  modules: string[];
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  actorRoleLabel: string;
  module: string;
  action: string;
  target: string;
  summary: string;
  detail: string;
  ip: string;
  status: number;
  createdAt: number;
}

export interface AuditResponse {
  logs: AuditLog[];
  modules: string[];
  total: number;
  page: number;
  hasMore: boolean;
}
