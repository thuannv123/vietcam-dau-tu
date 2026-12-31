// /api/auth/* — đăng nhập, làm mới token, đăng xuất, quản lý phiên đăng nhập.
// Cơ chế token: xem server/lib/auth.js.

import { json, bad, cleanText, checkRateLimit, clientIp } from '../lib/http.js';
import {
  verifyPassword, hashPassword, passwordProblem, currentUser, createSession, rotateRefresh,
  revokeSession, revokeUserSessions, sessionFromRefresh, refreshCookie, clearRefreshCookie, readCookie, csrfOk,
  authConfig, COOKIE_NAMES,
} from '../lib/auth.js';
import { loadAccess } from '../lib/rbac.js';
import { writeAudit } from '../lib/audit.js';

const nowSec = () => Math.floor(Date.now() / 1000);

export function publicUser(user, access) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone || '',
    role: access ? access.primaryRole : user.role,
    roles: access ? access.roleKeys : [user.role],
  };
}

/** Trả token cho trình duyệt: access token trong JSON, refresh token trong cookie HttpOnly. */
function tokenResponse(request, audience, session, payload, status = 200) {
  return new Response(JSON.stringify({ ...payload, accessToken: session.accessToken, expiresIn: session.expiresIn }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Set-Cookie': refreshCookie(request, audience, session.refreshToken, session.refreshTtl),
    },
  });
}

function withClearedCookie(request, audience, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Set-Cookie': clearRefreshCookie(request, audience),
    },
  });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch (_) {
    return null;
  }
}

function describeAgent(ua) {
  const s = String(ua || '');
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\//.test(s) ? 'Opera' : /Chrome\//.test(s) ? 'Chrome'
    : /Firefox\//.test(s) ? 'Firefox' : /Safari\//.test(s) ? 'Safari' : 'Trình duyệt';
  const os = /Windows/.test(s) ? 'Windows' : /Android/.test(s) ? 'Android' : /iPhone|iPad|iOS/.test(s) ? 'iOS'
    : /Mac OS X/.test(s) ? 'macOS' : /Linux/.test(s) ? 'Linux' : '';
  return os ? browser + ' · ' + os : browser;
}

// ---------------------------------------------------------------- đăng nhập

async function login(request, env) {
  const body = await readJson(request);
  if (!body) return bad('Dữ liệu không hợp lệ');
  const audience = 'admin';
  const email = cleanText(body.email, 160).toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) return bad('Vui lòng nhập email và mật khẩu');

  // Chặn dò hàng loạt từ một địa chỉ IP (kể cả email không tồn tại).
  if (!(await checkRateLimit(request, 'login-ip:' + clientIp(request), 30, 900))) {
    return bad('Bạn thử đăng nhập quá nhiều lần, vui lòng quay lại sau ít phút', 429);
  }

  const config = authConfig(env);
  const now = nowSec();
  const user = await env.DB.prepare('SELECT * FROM app_users WHERE email = ?').bind(email).first();
  if (!user) return bad('Email hoặc mật khẩu không đúng', 401);

  const lockedFor = Number(user.locked_until || 0) - now;
  if (lockedFor > 0) {
    return bad('Tài khoản tạm khoá do đăng nhập sai nhiều lần. Vui lòng thử lại sau ' + Math.ceil(lockedFor / 60) + ' phút.', 429);
  }

  const ok = await verifyPassword(password, user.password_hash);
  const access = await loadAccess(env, user.id);
  const actor = { id: user.id, email: user.email, role: access.primaryRole };

  if (!ok) {
    const failed = Number(user.failed_logins || 0) + 1;
    const lock = failed >= config.maxFailed;
    await env.DB.prepare('UPDATE app_users SET failed_logins = ?, locked_until = ? WHERE id = ?')
      .bind(lock ? 0 : failed, lock ? now + config.lockSeconds : 0, user.id).run();
    if (lock) {
      await writeAudit(env, request, {
        actor, module: 'auth', action: 'Tạm khoá đăng nhập',
        summary: 'Sai mật khẩu ' + config.maxFailed + ' lần liên tiếp — tạm khoá ' + Math.round(config.lockSeconds / 60) + ' phút',
        status: 429,
      });
      return bad('Sai mật khẩu quá nhiều lần. Tài khoản tạm khoá ' + Math.round(config.lockSeconds / 60) + ' phút.', 429);
    }
    // Đăng nhập sai vào tài khoản nhân viên → ghi nhật ký (dấu hiệu dò mật khẩu).
    if (access.isStaff) {
      await writeAudit(env, request, { actor, module: 'auth', action: 'Đăng nhập sai', summary: 'Đăng nhập sai mật khẩu', status: 401 });
    }
    return bad('Email hoặc mật khẩu không đúng', 401);
  }

  if (user.status === 'locked') return bad('Tài khoản đã bị khoá. Vui lòng liên hệ quản trị viên.', 403);
  if (!access.isStaff) {
    return bad('Tài khoản này không có quyền quản trị', 403);
  }

  await env.DB.prepare('UPDATE app_users SET failed_logins = 0, locked_until = 0, last_login_at = ? WHERE id = ?')
    .bind(now, user.id).run();

  if (access.isStaff) {
    await writeAudit(env, request, {
      actor, module: 'auth', action: 'Đăng nhập',
      summary: 'Đăng nhập khu quản trị',
    });
  }

  const session = await createSession(env, request, user.id, audience);
  return tokenResponse(request, audience, session, { user: publicUser(user, access) });
}

