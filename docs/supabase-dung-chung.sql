-- Tạo ngăn riêng cho website đầu tư trong project Supabase đang dùng của web gạo.
-- Cách dùng: Supabase > SQL Editor > New query, dán toàn bộ, ĐỔI MẬT KHẨU ở dòng bên dưới, bấm Run. Chỉ chạy một lần.
--
-- Tạo ra: tài khoản "web_dautu", schema "dautu" và kho ảnh riêng tư "dautu-media".
-- Không sửa bảng nào của web gạo. Tài khoản web_dautu không đọc, không ghi được bảng của web gạo.

BEGIN;

-- Mật khẩu: ít nhất 24 ký tự, chỉ dùng chữ và số để khỏi lỗi khi ghép vào chuỗi kết nối.
CREATE ROLE web_dautu LOGIN PASSWORD 'DOI_MAT_KHAU_O_DAY' NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 20;
GRANT web_dautu TO CURRENT_USER;

CREATE SCHEMA dautu AUTHORIZATION web_dautu;
-- Mọi câu lệnh của website đầu tư tự chạy trong schema này.
ALTER ROLE web_dautu SET search_path = dautu;

INSERT INTO storage.buckets (id, name, public) VALUES ('dautu-media', 'dautu-media', false);

COMMIT;
