# Pocketly — Kết quả kiểm thử P2

Ngày 23/12/2026. Áp dụng cho working tree trên commit nền `27d96151`, sau bản sửa thông báo kết nối trong đợt này.

## Kết quả

Ma trận hiện có **3 test case P2**. Đã chạy phần có thể thực hiện trên môi trường hiện có: **2 PASS trong phạm vi ghi rõ bên dưới, 1 PARTIAL cần thiết bị/mạng thật**, không còn lỗi sản phẩm đã phát hiện mà chưa sửa. Không coi các biến thể tự động là test case độc lập trong ma trận.

| ID | Kết quả | Bằng chứng và giới hạn |
| --- | --- | --- |
| SYS-014 | **PASS — tải local có kiểm soát** | 10.001 giao dịch của A, dữ liệu riêng của B; xuất đồng thời 2/4/6 file CSV/XLSX trong khi chat, đăng nhập và tạo giao dịch. 12/12 file đủ dòng, đúng từng ID/số tiền/ghi chú và tổng độc lập; không có dòng trùng hoặc dữ liệu B. 12 giao dịch ghi thành công, số dư ví khớp sổ kiểm chứng. AI được thay bằng provider local trễ 150 ms; không kết luận hiệu suất Gemini/Groq thật hoặc ngưỡng SLO chưa thống nhất. |
| RESP-013 | **PARTIAL — các biến thể mô phỏng đạt** | Dừng thật backend QA; bật offline trong Chrome; giả lập endpoint sai bằng connection-refused. Cả 3 biến thể giữ nội dung form, không ghi dữ liệu/không báo thành công, không tự gửi lại khi phục hồi; người dùng bấm lưu lại chỉ tạo 1 bản ghi. Chưa chạy đổi Wi-Fi, IP/QR cũ, mất kết nối trên điện thoại thật hoặc tắt toàn bộ máy demo. |
| RESP-015 | **PASS — Chrome, mobile emulation** | 8 tổ hợp 1440/390 px × sáng/tối × no-preference/reduce, cùng 1 bài CPU throttling 6×. Tuyết không chặn click, không che topbar, không gây tràn ngang, ẩn khỏi accessibility tree; 30 bông trên desktop/19 trên mobile. Reduced motion ẩn tuyết và tắt chuyển động đáng kể. Tắt tuyết/chuyển cảnh được lưu qua reload. CPU throttling không thay thế điện thoại chậm thật. |

| Kiểm tra bổ sung | Kết quả |
| --- | --- |
| Runner P2 cuối | **13/13 checkpoint PASS**, 0 browser pageerror |
| Frontend Vitest, gồm hồi quy phiên/form và 8 test kết nối mới | **170/170 PASS** |
| Frontend lint | 0 lỗi, 5 cảnh báo có sẵn |
| ESLint các file thay đổi/runner P2 | 0 lỗi, 0 cảnh báo |
| Production build | PASS vào thư mục artifact bị ignore |
| Typecheck | Dự án JavaScript không có script typecheck |
| Dọn fixture | 0 tài khoản fixture còn lại; backend/Vite QA và container QA đã dừng |

Không chạy lại toàn bộ backend Jest trong đợt này: không thay đổi backend; HTTP + DB thực được kiểm tra bằng runner P2. Kết quả 288 test backend trong báo cáo P1 là lịch sử, không tính là kết quả mới của đợt P2.

## Lỗi đã sửa

**Mất mạng hoặc máy chủ dừng chỉ hiển thị “Network Error”.** Thông báo không giúp người dùng phân biệt lỗi kết nối với lỗi dữ liệu, cũng không nhắc xử lý khả năng yêu cầu lưu đã đến máy chủ nhưng phản hồi bị mất.

- Sửa [client/src/api/axios.js](../../client/src/api/axios.js): GET có thông báo tiếng Việt hướng dẫn kiểm tra mạng/máy chạy Pocketly. POST/PUT/PATCH/DELETE nhắc chưa xác nhận được kết quả lưu, cần kiểm tra dữ liệu trước khi thử lại để tránh tạo trùng.
- Giữ cách xử lý timeout, lỗi validation và hủy request; không tự refresh/logout hoặc replay mutation chỉ vì lỗi mạng.
- Trước sửa, 5 biến thể GET/POST/PATCH/PUT/DELETE trong test kết nối thất bại với thông báo `Network Error`; 3 biến thể timeout/validation/cancel đạt. Sau sửa, cả 8 đạt và toàn bộ 170 test frontend đạt.
- Xác nhận lại trên giao diện thật với backend dừng, browser offline, connection-refused; đọc DB để kiểm tra không có bản ghi thừa và số dư đúng.

Không thay đổi payload, tính toán tài chính, giao diện bố cục/màu sắc hay dữ liệu của ứng dụng đang chạy tại localhost:5173.

## Quan sát hiệu suất

