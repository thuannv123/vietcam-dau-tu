// Nội dung ban đầu, chỉ nạp MỘT lần khi database còn trống (server/lib/db.js). Sau đó mọi thứ sửa trong /admin.
export const SEED = {
  "projects": [
    {
      "id": "khu-cong-nghiep-long-phung",
      "slug": "khu-cong-nghiep-long-phung",
      "title": "Khu công nghiệp Long Phụng",
      "category": "industrial",
      "phase": "planning",
      "location": "",
      "summary": "",
      "body": "",
      "cover": "",
      "gallery": "[]",
      "facts": "[]",
      "milestones": "[]",
      "progress": null,
      "calling": 0,
      "offer": null,
      "published": 0,
      "sort_order": 1
    },
    {
      "id": "nha-may-che-bien",
      "slug": "nha-may-che-bien",
      "title": "Nhà máy chế biến",
      "category": "factory",
      "phase": "planning",
      "location": "",
      "summary": "",
      "body": "",
      "cover": "",
      "gallery": "[]",
      "facts": "[]",
      "milestones": "[]",
      "progress": null,
      "calling": 0,
      "offer": null,
      "published": 0,
      "sort_order": 2
    },
    {
      "id": "chuoi-lua-gao-viet-cam",
      "slug": "chuoi-lua-gao-viet-cam",
      "title": "Chuỗi sản xuất và kinh doanh lúa gạo Việt Cam",
      "category": "agri",
      "phase": "operating",
      "location": "Nhà máy tại phường Khánh Hậu, tỉnh Tây Ninh",
      "summary": "Việt Cam hợp tác cùng Công Thành Út Hạnh từ vùng nguyên liệu, thu mua, chế biến, đóng gói đến tiêu thụ trong nước và xuất khẩu.",
      "body": "## Mô hình hợp tác\nViệt Cam tổ chức vùng nguyên liệu, thu mua lúa theo kế hoạch, phát triển thương hiệu và hệ thống phân phối.\nCông Thành Út Hạnh tiếp nhận, sấy, xay xát, chế biến, đóng gói và bảo quản gạo tại nhà máy.\n## Sản phẩm\nGạo ST25, gạo thơm, gạo lứt, gạo nếp và các dòng gạo theo nhu cầu của gia đình, đại lý, siêu thị và doanh nghiệp.",
      "cover": "/images/dau-tu/ruong-lua.jpg",
      "gallery": "[]",
      "facts": "[{\"label\":\"Đơn vị sản xuất\",\"value\":\"Công ty TNHH MTV Công Thành Út Hạnh\"},{\"label\":\"Thị trường\",\"value\":\"Trong nước và xuất khẩu\"},{\"label\":\"An toàn thực phẩm\",\"value\":\"Giấy chứng nhận số 76/2025/NNPTNT-LAN, hiệu lực đến 19/05/2028\"}]",
      "milestones": "[]",
      "progress": null,
      "calling": 0,
      "offer": null,
      "published": 1,
      "sort_order": 3
    }
  ],
  "partners": [
    {
      "id": "cong-thanh-ut-hanh",
      "name": "Công Thành Út Hạnh",
      "field": "Sản xuất lúa gạo",
      "role": "Đối tác sản xuất: sấy, xay xát, chế biến và đóng gói gạo Việt Cam.",
      "logo": "",
      "link": "https://congthanhuthanh.com/",
      "published": 1,
      "sort_order": 1
    },
    {
      "id": "bao-minh-ben-nghe",
      "name": "Bảo Minh Bến Nghé",
      "field": "Bảo hiểm",
      "role": "Đối tác chiến lược, hợp tác triển khai các sản phẩm bảo hiểm.",
      "logo": "/images/doi-tac/bao-minh.svg",
      "link": "",
      "published": 1,
      "sort_order": 2
    },
    {
      "id": "mitsubishi-truong-chinh",
      "name": "Mitsubishi Ô tô Trường Chinh",
      "field": "Ô tô",
      "role": "Đối tác chiến lược, hợp tác triển khai các sản phẩm ô tô.",
      "logo": "",
      "link": "",
      "published": 1,
      "sort_order": 3
    }
  ],
  "docs": [
    {
      "id": "viet-cam-buon-ban-phan-bon",
      "title": "Công ty CP XNK Đầu tư TM DV Việt Cam",
      "kind": "Giấy chứng nhận đủ điều kiện buôn bán phân bón",
      "category": "license",
      "issuer": "Sở Nông nghiệp và Phát triển nông thôn TP. Hồ Chí Minh (Chi cục Trồng trọt và Bảo vệ thực vật) · Số 88-24/GCN-BBP",
      "issued_on": "2024-05-03",
      "summary": "Chứng nhận Việt Cam đủ điều kiện buôn bán phân bón. Mã số doanh nghiệp 0311243171. Thông tin cá nhân của người đại diện đã được che.",
      "pages": "[\"/images/chung-nhan/vietcam-phanbon-1.jpg\"]",
      "partner_id": "",
      "project_id": "",
      "published": 1,
      "sort_order": 1
    },
    {
      "id": "bao-minh-ben-nghe",
      "title": "Đối tác chiến lược — Bảo Minh Bến Nghé",
      "kind": "Giấy chứng nhận",
      "category": "partner",
      "issuer": "Công ty Bảo Minh Bến Nghé (Tổng Công ty Cổ phần Bảo Minh)",
      "issued_on": "2026-11-30",
      "summary": "Xác nhận Việt Cam là đối tác chiến lược, hợp tác triển khai các sản phẩm bảo hiểm của Bảo Minh Bến Nghé. Kèm Phụ lục 1: danh sách sản phẩm bảo hiểm hợp tác triển khai (Hợp đồng hợp tác số 03/2026/HĐHT/BMBNg-VietCam).",
      "pages": "[\"/images/chung-nhan/baominh-1.jpg\",\"/images/chung-nhan/baominh-2.jpg\",\"/images/chung-nhan/baominh-3.jpg\",\"/images/chung-nhan/baominh-4.jpg\"]",
      "partner_id": "bao-minh-ben-nghe",
      "project_id": "",
      "published": 1,
      "sort_order": 2
    },
    {
      "id": "mitsubishi-truong-chinh",
      "title": "Đối tác chiến lược — Mitsubishi Ô tô Trường Chinh",
      "kind": "Giấy xác nhận",
      "category": "partner",
      "issuer": "Công ty Cổ phần Ô tô Trường Chinh",
      "issued_on": "2026-12-04",
      "summary": "Xác nhận Việt Cam là đối tác chiến lược, hợp tác triển khai các sản phẩm ô tô cùng Mitsubishi Ô tô Trường Chinh.",
      "pages": "[\"/images/chung-nhan/oto-1.jpg\"]",
      "partner_id": "mitsubishi-truong-chinh",
      "project_id": "",
      "published": 1,
      "sort_order": 3
    },
    {
      "id": "ut-hanh-attp",
      "title": "Công ty TNHH MTV Công Thành Út Hạnh",
      "kind": "Giấy chứng nhận cơ sở đủ điều kiện an toàn thực phẩm",
      "category": "license",
      "issuer": "Chi cục Nông nghiệp và Phát triển nông thôn tỉnh Long An · Số 76/2025/NNPTNT-LAN",
      "issued_on": "2025-05-20",
      "summary": "Cơ sở đủ điều kiện an toàn thực phẩm để sản xuất, kinh doanh sản phẩm: xay xát và sản xuất lúa gạo. Mã số doanh nghiệp 1100629925. Hiệu lực đến ngày 19/05/2028.",
      "pages": "[\"/images/chung-nhan/uthanh-attp-1.jpg\"]",
      "partner_id": "cong-thanh-ut-hanh",
      "project_id": "chuoi-lua-gao-viet-cam",
      "published": 1,
      "sort_order": 4
    },
    {
      "id": "kiem-nghiem-ut-hanh-st25-lua-tom",
      "title": "Gạo ST25 Lúa Tôm",
      "kind": "Kết quả thử nghiệm sơ bộ",
      "category": "quality",
      "issuer": "Eurofins Sắc Ký Hải Đăng · Mã mẫu 743-2026-00000353 · AR-26-VD-011462-01-VI",
      "issued_on": "2026-01-15",
      "summary": "Không phát hiện cadimi, chì, aflatoxin, ochratoxin A, côn trùng; không phát hiện thuốc BVTV họ clo hữu cơ, lân hữu cơ, cúc, carbamate; azoxystrobin và imidacloprid ở mức vết (<0,01 mg/kg). Arsen 0,06 mg/kg. Gạo hạt dài, nguyên hạt, màu trắng, mùi vị đặc trưng.",
      "pages": "[\"/images/chung-nhan/kiemnghiem-uthanh-luatom-1.jpg\",\"/images/chung-nhan/kiemnghiem-uthanh-luatom-2.jpg\",\"/images/chung-nhan/kiemnghiem-uthanh-luatom-3.jpg\"]",
      "partner_id": "",
      "project_id": "chuoi-lua-gao-viet-cam",
      "published": 1,
      "sort_order": 5
    },
    {
      "id": "kiem-nghiem-ut-hanh-st25-dak-lak",
      "title": "Gạo ST25 Dak Lak",
      "kind": "Kết quả thử nghiệm sơ bộ",
      "category": "quality",
      "issuer": "Eurofins Sắc Ký Hải Đăng · Mã mẫu 743-2026-00000354 · AR-26-VD-011463-01-VI",
      "issued_on": "2026-01-15",
      "summary": "Không phát hiện cadimi, chì, aflatoxin, ochratoxin A, natri, côn trùng; không phát hiện thuốc BVTV họ clo hữu cơ, cúc, carbamate; pirimiphos-methyl, isoprothiolane và tricyclazole ở mức vết (<0,01 mg/kg). Arsen 0,14 mg/kg. Gạo hạt dài, nguyên hạt, màu trắng, mùi vị đặc trưng.",
      "pages": "[\"/images/chung-nhan/kiemnghiem-uthanh-daklak-1.jpg\",\"/images/chung-nhan/kiemnghiem-uthanh-daklak-2.jpg\",\"/images/chung-nhan/kiemnghiem-uthanh-daklak-3.jpg\"]",
      "partner_id": "",
      "project_id": "chuoi-lua-gao-viet-cam",
      "published": 1,
      "sort_order": 6
    },
    {
      "id": "kiem-nghiem-st-lua-tom",
      "title": "Gạo ST lúa tôm",
      "kind": "Phiếu kết quả thử nghiệm",
      "category": "quality",
      "issuer": "CASE-SMQ — Chi nhánh Cần Thơ · Mã mẫu MM22610.011807442",
      "issued_on": "2026-10-20",
      "summary": "Mẫu gạo ST lúa tôm đựng trong túi nhựa kín, ép chân không; 29 chỉ tiêu kiểm nghiệm.",
      "pages": "[\"/images/chung-nhan/kiemnghiem-5.jpg\",\"/images/chung-nhan/kiemnghiem-6.jpg\",\"/images/chung-nhan/kiemnghiem-7.jpg\"]",
      "partner_id": "",
      "project_id": "chuoi-lua-gao-viet-cam",
      "published": 0,
      "sort_order": 7
    },
    {
      "id": "kiem-nghiem-nang-hoa-9",
      "title": "Gạo Ngọc Đào (Gạo Nàng Hoa 9)",
      "kind": "Phiếu kết quả thử nghiệm",
      "category": "quality",
      "issuer": "CASE-SMQ — Chi nhánh Cần Thơ · Mã mẫu MM22610.011807443",
      "issued_on": "2026-10-20",
      "summary": "Mẫu gạo Nàng Hoa 9 đựng trong túi nhựa kín, ép chân không; 29 chỉ tiêu kiểm nghiệm.",
      "pages": "[\"/images/chung-nhan/kiemnghiem-9.jpg\",\"/images/chung-nhan/kiemnghiem-10.jpg\",\"/images/chung-nhan/kiemnghiem-11.jpg\"]",
      "partner_id": "",
      "project_id": "chuoi-lua-gao-viet-cam",
      "published": 0,
      "sort_order": 8
    },
    {
      "id": "kiem-nghiem-tim-than",
      "title": "Gạo tím than lứt đen",
      "kind": "Phiếu kết quả thử nghiệm",
      "category": "quality",
      "issuer": "CASE-SMQ — Chi nhánh Cần Thơ · Mã mẫu MM22610.011807441",
      "issued_on": "2026-10-20",
      "summary": "Mẫu gạo tím than lứt đen đựng trong túi nhựa kín, ép chân không; 29 chỉ tiêu kiểm nghiệm.",
      "pages": "[\"/images/chung-nhan/kiemnghiem-1.jpg\",\"/images/chung-nhan/kiemnghiem-2.jpg\",\"/images/chung-nhan/kiemnghiem-3.jpg\"]",
      "partner_id": "",
      "project_id": "chuoi-lua-gao-viet-cam",
      "published": 0,
      "sort_order": 9
    }
  ],
  "news": [
    {
      "id": "bao-minh-ben-nghe-doi-tac-chien-luoc",
      "slug": "bao-minh-ben-nghe-doi-tac-chien-luoc",
      "title": "Bảo Minh Bến Nghé xác nhận Việt Cam là đối tác chiến lược",
      "summary": "Hai bên hợp tác triển khai các sản phẩm bảo hiểm của Bảo Minh Bến Nghé, theo giấy chứng nhận ngày 30/11/2026.",
      "body": "Ngày 30/11/2026, Công ty Bảo Minh Bến Nghé, thuộc Tổng Công ty Cổ phần Bảo Minh, cấp giấy chứng nhận Việt Cam là đối tác chiến lược.\n## Nội dung hợp tác\nHai bên cùng triển khai các sản phẩm bảo hiểm của Bảo Minh Bến Nghé. Danh sách sản phẩm nằm trong Phụ lục 1 kèm theo giấy chứng nhận, theo Hợp đồng hợp tác số 03/2026/HĐHT/BMBNg-VietCam.\n## Xem giấy chứng nhận\nBản scan đủ 4 trang được đăng ở mục Giấy tờ của website này.",
      "cover": "/images/dau-tu/tphcm.jpg",
      "posted_on": "2026-12-31",
      "published": 1,
      "sort_order": 1
    },
    {
      "id": "mitsubishi-truong-chinh-doi-tac-chien-luoc",
      "slug": "mitsubishi-truong-chinh-doi-tac-chien-luoc",
      "title": "Mitsubishi Ô tô Trường Chinh xác nhận hợp tác chiến lược với Việt Cam",
      "summary": "Công ty Cổ phần Ô tô Trường Chinh xác nhận Việt Cam là đối tác chiến lược, cùng triển khai các sản phẩm ô tô.",
      "body": "Ngày 04/12/2026, Công ty Cổ phần Ô tô Trường Chinh cấp giấy xác nhận Việt Cam là đối tác chiến lược.\nTheo giấy xác nhận, hai bên hợp tác triển khai các sản phẩm ô tô cùng Mitsubishi Ô tô Trường Chinh.\nBản scan giấy xác nhận được đăng ở mục Giấy tờ của website này.",
      "cover": "/images/chung-nhan/oto-1.jpg",
      "posted_on": "2026-12-31",
      "published": 1,
      "sort_order": 2
    },
    {
      "id": "ket-qua-thu-nghiem-gao-st25-tai-eurofins",
      "slug": "ket-qua-thu-nghiem-gao-st25-tai-eurofins",
      "title": "Kết quả thử nghiệm hai mẫu gạo ST25 tại Eurofins Sắc Ký Hải Đăng",
      "summary": "Hai mẫu gạo ST25 Lúa Tôm và ST25 Dak Lak không phát hiện cadimi, chì, aflatoxin và ochratoxin A.",
      "body": "Eurofins Sắc Ký Hải Đăng trả kết quả thử nghiệm sơ bộ ngày 15/01/2026 cho hai mẫu gạo ST25.\n## Gạo ST25 Lúa Tôm\n- Không phát hiện cadimi, chì, aflatoxin, ochratoxin A và côn trùng.\n- Arsen 0,06 mg/kg.\n- Azoxystrobin và imidacloprid ở mức vết, dưới 0,01 mg/kg.\n## Gạo ST25 Dak Lak\n- Không phát hiện cadimi, chì, aflatoxin, ochratoxin A và côn trùng.\n- Arsen 0,14 mg/kg.\n- Pirimiphos-methyl, isoprothiolane và tricyclazole ở mức vết, dưới 0,01 mg/kg.\n## Lưu ý\nKết quả chỉ áp dụng cho mẫu đã gửi thử nghiệm. Bản scan đầy đủ được đăng ở mục Giấy tờ.",
      "cover": "/images/dau-tu/hat-gao.jpg",
      "posted_on": "2026-12-31",
      "published": 1,
      "sort_order": 3
    }
  ]
};

