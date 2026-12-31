# Việt Cam Đầu Tư

Website giới thiệu dự án, đối tác, giấy tờ pháp lý và nhận thông tin nhà đầu tư. Tách khỏi web bán gạo: source, tài khoản quản trị và database riêng.

## Chạy trên máy

```
npm install
copy .env.example .env.local     (đổi APP_SESSION_SECRET)
npm run db:up                    (cần Docker Desktop)
npm run dev                      http://localhost:3400
npm run admin -- ten@congty.vn "Họ tên"    tạo tài khoản quản trị, đăng nhập ở /admin
npm test                         kiểm thử API, chạy khi npm run dev đang mở
```

## Cấu trúc

| Chỗ | Việc |
|---|---|
| `src/invest/` | Website công khai. Nội dung cố định (lĩnh vực, câu hỏi thường gặp, dấu mốc) ở `content.ts` |
| `src/lib/brand-data.js` | Tên công ty, hotline, địa chỉ, mã số thuế |
| `src/admin/`, `src/features/admin/` | Khu quản trị |
| `styles/main.css` | Bảng màu ở `:root` |
| `server/pages.js` | Trang dựng sẵn cho Google, Zalo, Facebook; sitemap |
| `server/lib/db.js`, `seed.js` | Bảng dữ liệu và nội dung ban đầu |
| `public/images/dau-tu/` | Ảnh nền (Unsplash, ảnh minh hoạ) và ảnh ruộng lúa |

## Đưa lên mạng

1. Supabase: tạo project mới, tạo bucket công khai tên `media`.
2. Vercel: Add New > Project, chọn repo này, điền các biến trong `.env.example` (trừ `LOCAL_STORAGE_DIR`).
3. Mở website một lần để tạo bảng, rồi chạy `npm run admin` với `DATABASE_URL` của Supabase.
4. Vercel > Settings > Domains: thêm tên miền, tạo bản ghi DNS theo hướng dẫn, rồi đặt `SITE_URL`.
