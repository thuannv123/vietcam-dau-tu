import { migrate } from './server/lib/db.js';
import { handle as authRoutes } from './server/routes/auth.js';
import { handle as adminRoutes } from './server/routes/admin.js';
import { handle as mediaRoutes } from './server/routes/media.js';
import { handle as investRoutes } from './server/routes/invest.js';
import { handlePage } from './server/pages.js';

const ROUTES = [authRoutes, mediaRoutes, investRoutes, adminRoutes];
const notFound = () => Response.json({ error: 'Không tìm thấy API' }, { status: 404 });

export async function handle(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    return handlePage(request, env, url, () => migrate(env));
  }

  try {
    await migrate(env);
  } catch (error) {
    console.error('[api] migrate thất bại: ' + String((error && error.message) || error));
    throw error; // api/index.js trả mã lỗi
  }

  const segments = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  try {
    for (const route of ROUTES) {
      const response = await route(request, env, segments, url);
      if (response) return response;
    }
    return notFound();
  } catch (error) {
    console.error('[api] ' + url.pathname + ' failed: ' + String((error && error.message) || error));
    return Response.json({ error: 'Đã có lỗi xảy ra, vui lòng thử lại' }, { status: 500 });
  }
}
