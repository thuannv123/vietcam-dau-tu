// Router khu quản trị: (1) xác thực nhân viên, (2) kiểm tra quyền theo phân hệ (server/lib/roles.js),
// (3) ghi nhật ký mọi thao tác thay đổi dữ liệu, kể cả thao tác bị từ chối (server/lib/audit.js).

import { adminGuard } from '../lib/admin.js';
import { bad } from '../lib/http.js';
import { can, modulesForEndpoint } from '../lib/roles.js';
import { describe, writeAudit } from '../lib/audit.js';
import { saveImage } from './media.js';
import * as staff from './admin/staff.js';
import * as roles from './admin/roles.js';
import * as notifications from './admin/notifications.js';
import * as invest from './admin/invest.js';

const upload = {
  handle: (request, env, rest) => (rest[0] === 'upload' && !rest[1] && request.method === 'POST' ? saveImage(request, env, 'dau-tu') : null),
};
const MODULES = [upload, staff, roles, invest];

export async function handle(request, env, segments, url) {
  if (segments[0] !== 'admin') return null;
  const guard = await adminGuard(request, env);
  if (!guard.ok) return guard.response;

  const rest = segments.slice(1);
  if (!rest.length) return null;
  // Mọi nhân viên đều gọi được; server tự lọc theo phân hệ được xem.
  if (rest[0] === 'notifications') return notifications.handle(request, env, rest, url, guard);

  const method = request.method;
  const level = method === 'GET' ? 'r' : 'w';
  const audited = level === 'w';
  const actor = { ...guard.user, role: guard.role };
  let body;
  if (audited && rest[0] !== 'upload') {
    try { body = await request.clone().json(); } catch (_) { body = undefined; }
  }
  const info = describe(method, rest);

  if (!modulesForEndpoint(rest).some((key) => can(guard.permissions, key, level))) {
    if (audited) await writeAudit(env, request, { actor, ...info, summary: 'Bị từ chối: ' + info.summary, detail: body, status: 403 });
    return bad(audited ? 'Tài khoản của bạn chỉ được xem, không được thay đổi dữ liệu ở mục này' : 'Tài khoản của bạn không có quyền truy cập mục này', 403);
  }

  for (const module of MODULES) {
    const response = await module.handle(request, env, rest, url, guard);
    if (response) {
      if (audited) await writeAudit(env, request, { actor, ...info, detail: body, status: response.status });
      return response;
    }
  }
  return null;
}
