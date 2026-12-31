// Dựng đối tượng `env` từ biến môi trường Node. Dùng chung cho Vercel Function (api/index.js) và server chạy máy (scripts/dev-server.mjs).
//
//   DATABASE_URL               chuỗi kết nối Postgres (Supabase: Transaction pooler, cổng 6543)   [bắt buộc]
//   APP_SESSION_SECRET         khoá ký phiên đăng nhập, chuỗi ngẫu nhiên dài                      [bắt buộc]
//   SITE_URL                   tên miền chính, vd https://vietcam360.vn (dùng cho canonical, sitemap)
//   SUPABASE_URL               https://<project>.supabase.co                                      [ảnh tải lên]
//   SUPABASE_SERVICE_ROLE_KEY  khoá service role, CHỈ đặt ở server
//   SUPABASE_STORAGE_BUCKET    tên bucket ảnh, mặc định "dautu-media"
//   SMTP_USER, SMTP_PASS       hộp thư gửi thông báo (Gmail: mật khẩu ứng dụng). SMTP_HOST, SMTP_PORT nếu không dùng Gmail
//   LEAD_NOTIFY_EMAIL          nơi nhận email khi có nhà đầu tư mới, nhiều địa chỉ cách nhau bằng dấu phẩy
//   LOCAL_STORAGE_DIR          chạy máy không có Supabase: lưu ảnh vào thư mục này

import path from 'node:path';
import { createPgClient, PgD1 } from './pg-d1.js';
import { PgKv, PgRateLimiter, SupabaseBucket, FsBucket } from './services.js';
import { setRateLimiter } from '../lib/http.js';

let cached = null;

/**
 * Supabase pooler cổng 5432 (chế độ session) chỉ cho ~15 kết nối cùng lúc. Function Vercel bị đóng băng
 * vẫn giữ kết nối, nên hạn mức cạn dần → lỗi XX000 "max clients reached" và cả web báo 500.
 * Tự chuyển sang cổng 6543 (chế độ transaction — Supabase khuyên dùng cho serverless). Code đã tương
 * thích (prepare: false, transaction gói gọn trong batch). Đặt PG_KEEP_SESSION_PORT=1 để giữ nguyên.
 */
function poolerUrl(raw) {
  try {
    const url = new URL(raw);
    if (/\.pooler\.supabase\.com$/.test(url.hostname) && url.port === '5432' && !process.env.PG_KEEP_SESSION_PORT) {
      url.port = '6543';
      return url.toString();
    }
  } catch {
    /* chuỗi lạ: dùng nguyên */
  }
  return raw;
}

export function getEnv(source = process.env) {
  if (cached) return cached;

  if (!source.DATABASE_URL) throw new Error('Thiếu biến môi trường DATABASE_URL');
  if (!source.APP_SESSION_SECRET) throw new Error('Thiếu biến môi trường APP_SESSION_SECRET');

  // Trên Vercel mỗi bản function chạy một yêu cầu mỗi lúc và có thể bị đóng băng mà vẫn giữ kết nối:
  // mặc định 2 kết nối/bản để không làm cạn hạn mức của Supabase.
  const sql = createPgClient(poolerUrl(source.DATABASE_URL), { max: Number(source.PG_POOL_MAX) || (source.VERCEL ? 2 : 5) });

  let storage = null;
  if (source.SUPABASE_URL && source.SUPABASE_SERVICE_ROLE_KEY) {
    storage = new SupabaseBucket({
      url: source.SUPABASE_URL,
      serviceKey: source.SUPABASE_SERVICE_ROLE_KEY,
      bucket: source.SUPABASE_STORAGE_BUCKET || 'dautu-media',
    });
  } else if (source.LOCAL_STORAGE_DIR) {
    storage = new FsBucket(path.resolve(source.LOCAL_STORAGE_DIR));
  }

  const limiter = new PgRateLimiter(sql);
  setRateLimiter((key, limit, windowSeconds) => limiter.check(key, limit, windowSeconds));

  cached = {
    DB: new PgD1(sql),
    KV: new PgKv(sql),
    SHARED_STORAGE: storage,
    APP_ID: source.APP_ID || 'vietcam-dau-tu',
    APP_SESSION_SECRET: source.APP_SESSION_SECRET,
    SITE_URL: String(source.SITE_URL || '').replace(/\/+$/, ''),
    MAIL: {
      host: source.SMTP_HOST || 'smtp.gmail.com',
      port: Number(source.SMTP_PORT) || 465,
      user: String(source.SMTP_USER || '').trim(),
      pass: String(source.SMTP_PASS || '').replace(/\s+/g, ''), // Google hiện mật khẩu ứng dụng kèm dấu cách
      to: String(source.LEAD_NOTIFY_EMAIL || '').trim(),
    },
    _sql: sql,
  };
  return cached;
}