/** Đối tác MIC Đông Sài Gòn, thêm sau khi website đã chạy (migration 3). */
export const SEED_MIC = {
  "partners": [
    {
      "id": "mic-dong-sai-gon",
      "name": "Bảo hiểm MIC Đông Sài Gòn",
      "field": "Bảo hiểm",
      "role": "Đối tác chiến lược, hợp tác triển khai các sản phẩm bảo hiểm.",
      "logo": "/images/doi-tac/mic.webp",
      "link": "",
      "published": 1,
      "sort_order": 4
    }
  ],
  "docs": [
    {
      "id": "mic-dong-sai-gon",
      "title": "Đối tác chiến lược — Bảo hiểm MIC Đông Sài Gòn",
      "kind": "Giấy chứng nhận",
      "category": "partner",
      "issuer": "Công ty Bảo hiểm MIC Đông Sài Gòn (Tổng Công ty Cổ phần Bảo hiểm Quân đội)",
      "issued_on": "2026-11-01",
      "summary": "Xác nhận Việt Cam là đối tác chiến lược, hợp tác triển khai các sản phẩm bảo hiểm của MIC Đông Sài Gòn: tài sản và cháy nổ bắt buộc, trách nhiệm, xây dựng và lắp đặt, máy móc thiết bị, tai nạn và sức khỏe, du lịch, vận chuyển hàng hóa, nhà tư nhân, ung thư.",
      "pages": "[\"/images/chung-nhan/mic-1.jpg\"]",
      "partner_id": "mic-dong-sai-gon",
      "project_id": "",
      "published": 1,
      "sort_order": 3
    }
  ]
};

/** Giấy đăng ký văn phòng đại diện Cần Thơ (migration 4). Bản scan đã che ngày sinh, số định danh và địa chỉ riêng. */
export const SEED_CAN_THO = {
  "docs": [
    {
      "id": "viet-cam-vpdd-can-tho",
      "title": "Văn phòng đại diện Việt Cam tại Cần Thơ",
      "kind": "Giấy chứng nhận đăng ký hoạt động văn phòng đại diện",
      "category": "license",
      "issuer": "Phòng Đăng ký kinh doanh, Sở Tài chính Thành phố Cần Thơ · Mã số 0311243171-007",
      "issued_on": "2026-12-28",
      "summary": "Chứng nhận đăng ký hoạt động Văn phòng đại diện Công ty CP XNK Đầu tư TM DV Việt Cam tại Cần Thơ, địa chỉ thửa đất số 109, tờ bản đồ số 10, đường Lê Hồng Phong, phường Thới An Đông, Thành phố Cần Thơ. Thông tin cá nhân của người đứng đầu đã được che.",
      "pages": "[\"/images/chung-nhan/vietcam-vpdd-cantho-1.jpg\"]",
      "partner_id": "",
      "project_id": "",
      "published": 1,
      "sort_order": 1
    }
  ]
};
