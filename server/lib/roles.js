// Vai trò & phân hệ MẶC ĐỊNH của khu quản trị.
// Vai trò và quyền thực tế nằm trong database (roles, role_permissions, user_roles — xem rbac.js), sửa được ở /admin/phan-quyen.
// Mỗi phân hệ một mức: 'r' = chỉ xem, 'w' = xem + thao tác. Không có = không thấy, API trả 403.

export const STAFF_ROLES = ['super_admin', 'admin', 'editor'];
/** Tài khoản đã gỡ hết quyền quản trị: không vào được /admin. */
export const CUSTOMER_ROLES = ['customer'];
export const LOCKED_PERMISSION_ROLES = ['super_admin', 'admin'];

export const ROLE_LABELS = {
  super_admin: 'Quản trị cấp cao',
  admin: 'Quản trị hệ thống',
  editor: 'Biên tập nội dung',
  customer: 'Không có quyền quản trị',
};

/** Danh sách phân hệ — key trùng với đường dẫn /admin/<key>. */
export const MODULE_KEYS = ['dau-tu', 'nhan-vien', 'phan-quyen', 'nhat-ky'];

const ALL = Object.fromEntries(MODULE_KEYS.map((key) => [key, 'w']));
const ROLE_PERMISSIONS = { super_admin: ALL, admin: ALL, editor: { 'dau-tu': 'w' } };

/** Bộ quyền khởi tạo của một vai trò hệ thống. */
export function permissionsFor(role) {
  return { ...(ROLE_PERMISSIONS[role] || {}) };
}

/** `permissions` là bảng quyền thực tế của người dùng (rbac.loadAccess). */
export function can(permissions, moduleKey, level) {
  const perm = permissions && permissions[moduleKey];
  if (perm !== 'r' && perm !== 'w') return false;
  return level === 'r' ? true : perm === 'w';
}

/** API /api/admin/<đầu> thuộc phân hệ nào. API lạ → không ai có quyền. */
export function modulesForEndpoint(rest) {
  return { invest: ['dau-tu'], upload: ['dau-tu'], staff: ['nhan-vien'], roles: ['phan-quyen'], audit: ['nhat-ky'] }[rest[0]] || [];
}
