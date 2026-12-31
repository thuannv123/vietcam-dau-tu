# Việt Cam Đầu Tư

Website giới thiệu dự án, đối tác, giấy tờ pháp lý và nhận thông tin nhà đầu tư. Tách khỏi web bán gạo: source và tài khoản quản trị riêng. Khi lên mạng dùng chung project Supabase với web gạo nhưng nằm trong schema `dautu` riêng.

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

Dùng chung project Supabase với web gạo, mỗi web một ngăn. Tài khoản `web_dautu` chỉ thấy schema `dautu`, không đọc được bảng của web gạo.

1. Supabase (project của web gạo) > SQL Editor: dán `docs/supabase-dung-chung.sql`, đổi mật khẩu, bấm Run.
2. Lấy chuỗi kết nối ở Connect > Transaction pooler (cổng 6543), rồi đổi hai chỗ: `postgres.<mã project>` thành `web_dautu.<mã project>`, và mật khẩu thành mật khẩu vừa đặt.
3. Vercel: Add New > Project, chọn repo này, điền các biến trong `.env.example` (trừ `LOCAL_STORAGE_DIR`). `APP_SESSION_SECRET` tạo chuỗi mới, không dùng lại của web gạo.
4. Mở website một lần để tạo bảng, rồi chạy `npm run admin` với `DATABASE_URL` ở bước 2.
5. Vercel > Settings > Domains: thêm tên miền, tạo bản ghi DNS theo hướng dẫn, rồi đặt `SITE_URL`.

Email báo nhà đầu tư mới: bật xác minh 2 bước cho Gmail gửi đi, tạo mật khẩu ứng dụng ở myaccount.google.com/apppasswords, điền `SMTP_USER`, `SMTP_PASS`, `LEAD_NOTIFY_EMAIL` trên Vercel rồi Redeploy. Bỏ trống thì không gửi, thông tin vẫn vào /admin.

Dán nhầm `DATABASE_URL` của web gạo thì website báo lỗi và dừng, không tạo bảng nào.

`SUPABASE_SERVICE_ROLE_KEY` có quyền trên cả project (gồm dữ liệu web gạo), chỉ dùng để lưu ảnh. Chỉ đặt trong Vercel, không gửi cho ai, không đưa vào source.