// ---------------------------------------------------------------- làm mới / đăng xuất

async function refresh(request, env) {
  if (!csrfOk(request)) return bad('Yêu cầu không hợp lệ', 403);
  const audience = 'admin';
  const raw = readCookie(request, COOKIE_NAMES[audience]);
  // Chưa từng đăng nhập (không có cookie) là trạng thái bình thường, không phải lỗi → 200 không token.
  if (!raw) return json({ ok: false, accessToken: null }, 200, { 'Cache-Control': 'no-store' });

  const result = await rotateRefresh(env, request, raw, audience);
  if (result.ok) return tokenResponse(request, audience, result, { ok: true });
  // Tab khác vừa làm mới cùng lúc: cookie mới đã về trình duyệt → client thử lại một lần.
  if (result.reason === 'retry') return json({ error: 'Đang làm mới phiên, vui lòng thử lại', retry: true }, 409);
  if (result.reason === 'reuse') {
    const user = await env.DB.prepare('SELECT id, email, role FROM app_users WHERE id = ?').bind(result.userId).first();
    if (user) {
      await writeAudit(env, request, {
        actor: { id: user.id, email: user.email, role: user.role }, module: 'auth', action: 'Thu hồi phiên',
        summary: 'Refresh token đã dùng bị dùng lại — nghi bị đánh cắp, đã thu hồi phiên', status: 401,
      });
    }
  }
  return withClearedCookie(request, audience, { error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' }, 401);
}

async function logout(request, env) {
  if (!csrfOk(request)) return bad('Yêu cầu không hợp lệ', 403);
  const audience = 'admin';
  const fromCookie = await sessionFromRefresh(env, readCookie(request, COOKIE_NAMES[audience]));
  if (fromCookie) await revokeSession(env, fromCookie.id, 'logout');
  // Access token còn trong bộ nhớ của tab → thu hồi luôn phiên của nó (nếu khác).
  const user = await currentUser(request, env, [audience]);
  if (user && (!fromCookie || user.session_id !== fromCookie.id)) await revokeSession(env, user.session_id, 'logout');
  return withClearedCookie(request, audience, { ok: true });
}

// ---------------------------------------------------------------- thông tin & phiên của tôi

async function me(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ user: null, isAdmin: false });
  const access = await loadAccess(env, user.id);
  const isAdmin = access.isStaff;
  return json({
    user: publicUser(user, access),
    isAdmin,
    isStaff: access.isStaff,
    role: access.primaryRole,
    roleLabel: access.primaryLabel,
    roles: access.roles,
    permissions: isAdmin ? access.permissions : {},
  });
}