Một lượt cuối trên Windows, Node **24.13.0**, Chrome **159.0.8154.113**, PostgreSQL 16; timezone Asia/Ho_Chi_Minh. Dữ liệu giả lập gồm 10.001 giao dịch xuyên 12 tháng, ghi chú tiếng Việt có dấu/phẩy/dấu ngoặc kép/xuống dòng và phiên chat có 1.200 tin nhắn.

| Phép đo | Giá trị quan sát |
| --- | --- |
| Xuất CSV/XLSX | 12 file, mỗi file 10.001 dòng dữ liệu; tối đa **3.274 ms/file** |
| Đăng nhập | 13 yêu cầu gồm lần khởi tạo; tối đa **194 ms** |
| Gửi chat | 12 yêu cầu, gồm phiên lịch sử dài; tối đa **380 ms**, provider local có độ trễ 150 ms |
| Health | 12 yêu cầu; tối đa **97 ms** |
| Tạo giao dịch | 12 yêu cầu; tối đa **2.438 ms** |
| RSS / heap backend cao nhất được lấy mẫu | **788 MiB / 365 MiB** |
| CPU tích lũy được lấy mẫu / độ trễ event loop lớn nhất | **2.734 ms CPU / 363 ms event-loop delay** |

CPU tích lũy không phải tỷ lệ % CPU. Bộ nhớ và CPU chỉ đo tiến trình backend QA, không gồm Chrome, parser kiểm tra file hay PostgreSQL; lấy mẫu 200 ms có thể bỏ qua đỉnh ngắn. Thời gian file đã gồm nhận toàn bộ nội dung; từng file được đọc lại độc lập sau lượt tải để kiểm tra tính toàn vẹn.

Đây là một phép đo chẩn đoán trên máy local, không phải benchmark production. Mức RSS quan sát được cao hơn hạn mức 512 MiB; chưa có cơ sở nghiệm thu tải này trên gói hosting 512 MiB. Cần chọn quota và chốt SLO trước khi đánh giá môi trường triển khai. Không tự đặt ngưỡng để tuyên bố PASS hiệu suất toàn hệ thống.

## Môi trường, artifact và chạy lại

- DB riêng `pocketly_p0_qa`, container `pocketly-p0-qa-20261223`, bind 127.0.0.1:15432. Runner có guard DB QA; fixture tạo ID ngẫu nhiên và chỉ dọn các ID do nó tạo.
- Backend QA bind 127.0.0.1:5503; frontend QA bind 127.0.0.1:5519. URL trình duyệt/API cùng hostname localhost để refresh cookie hoạt động đúng. Không mở LAN hay chỉnh firewall; Pocketly local cổng 5173/5000 tiếp tục hoạt động.
- AI provider được stub trong [p2-qa-server.mjs](scripts/p2-qa-server.mjs), không thay đổi provider production và không gửi dữ liệu tới AI thật.
- Bằng chứng chính: [P2-after.json](artifacts/P2-after.json), [170 test frontend](artifacts/P2-client.json), [trạng thái 3 case](artifacts/P2-case-statuses.json).
- Ảnh: [Noel desktop tối](artifacts/P2-browser/noel-1440-dark-no-preference.png), [mobile sáng](artifacts/P2-browser/noel-390-light-no-preference.png), [giảm chuyển động](artifacts/P2-browser/noel-390-dark-reduce.png), [máy chủ dừng](artifacts/P2-browser/backend-stopped.png), [offline](artifacts/P2-browser/offline.png).

Các lượt hiệu chỉnh runner được giữ riêng tại P2-initial-run.json/P2-before.json, không dùng để kết luận lỗi sản phẩm: sửa hostname cookie QA, click nhãn radio thay cho input sr-only, đóng dialog sau assertion lỗi, không đo vị trí phần tử display:none, đợi toast thành công cũ biến mất. Một lần sửa module khi runner cũ đang chạy gây lỗi HMR; lượt cuối chạy ổn định có 0 pageerror. Lỗi sản phẩm duy nhất được xác nhận trước/sau sửa là thông báo Network Error ở trên.

Lần build đầu không xóa được thư mục dist hiện có do EPERM của môi trường; build lại thành công vào thư mục mới `.p2-build/`, đã thêm gitignore. Vẫn còn cảnh báo chunk lớn từ build. Không xóa hoặc thay đổi quyền thư mục dist cũ.

```powershell
$env:NODE_ENV = 'test'
$env:TZ = 'Asia/Ho_Chi_Minh'
# Đặt DATABASE_URL tới PostgreSQL QA riêng tên pocketly_p0_qa, đã migrate.
# Đặt SMTP_HOST=127.0.0.1, SMTP_PORT=9 và tài khoản SMTP giả của môi trường QA.
node docs/qa/scripts/p2-smoke.mjs --after
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build -- --outDir ../docs/qa/artifacts/.p2-build
```

Runner Chrome hiện dùng Playwright bundled trong Codex runtime và Chrome Windows đã cài. Muốn chạy trên máy khác cần cấu hình lại đường dẫn tương ứng. JSON/ảnh chỉ chứa dữ liệu giả lập; không lưu token, cookie, mật khẩu hoặc thư OTP/reset. Chưa commit/push các thay đổi P2.