/** Tự đổi mật khẩu: cần mật khẩu hiện tại. Giữ phiên này, thu hồi mọi phiên khác. */
async function changePassword(request, env, user) {
  const body = await readJson(request);
  if (!body) return bad('Dữ liệu không hợp lệ');
  if (!(await checkRateLimit(request, 'change-password:' + user.id, 10, 900))) {
    return bad('Bạn thử quá nhiều lần, vui lòng quay lại sau ít phút', 429);
  }
  const next = String(body.next || '');
  const row = await env.DB.prepare('SELECT password_hash FROM app_users WHERE id = ?').bind(user.id).first();
  const actor = { id: user.id, email: user.email, role: user.role };
  // 400 chứ không 401: 401 làm trình duyệt tưởng hết phiên.
  if (!row || !(await verifyPassword(String(body.current || ''), row.password_hash))) {
    await writeAudit(env, request, { actor, module: 'auth', action: 'Đổi mật khẩu', summary: 'Đổi mật khẩu thất bại: sai mật khẩu hiện tại', status: 400 });
    return bad('Mật khẩu hiện tại không đúng');
  }
  const problem = passwordProblem(next);
  if (problem) return bad(problem);
  if (next === String(body.current)) return bad('Mật khẩu mới phải khác mật khẩu hiện tại');
  await env.DB.prepare('UPDATE app_users SET password_hash = ?, failed_logins = 0, locked_until = 0 WHERE id = ?')
    .bind(await hashPassword(next), user.id).run();
  const revoked = await revokeUserSessions(env, user.id, 'password_change', user.session_id);
  await writeAudit(env, request, { actor, module: 'auth', action: 'Đổi mật khẩu', summary: 'Tự đổi mật khẩu' });
  return json({ ok: true, revoked }, 200, { 'Cache-Control': 'no-store' });
}

async function listMySessions(request, env, user) {
  const { results } = await env.DB.prepare(
    `SELECT id, audience, created_at, last_used_at, expires_at, ip, user_agent FROM user_sessions
     WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_used_at DESC LIMIT 50`,
  ).bind(user.id, nowSec()).all();
  return json({
    sessions: (results || []).map((s) => ({
      id: s.id,
      audience: s.audience,
      device: describeAgent(s.user_agent),
      ip: s.ip || '',
      createdAt: Number(s.created_at),
      lastUsedAt: Number(s.last_used_at),
      expiresAt: Number(s.expires_at),
      current: s.id === user.session_id,
    })),
  });
}

export async function handle(request, env, segments) {
  if (segments[0] !== 'auth') return null;
  const action = segments[1];
  const method = request.method;

  if (action === 'login' && method === 'POST') return login(request, env);
  if (action === 'refresh' && method === 'POST') return refresh(request, env);
  if (action === 'logout' && method === 'POST') return logout(request, env);
  if (action === 'me' && method === 'GET') return me(request, env);

  if (action === 'change-password' && method === 'POST') {
    const user = await currentUser(request, env);
    return user ? changePassword(request, env, user) : bad('Vui lòng đăng nhập để tiếp tục', 401);
  }

  if (action === 'sessions') {
    const user = await currentUser(request, env);
    if (!user) return bad('Vui lòng đăng nhập để tiếp tục', 401);
    if (!segments[2] && method === 'GET') return listMySessions(request, env, user);
    // Đăng xuất mọi thiết bị khác (giữ phiên hiện tại).
    if (segments[2] === 'revoke-others' && method === 'POST') {
      const count = await revokeUserSessions(env, user.id, 'user_revoke', user.session_id);
      return json({ ok: true, revoked: count });
    }
    if (segments[2] && !segments[3] && method === 'DELETE') {
      const row = await env.DB.prepare('SELECT id FROM user_sessions WHERE id = ? AND user_id = ?').bind(segments[2], user.id).first();
      if (!row) return bad('Không tìm thấy phiên đăng nhập', 404);
      await revokeSession(env, row.id, 'user_revoke');
      return json({ ok: true, current: row.id === user.session_id });
    }
  }
  return null;
}
