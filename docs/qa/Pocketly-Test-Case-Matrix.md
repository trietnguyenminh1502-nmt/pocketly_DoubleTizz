# Pocketly — Comprehensive Test Case Matrix

Bộ ma trận gồm **161 test case**, chia theo 6 module, với **48 ca dành riêng cho Giao dịch**. Nội dung được đối chiếu với mã nguồn Pocketly trong workspace, bao gồm thay đổi typography và sửa lỗi popup hỗ trợ admin.

Đây là kế hoạch kiểm thử và tiêu chí mong đợi. Các hàng chưa được chạy và không đại diện cho kết quả PASS/FAIL của hệ thống. Trong lượt lập ma trận này, chỉ đọc mã nguồn và tạo tài liệu.

## Quy ước thực thi

- **P0** — Tính đúng đắn tài chính, luồng chính, phiên đăng nhập và phân quyền. Phải đạt trước buổi demo/phát hành trong phạm vi đã thống nhất.
- **P1** — Chức năng quan trọng, validation, phục hồi lỗi, khả năng đọc và tương thích.
- **P2** — Tình huống bổ sung hoặc tối ưu ít ảnh hưởng hơn.
- **Positive**, **Negative**, **Boundary**, **Permission/Security**, **Concurrency**, **Recovery** được ghi trong mục tiêu để dễ chọn đợt chạy. Một case có thể thuộc nhiều nhóm.
- Mỗi biến thể dữ liệu trong một hàng phải được chạy riêng. Một hàng kiểm thử thất bại nếu bất kỳ biến thể bắt buộc nào thất bại.
- **Có điều kiện / N/A** — Chưa thấy triển khai trong mã nguồn đã đọc. Ghi N/A cùng lý do nếu tính năng ngoài phạm vi release. Khi bổ sung tính năng, chốt đặc tả rồi kích hoạt case.
- **Chờ chốt nghiệp vụ** — Đánh dấu BLOCKED nếu chưa thống nhất chính sách, thay vì tự chọn hành vi để ghi PASS. Những điểm này gồm số lẻ VND, chi dẫn tới số dư âm, ngày tương lai, tìm kiếm không dấu và một số quy tắc đồng thời.
- Chạy các ca xóa dữ liệu, thay quyền, lỗi DB và tải đồng thời trên môi trường QA/staging với tài khoản, hộp thư và dữ liệu test riêng. Không dùng dữ liệu tài chính thật.
- Mã HTTP cụ thể cần đối chiếu hợp đồng API. Từ chối phải bảo đảm không đọc/ghi dữ liệu ngoài quyền và không làm thay đổi số dư một phần.
- Lưu kết quả thực thi riêng với build/commit, môi trường, trình duyệt/thiết bị, người chạy, kết quả thực tế, PASS/FAIL/BLOCKED/N/A và bằng chứng. Giữ nguyên bảy cột của ma trận theo yêu cầu.

## Dữ liệu và cách đối chiếu

**Tài khoản** — A và B là hai USER ACTIVE đã xác minh email, dữ liệu tách biệt. AD là ADMIN. Bổ sung tài khoản chưa xác minh và tài khoản bị khóa khi cần.

**F0** — Fixture độc lập, đóng băng thời gian tại 15/12/2026. Đặt múi giờ nghiệp vụ UTC+7 cho đợt chạy, đồng thời kiểm tra cấu hình server UTC trong ca ranh giới ngày.

| Thành phần F0 | Dữ liệu |
| --- | --- |
| Ví W1 / Tiền mặt | Số dư đầu kỳ 1.000.000 ₫ |
| Ví W2 / Ngân hàng | Số dư đầu kỳ 500.000 ₫ |
| Giao dịch 05/12 | Thu 500.000 ₫ vào W1, danh mục Thu nhập |
| Giao dịch 08/12 | Chi 100.000 ₫ từ W1, danh mục Ăn uống |
| Giao dịch 10/12 | Chi 200.000 ₫ từ W2, danh mục Học tập |
| Kết quả kiểm chứng | W1 = 1.400.000 ₫; W2 = 300.000 ₫; tổng ví = 1.700.000 ₫ |
| Dòng tiền tháng 12 | Thu = 500.000 ₫; chi = 300.000 ₫; chênh lệch = 200.000 ₫ |
| Cơ cấu chi | Ăn uống = 1/3; Học tập = 2/3 |

Các ca ghi rõ số dư ban đầu hoặc tạo mới giao dịch dùng snapshot riêng theo dữ liệu của hàng, tránh cộng lại giao dịch đã có trong F0. Reset fixture sau mỗi biến thể. Lấy UUID thực từ dữ liệu seed của môi trường test.

**L** — Bộ tải 10.000 giao dịch của A trải qua ít nhất 12 tháng, nhiều ví/danh mục, có giá trị trùng để thử sort. B có bộ dữ liệu riêng phục vụ kiểm tra cách ly.

**Oracle tài chính** — Dùng sổ kiểm chứng độc lập từ fixture và giá trị Decimal được lưu. Đối chiếu số thô từ API/DB cùng giá trị hiển thị, không chỉ so hai màn hình có thể dùng chung một phép tính sai.

- Số dư ví sau thao tác = số dư trước + thu − chi + chuyển vào − chuyển ra − góp tiết kiệm từ ví + hoàn mục tiêu vào ví, tính đúng các thao tác thực sự được chấp nhận.
- Chuyển tiền nội bộ bảo toàn tổng số dư các ví.
- Số dư đầu kỳ không phải khoản thu. Chuyển tiền và góp tiết kiệm cần được tách đúng khỏi chi tiêu theo logic hiện tại.
- Tiết kiệm ròng trong báo cáo = thu − chi theo kỳ. Chỉ số này khác số đang có trong các mục tiêu tiết kiệm.
- Tạo, sửa, xóa, rollback và thao tác đồng thời phải bảo toàn tính nhất quán giữa bản ghi và số dư.

## Phạm vi hiện có và các điểm cần chốt

| Hạng mục | Căn cứ trong mã nguồn và cách áp dụng |
| --- | --- |
| OTP email | Có mã 6 chữ số, hạn 10 phút, hủy mã sau 5 lần sai. OTP hiện lưu trong bộ nhớ backend, cần chạy ca restart. |
| 2FA đăng nhập | Chưa thấy triển khai. OTP xác minh email được kiểm thử riêng. |
| Giao dịch và chuyển tiền | Transaction có INCOME/EXPENSE; chuyển tiền thực hiện qua chức năng Ví. |
| Giao dịch lặp lại, hóa đơn, ngân hàng liên kết | Chưa thấy luồng dữ liệu/API tương ứng; các case liên quan là có điều kiện. |
| Đa tiền tệ | Có currency trên hồ sơ; chưa thấy tiền tệ/tỷ giá trên từng giao dịch. Chưa có cơ sở nghiệm thu chức năng quy đổi. |
| Giá trị tiền | DB Decimal(15,2). Validator amount hiện yêu cầu dương nhưng chưa có trần theo miền DB. Cần thử cả trần khoản tiền lẫn số dư sau cộng dồn. |
| Ghi chú giao dịch | UI tối đa 255 ký tự, API tối đa 500. Cần chốt cách xử lý dữ liệu lịch sử và thống nhất trải nghiệm. |
| Ngày và số dư âm | API hiện cho phép nhiều trường hợp ngày và không kiểm tra đủ số dư khi tạo chi; cần chốt chính sách trước PASS các case tương ứng. |
| Validation quan hệ | Kiểm tra quyền sở hữu và sự phù hợp loại danh mục trên cả tạo và sửa; không suy ra backend đúng chỉ vì UI đã lọc danh mục. |
| Dashboard/Báo cáo | Một số thẻ dùng tháng hiện tại trong khi biểu đồ dùng bộ lọc. Phạm vi mỗi số liệu cần có nhãn rõ. |
| Offline/realtime | Chưa thấy cơ chế offline queue hoặc đồng bộ realtime. Kiểm tra thông báo lỗi và đồng bộ sau fetch mới. |
| Phiên đa thiết bị | Kiểm tra sau lần đọc mới. Khả năng cập nhật tức thời chỉ nghiệm thu nếu có đặc tả triển khai. |
| Admin | Có người dùng, danh mục hệ thống, hội thoại, hỗ trợ và audit. Bao gồm hồi quy popup Lưu cập nhật. |

**Ngưỡng hiệu suất đề xuất, cần team duyệt trước khi chạy** — p95 API đọc ≤ 2 giây, ghi ≤ 3 giây; dashboard tương tác được ≤ 3 giây trên thiết bị/mạng tham chiếu; export L ≤ 30 giây; phản hồi chatbot ≤ 20 giây khi provider hoạt động bình thường. Ghi rõ tải, cấu hình, số lượt, cold/warm và phụ thuộc bên ngoài. Đây là mục tiêu QA đề xuất, chưa phải cam kết hoặc kết quả đo của Pocketly.

## Ma trận test cases

### 1. Xác thực & Tài khoản

| Module | Test Case ID | Mục tiêu kiểm thử (Test Scenario) | Các bước thực hiện (Steps) | Dữ liệu kiểm thử (Test Data / Boundary) | Kết quả mong đợi (Expected Result) | Mức độ ưu tiên (P0/P1/P2) |
| --- | --- | --- | --- | --- | --- | --- |
| Xác thực & Tài khoản | AUTH-001 | Positive · Đăng ký và xác minh email | 1) Đăng ký; 2) lấy OTP từ hộp thư test; 3) xác minh; 4) tải lại. | Email mới; họ tên Nguyễn Thị Ánh; mật khẩu hợp lệ. | Tạo một tài khoản USER; email được xác minh; đăng nhập và dữ liệu khởi tạo đúng. | P0 |
| Xác thực & Tài khoản | AUTH-002 | Negative · Email trùng và chuẩn hóa email | 1) Đăng ký A; 2) đăng ký lại email A; 3) thử chữ hoa và khoảng trắng ở hai đầu. | an.qa@example.com; AN.QA@example.com; email có khoảng trắng. | Không tạo tài khoản trùng; kết quả chuẩn hóa thống nhất giữa UI/API hoặc trả lỗi trường rõ ràng. | P1 |
| Xác thực & Tài khoản | AUTH-003 | Boundary · Họ tên | 1) Nhập từng giá trị; 2) gửi UI/API; 3) kiểm tra lỗi. | Độ dài 1/2/100/101; rỗng; chỉ khoảng trắng; tên có dấu. | Chấp nhận tên hợp lệ 2–100 ký tự; tên trống sau trim bị từ chối; không lưu dữ liệu lỗi. | P1 |
| Xác thực & Tài khoản | AUTH-004 | Boundary · Mật khẩu và xác nhận mật khẩu | 1) Đăng ký; 2) thử từng độ dài; 3) nhập xác nhận khác. | 7/8/50/51 ký tự; thiếu chữ hoặc số; chỉ khoảng trắng; xác nhận không khớp. | Giới hạn 8–50, có chữ và số, đúng UI/API; xác nhận sai bị chặn; không âm thầm cắt mật khẩu. | P0 |
| Xác thực & Tài khoản | AUTH-005 | Negative · Email, trường thiếu và điều khoản | 1) Bỏ trống từng trường; 2) nhập email sai; 3) bỏ chọn điều khoản trên UI. | abc; a@; Unicode; không chọn điều khoản. | Lỗi gần trường tương ứng; form không gửi khi UI chưa hợp lệ; thông báo dễ hiểu. | P1 |
| Xác thực & Tài khoản | AUTH-006 | Boundary · Định dạng OTP | 1) Mở xác minh; 2) nhập OTP; 3) dán mã. | 5/6/7 chữ số; chữ; khoảng trắng; mã bắt đầu bằng 0. | Chỉ mã 6 chữ số được xét; giữ đủ chữ số khi dán; không báo thành công giả. | P0 |
| Xác thực & Tài khoản | AUTH-007 | Boundary · Hạn OTP và giới hạn lần sai | 1) Cấp mã; 2) kiểm soát đồng hồ; 3) thử sai liên tiếp rồi đúng. | Ngay trước/đúng/sau 10 phút; lần sai 4/5; OTP đúng sau lần 5. | Hết hạn từ mốc 10 phút; sau 5 lần sai phải lấy mã mới; tài khoản chưa xác minh khi thất bại. | P0 |
| Xác thực & Tài khoản | AUTH-008 | Negative · Gửi lại và dùng lại OTP | 1) Gửi lại mã; 2) dùng mã cũ; 3) dùng mã mới; 4) dùng lại mã mới. | OTP cũ/mới; hai email QA. | Mã cũ và mã đã dùng bị từ chối; OTP chỉ xác minh đúng tài khoản được cấp. | P0 |
| Xác thực & Tài khoản | AUTH-009 | Recovery · Email chậm hoặc dịch vụ gửi thư lỗi | 1) Giả lập gửi lỗi/chậm; 2) đăng ký/gửi lại; 3) thử phục hồi. | Timeout/500 từ dịch vụ email; hộp thư test. | Không báo đã xác minh; có hướng dẫn thử lại; có thể hoàn tất xác minh sau khi email hoạt động. | P1 |
| Xác thực & Tài khoản | AUTH-010 | Positive/Negative · Đăng nhập | 1) Đăng nhập đúng; 2) sai mật khẩu; 3) email không tồn tại; 4) chưa xác minh. | A; tài khoản chưa xác minh; thông tin sai. | Đúng thì mở trang được phép; sai bị từ chối; tài khoản chưa xác minh được hướng dẫn xác minh. | P0 |
| Xác thực & Tài khoản | AUTH-011 | Permission · Tài khoản bị khóa | 1) Admin khóa A; 2) A đăng nhập; 3) A đang đăng nhập gọi API; 4) mở khóa. | A ACTIVE/LOCKED. | Tài khoản khóa không sử dụng chức năng được bảo vệ; mở khóa khôi phục quyền theo thiết kế. | P0 |
| Xác thực & Tài khoản | AUTH-012 | Security · Giới hạn yêu cầu xác thực | 1) Dùng môi trường test cô lập; 2) gửi các yêu cầu xác thực đến ngưỡng; 3) hết cửa sổ thử lại. | Ngưỡng cấu hình 30 yêu cầu/15 phút. | Vượt ngưỡng trả 429 với thông báo; không phát hành phiên hoặc xác minh ngoài giới hạn. | P1 |
| Xác thực & Tài khoản | AUTH-013 | Positive · Điều hướng sau đăng nhập | 1) Mở deep link chưa đăng nhập; 2) đăng nhập A; 3) đăng nhập admin. | /transactions; /admin; USER/ADMIN. | Trở lại trang hợp lệ; USER không được đưa tới admin; admin mở đúng khu vực. | P1 |
| Xác thực & Tài khoản | AUTH-014 | Session · Tải lại và hết access token | 1) Đăng nhập; 2) tải lại; 3) làm access token hết hạn; 4) gọi nhiều API đồng thời. | TTL môi trường test; refresh còn hạn. | Khôi phục phiên qua refresh hợp lệ; không lặp refresh vô hạn; yêu cầu đồng thời không làm mất phiên sai. | P0 |
| Xác thực & Tài khoản | AUTH-015 | Session · Refresh hết hạn hoặc bị thu hồi | 1) Mở form; 2) làm phiên hết hạn/thu hồi; 3) lưu. | Refresh hết hạn; phiên bị logout/đổi mật khẩu. | Yêu cầu bị từ chối; chuyển sang đăng nhập rõ ràng; không lưu một phần hoặc hiển thị thành công giả. | P0 |
| Xác thực & Tài khoản | AUTH-016 | Session · Đăng xuất và đổi tài khoản | 1) A đăng xuất; 2) Back/tải lại; 3) B đăng nhập cùng trình duyệt. | A và B có dữ liệu khác nhau. | Trang bảo vệ yêu cầu đăng nhập; cache và widget không hiển thị dữ liệu A trong phiên B. | P0 |
| Xác thực & Tài khoản | AUTH-017 | Positive/Negative · Quên mật khẩu | 1) Yêu cầu đặt lại bằng email có/không tồn tại; 2) mở email test. | A; email chưa đăng ký. | Thông báo công khai không tiết lộ tài khoản tồn tại; email hợp lệ nhận link đúng môi trường. | P1 |
| Xác thực & Tài khoản | AUTH-018 | Boundary · Đặt lại mật khẩu | 1) Dùng link hợp lệ; 2) thử link sai/hết hạn/đã dùng; 3) đăng nhập lại. | Trước/đúng/sau 1 giờ; password 7/8/50/51 ký tự, có chữ và số. | Link hợp lệ đổi mật khẩu một lần; link hết hạn/đã dùng bị chặn; phiên refresh cũ bị thu hồi. | P0 |
| Xác thực & Tài khoản | AUTH-019 | Positive/Negative · Đổi mật khẩu trong hồ sơ | 1) Nhập mật khẩu hiện tại sai/đúng; 2) đổi; 3) đăng nhập bằng mật khẩu cũ/mới. | A; newPassword hợp lệ. | Sai mật khẩu cũ bị chặn; mật khẩu mới dùng được; trạng thái phiên tuân thủ chính sách đã chốt. | P0 |
| Xác thực & Tài khoản | AUTH-020 | Positive/Boundary · Cập nhật hồ sơ | 1) Sửa tên/tiền tệ được hỗ trợ; 2) lưu; 3) tải lại. | Tên có dấu 2–100 ký tự; tiền tệ hợp lệ/không hợp lệ. | Hồ sơ và avatar/topbar nhất quán; lỗi validation rõ; đổi nhãn tiền tệ không tự quy đổi lịch sử. | P1 |
| Xác thực & Tài khoản | AUTH-021 | Boundary/Security · Upload avatar | 1) Upload từng file; 2) tải lại; 3) kiểm tra URL và xử lý lỗi. | JPEG/PNG/WebP/GIF; 3 MiB−1/3 MiB/3 MiB+1; ảnh hỏng; MIME/đuôi sai. | File hợp lệ trong giới hạn hiển thị được; file không hợp lệ bị từ chối; lỗi không làm mất avatar cũ. | P1 |
| Xác thực & Tài khoản | AUTH-022 | Security · Quyền sở hữu hồ sơ | 1) Đăng nhập A; 2) thử cập nhật hồ sơ/avatar của B qua ID/tham số khác. | Hai tài khoản QA; chỉ dùng dữ liệu test. | Backend chỉ cập nhật người dùng đang xác thực; không lộ dữ liệu hồ sơ riêng của B. | P0 |
| Xác thực & Tài khoản | AUTH-023 | Permission · Tách USER và ADMIN | 1) A mở URL admin; 2) A gọi API admin; 3) khách gọi API bảo vệ. | USER, ADMIN, khách; GET/PATCH/DELETE. | API bảo vệ trả 401/403 theo trường hợp; không chỉ ẩn nút ở frontend; dữ liệu không đổi. | P0 |
| Xác thực & Tài khoản | AUTH-024 | Security · Cookie và lưu trữ phiên | 1) Đăng nhập qua HTTPS test; 2) xem cookie/storage; 3) logout. | Môi trường production-like. | Refresh cookie có HttpOnly/Secure phù hợp; không lưu mật khẩu/token nhạy cảm vào log hoặc localStorage trái thiết kế. | P0 |
| Xác thực & Tài khoản | AUTH-025 | Destructive · Xóa tài khoản | 1) Hủy xác nhận; 2) xác nhận xóa tài khoản test; 3) dùng lại phiên. | Tài khoản riêng có ví/giao dịch/chat. | Hủy không đổi dữ liệu; xóa đúng phạm vi; phiên cũ không tiếp tục đọc/ghi; không ảnh hưởng B. | P0 |
| Xác thực & Tài khoản | AUTH-026 | Có điều kiện · 2FA đăng nhập | 1) Xác nhận phạm vi 2FA; 2) nếu bật, kiểm tra đăng nhập và phục hồi theo đặc tả. | Tài khoản bật/tắt 2FA; mã hợp lệ/sai/hết hạn. | Hiện đánh dấu N/A vì chưa thấy 2FA; OTP xác minh email được kiểm thử riêng, không tính là đã có 2FA. | P1 |

### 2. Dashboard, Tổng quan & Báo cáo

| Module | Test Case ID | Mục tiêu kiểm thử (Test Scenario) | Các bước thực hiện (Steps) | Dữ liệu kiểm thử (Test Data / Boundary) | Kết quả mong đợi (Expected Result) | Mức độ ưu tiên (P0/P1/P2) |
| --- | --- | --- | --- | --- | --- | --- |
| Dashboard, Tổng quan & Báo cáo | DASH-001 | Positive · Tổng số dư và dòng tiền | 1) Nạp F0; 2) mở Tổng quan; 3) đối chiếu API/sổ kiểm chứng. | F0; số dư 1.700.000; thu 500.000; chi 300.000. | Số dư là tổng ví; thu/chi theo kỳ; tiết kiệm ròng 200.000; không cộng số dư đầu vào thu nhập. | P0 |
| Dashboard, Tổng quan & Báo cáo | DASH-002 | Recovery · Tài khoản mới và kỳ không có dữ liệu | 1) Mở tài khoản mới; 2) mở kỳ trống. | 0 giao dịch; 0 thu; 0 chi. | Hiển thị 0/trạng thái trống và CTA phù hợp; không NaN, Infinity hoặc biểu đồ lỗi. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-003 | Positive · Đồng bộ sau CRUD giao dịch | 1) Tạo/sửa/xóa giao dịch; 2) qua Tổng quan, Ví, Báo cáo; 3) tải lại. | Chi 100.000 đổi thành 150.000 rồi xóa. | Các trang/API cùng kết quả; không chỉ cập nhật riêng bảng giao dịch. | P0 |
| Dashboard, Tổng quan & Báo cáo | DASH-004 | Positive · Cơ cấu chi tiêu | 1) Mở biểu đồ; 2) xem từng tooltip/chú giải; 3) cộng tỷ trọng. | F0; Ăn uống 100.000; Học tập 200.000. | Tổng chi 300.000; tỷ trọng khoảng 33,33% và 66,67%; sai khác tổng % chỉ do làm tròn được công bố. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-005 | Positive · Biểu đồ thu chi theo tháng | 1) Đặt giao dịch nhiều tháng; 2) đối chiếu từng cột và tooltip. | Hai tháng liền kề; tháng trống; tháng chỉ thu/chi. | Đúng tháng, đúng số và đơn vị; tháng trống được xử lý nhất quán; không dồn sai kỳ. | P0 |
| Dashboard, Tổng quan & Báo cáo | DASH-006 | Boundary · So sánh tháng trước bằng 0 | 1) Dùng tháng trước 0; 2) tháng hiện tại có số liệu; 3) xem mức tăng. | 0→0; 0→100.000; 100.000→0. | Không chia cho 0; nhãn %/không có dữ liệu so sánh đúng quy tắc sản phẩm. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-007 | Boundary · Chốt kỳ và múi giờ | 1) Tạo sát ranh giới tháng; 2) mở Tổng quan ở UTC+7 và server UTC. | 30/11 23:59:59; 01/12 00:00:00 theo múi giờ nghiệp vụ. | Mỗi giao dịch thuộc một kỳ đúng múi giờ đã chốt; bảng, dashboard và chatbot thống nhất. | P0 |
| Dashboard, Tổng quan & Báo cáo | DASH-008 | Positive · Giao dịch gần đây | 1) Tạo nhiều giao dịch; 2) mở widget; 3) theo link xem tất cả. | Ngày trùng; ghi chú dài; ví đã xóa. | Thứ tự và dữ liệu đúng; giới hạn số dòng đúng UI; lịch sử còn đọc được. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-009 | Positive · Tiến độ ngân sách và mục tiêu | 1) Tạo ngân sách/mục tiêu; 2) chi/góp tiền; 3) mở Tổng quan. | 80% ngân sách; 50% mục tiêu. | Tiến độ khớp trang chi tiết; nhãn tiền, phần trăm và link đúng đối tượng. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-010 | Recovery · Một API dashboard lỗi | 1) Giả lập summary hoặc chart lỗi; 2) thử tải lại. | 400/500; response rỗng; timeout. | Phần lỗi có trạng thái rõ; phần còn dùng được vẫn hiển thị; số 0 không được dùng để che lỗi tải. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-011 | Positive · Bộ lọc Báo cáo | 1) Chọn năm, tháng, quý/cả năm; 2) đối chiếu API và tiêu đề. | Tháng đơn; quý 1/4; 1–12; năm khác. | Biểu đồ/tổng theo kỳ khớp bộ lọc; thẻ được thiết kế luôn theo tháng hiện tại có nhãn phân biệt rõ. | P0 |
| Dashboard, Tổng quan & Báo cáo | DASH-012 | Boundary · Khoảng thời gian báo cáo sai | 1) Chọn/gọi API với khoảng sai; 2) sửa lại. | fromMonth 12 > toMonth 1; tháng 0/13; năm ngoài miền. | Chặn hoặc chuẩn hóa theo hợp đồng đã chốt; không truy vấn kỳ sai rồi gắn tiêu đề hợp lệ. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-013 | Positive · Top danh mục và Excel báo cáo | 1) Chọn kỳ; 2) xem top 5; 3) xuất Excel và cộng độc lập. | Có danh mục đồng hạng; hơn 5 danh mục. | Thứ hạng và Excel khớp kỳ; xuất đủ dữ liệu thuộc phạm vi file, không chỉ 5 mục đang xem. | P1 |
| Dashboard, Tổng quan & Báo cáo | DASH-014 | Cross-device · Đồng bộ giữa thiết bị | 1) A tạo trên điện thoại; 2) tải lại trang desktop; 3) đổi tài khoản. | Cùng tài khoản A; tài khoản B. | Sau lần fetch mới, dữ liệu nhất quán; không suy diễn có realtime khi chưa triển khai. | P0 |

### 3. Quản lý Giao dịch — trọng tâm

| Module | Test Case ID | Mục tiêu kiểm thử (Test Scenario) | Các bước thực hiện (Steps) | Dữ liệu kiểm thử (Test Data / Boundary) | Kết quả mong đợi (Expected Result) | Mức độ ưu tiên (P0/P1/P2) |
| --- | --- | --- | --- | --- | --- | --- |
| Quản lý Giao dịch — trọng tâm | TX-001 | Positive · Tạo khoản thu | 1) Mở Thêm giao dịch; 2) chọn Thu, ví, danh mục; 3) lưu và tải lại. | F0 trước giao dịch; thu 500.000 vào W1. | Tạo đúng một khoản INCOME; W1 tăng đúng 500.000; thông báo thành công và popup đóng. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-002 | Positive · Tạo khoản chi | 1) Chọn Chi; 2) nhập dữ liệu; 3) lưu; 4) kiểm tra ví/báo cáo. | Chi 100.000 từ W1. | Lưu amount dương, type EXPENSE; hiển thị dấu âm; ví giảm đúng một lần. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-003 | Positive · Hủy tạo và mở lại form | 1) Nhập nháp; 2) Đóng/Escape/nền ngoài theo UI; 3) mở lại. | Ghi chú và số tiền nháp. | Không gửi tạo khi hủy; form reset/giữ nháp đúng thiết kế; dữ liệu người khác không xuất hiện. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-004 | Validation · Trường bắt buộc | 1) Bỏ lần lượt ví, danh mục, số tiền, ngày; 2) lưu. | Rỗng; null; trường thiếu qua API. | Chỉ lỗi đúng trường; không tạo bản ghi hoặc thay đổi số dư. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-005 | Negative · Số tiền bằng 0 và âm | 1) Nhập UI; 2) gửi API trực tiếp với dữ liệu tương đương. | 0; -1; -122.000; -0. | Bị từ chối; không biến khoản âm thành thu/chi ngoài ý muốn. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-006 | Boundary · Đơn vị nhỏ và số thập phân | 1) Nhập số nhỏ; 2) lưu; 3) đối chiếu raw amount và hiển thị. | 0,01; 0,1; 1; 1,005; 122.000,50. | Theo chính sách độ chính xác đã chốt; không âm thầm làm tròn thành 0 hoặc hiển thị gây hiểu sai số đã lưu. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-007 | Boundary · Giới hạn Decimal(15,2) | 1) Gửi số sát giới hạn; 2) thử vượt; 3) kiểm tra ví sau lỗi. | 9.999.999.999.999,99 và 10.000.000.000.000. | Giá trị trong miền chỉ lưu nếu tổng số dư cũng hợp lệ; vượt miền trả lỗi kiểm soát, rollback toàn bộ. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-008 | Boundary · Số dư vượt miền sau cộng dồn | 1) Đặt ví gần trần; 2) tạo khoản thu còn trong miền giao dịch. | Ví gần trần Decimal; thu thêm 100. | Nếu số dư vượt miền thì từ chối cả giao dịch; không có bản ghi mồ côi. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-009 | Negative · Dữ liệu số sai kiểu | 1) Nhập/dán UI; 2) gửi API dữ liệu không phải số. | abc; chuỗi số; null; boolean; JSON không hợp lệ. | UI chuyển đổi theo định dạng được hỗ trợ; API sai kiểu trả 4xx; không NaN/500 ngoài kiểm soát. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-010 | Boundary · Định dạng nhập tiền | 1) Dán các định dạng; 2) xem giá trị trước lưu; 3) lưu. | 122000; 122.000; 122,000; 1e6; dấu cách. | Chấp nhận/loại bỏ rõ theo định dạng nhập; tuyệt đối không đổi 122.000 thành 122 ngoài ý muốn. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-011 | Boundary · Ghi chú UI và API | 1) Tạo/sửa ở từng độ dài; 2) mở lại. | UI/API 499/500/501 ký tự; hồi quy UI 254/255/256 và sửa ghi chú cũ 500 ký tự. | UI và API dùng chung giới hạn 500 ký tự; lỗi rõ khi vượt giới hạn; không cắt mất lịch sử. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-012 | Positive/Negative · Unicode và nội dung HTML | 1) Lưu ghi chú có dấu, emoji và văn bản giống thẻ HTML; 2) xem bảng/modal/export. | Quần áo; Ăn uống; emoji; chuỗi HTML thử nghiệm vô hại. | Hiển thị văn bản đúng dấu; không chạy HTML/script; không lỗi bố cục hoặc mất dữ liệu. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-013 | Boundary · Ngày quá khứ/tương lai | 1) Tạo ngày hôm nay, quá khứ, tương lai; 2) xem ví và báo cáo. | T−365 ngày; hôm nay; T+30 ngày. | Theo chính sách đã chốt; nếu chấp nhận ngày tương lai phải rõ tác động số dư/kỳ; UI/API nhất quán. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-014 | Boundary · Ngày không tồn tại và năm nhuận | 1) Nhập qua API/form; 2) đối chiếu lịch. | 29/02/2028; 29/02/2027; 31/04; chuỗi sai. | Ngày thật được lưu đúng; ngày sai bị chặn, không tự chuyển sang tháng khác. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-015 | Boundary · Ngày khi mở form sửa | 1) Tạo sát nửa đêm UTC+7; 2) mở sửa; 3) lưu mà không đổi ngày. | 00:15 ngày 01/12 và ISO UTC tương ứng. | Ngày lịch không bị lùi một ngày sau chuyển ISO hoặc lưu lại. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-016 | Validation · Danh mục phù hợp loại | 1) Chuyển Thu↔Chi; 2) chọn danh mục; 3) thử API danh mục sai loại. | Danh mục INCOME cho giao dịch EXPENSE. | UI không giữ lựa chọn sai loại; backend ngăn dữ liệu không nhất quán theo đặc tả nghiệp vụ. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-017 | Permission · Ví và danh mục của người khác | 1) A gửi tạo/sửa bằng ID ví hoặc danh mục riêng của B. | A/B; ID hợp lệ của B. | Từ chối; không tạo/sửa giao dịch; số dư và danh mục B không đổi. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-018 | Permission · ID không hợp lệ/không tồn tại | 1) Tạo/sửa với ID sai; 2) đối chiếu phản hồi. | UUID sai; UUID không tồn tại; ví đã xóa. | Lỗi 4xx rõ ràng; không lộ dữ liệu khác; số dư không đổi. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-019 | Positive · Chi vượt số dư | 1) Đặt W1 còn 50.000; 2) chi 100.000. | Số dư thấp hơn khoản chi. | Xác nhận quy tắc cho phép số dư âm hoặc chặn trước nghiệm thu; UI/API cùng chính sách, không giảm sai số. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-020 | Positive · Sửa số tiền | 1) Tạo chi 100.000; 2) sửa thành 150.000; 3) tải lại. | W1 ban đầu 1.000.000. | W1 còn 850.000, không trừ thêm toàn bộ 150.000 lần hai. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-021 | Positive · Đổi loại Thu/Chi | 1) Tạo chi 100.000; 2) đổi sang thu cùng số tiền và danh mục hợp lệ. | W1 ban đầu 1.000.000. | Hoàn ảnh hưởng cũ rồi cộng mới; W1 thành 1.100.000; báo cáo đúng loại mới. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-022 | Positive · Đổi ví giao dịch | 1) Chi từ W1; 2) sửa chuyển sang W2; 3) kiểm tra cả ví. | Chi 100.000. | W1 được hoàn đúng 100.000; W2 giảm 100.000; không đổi tổng chi. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-023 | Positive · Chỉ sửa ghi chú/ngày/danh mục | 1) Sửa từng trường; 2) đối chiếu số dư, báo cáo kỳ/danh mục. | Giữ nguyên type/amount/wallet. | Số dư không đổi; báo cáo và ngân sách chuyển sang ngày/danh mục mới chính xác. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-024 | Recovery · Sửa lỗi giữa chừng | 1) Tạo giao dịch; 2) sửa sang ví lỗi hoặc làm bước DB thất bại; 3) đọc lại. | Lỗi có kiểm soát trong môi trường test. | Toàn bộ thao tác rollback; dữ liệu cũ và số dư cũ giữ nguyên. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-025 | Legacy · Giao dịch của ví đã xóa | 1) Xóa ví khi còn ít nhất ví khác; 2) xem/sửa ghi chú giao dịch cũ. | walletId null. | Lịch sử còn đọc được với nhãn phù hợp; không dereference null hoặc điều chỉnh nhầm ví khác. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-026 | Positive · Xóa khoản chi và khoản thu | 1) Tạo riêng từng loại; 2) xác nhận xóa; 3) đối chiếu. | Thu 500.000; chi 100.000. | Xóa chi hoàn ví; xóa thu trừ lại ví; báo cáo/ngân sách cập nhật chính xác. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-027 | Negative · Hủy xóa | 1) Mở xác nhận; 2) hủy bằng các cách UI hỗ trợ. | Một giao dịch bất kỳ. | Giao dịch và số dư không đổi; không có DELETE ngoài ý muốn. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-028 | Positive · Xóa hàng loạt | 1) Chọn nhiều giao dịch nhiều ví; 2) xác nhận; 3) kiểm tra số dư. | Cả Thu/Chi; cùng/nhiều ví. | Chỉ xóa ID đã chọn; tổng hoàn/trừ tính đúng từng ví; số lượng trả về đúng. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-029 | Permission/Boundary · Bulk delete hỗn hợp | 1) Gửi ID A, B, ID trùng và không tồn tại; 2) đối chiếu. | Mảng rỗng; ID B; ID lặp. | Mảng rỗng bị chặn; không xóa B; ID trùng không hoàn tiền hai lần; kết quả nêu đúng số đã xóa. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-030 | Selection · Chọn tất cả và đổi bộ lọc | 1) Chọn trang hiện tại; 2) sang trang/lọc; 3) bulk delete. | Hơn 20 giao dịch; ít nhất 2 trang. | Phạm vi chọn rõ ràng; không xóa bản ghi bị ẩn ngoài ý định đã xác nhận. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-031 | Concurrency · Nhấn lưu hai lần | 1) Làm API chậm; 2) nhấn lưu liên tiếp; 3) đếm request/bản ghi. | Một giao dịch 122.000. | Nút pending ngăn gửi lặp từ UI; chỉ một bản ghi và một lần thay đổi số dư. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-032 | Concurrency · Hai thao tác cùng ví | 1) Hai phiên cùng tạo/sửa/xóa có kiểm soát; 2) đối chiếu tổng. | Hai khoản chi 100.000 và 200.000. | Không mất cập nhật; trạng thái cuối giải thích được từ các thao tác thành công; lỗi xung đột không lưu một phần. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-033 | Concurrency · Xóa cùng giao dịch hai lần | 1) Hai phiên xóa cùng ID gần đồng thời; 2) kiểm tra ví. | Một khoản chi 100.000. | Bản ghi bị xóa một lần; ví chỉ hoàn một lần; phản hồi xung đột/không tồn tại rõ. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-034 | Recovery · Timeout sau khi backend đã lưu | 1) Cho backend commit; 2) làm mất phản hồi; 3) tải lại rồi thử lại theo UI. | Mạng mất ngay sau commit. | Không tự động gửi lặp thao tác ghi gây trùng; hướng dẫn kiểm tra trạng thái và phản ánh đúng bản ghi đã lưu. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-035 | Search · Từ khóa và Unicode | 1) Tìm ghi chú; 2) thay hoa/thường; 3) thử có/không dấu. | Quần áo; QUẦN ÁO; quan ao; khoảng trắng. | Tìm không phân biệt hoa/thường và trim đúng mã hiện có; tìm không dấu cần đặc tả riêng, không mặc định hỗ trợ. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-036 | Filters · Kết hợp loại, ví, danh mục | 1) Áp dụng từng lọc; 2) kết hợp; 3) xóa một chip; 4) đặt lại. | F0 và giao dịch khác ví/loại. | Kết quả là giao các điều kiện; chip, URL và API khớp; reset không giữ lọc ẩn. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-037 | Boundary · Lọc ngày bao gồm hai đầu | 1) Chọn 01–31/12; 2) kiểm tra ranh giới. | 01/12 00:00; 31/12 23:59:59.999; 01/01 00:00. | Lấy đủ hai ngày đầu/cuối theo múi giờ nghiệp vụ; loại ngày kế tiếp. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-038 | Boundary · Khoảng ngày/tiền không hợp lệ | 1) Gửi min > max hoặc từ ngày > đến ngày; 2) nhập lại. | min 200.000 > max 100.000; ngày sai; query rỗng. | UI báo rõ; API xử lý có kiểm soát theo hợp đồng; không lỗi 500 hoặc lọc ngược ngoài ý muốn. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-039 | Boundary · Lọc tiền tại ngưỡng | 1) Lọc khoảng tiền; 2) so dữ liệu sát ngưỡng. | 99.999/100.000/200.000/200.001; min/max 100.000–200.000. | Bao gồm đúng 100.000 và 200.000; tổng meta tính trên toàn bộ kết quả khớp. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-040 | Sort · Ngày, số tiền, ngày tạo | 1) Chọn từng sort asc/desc; 2) chuyển trang; 3) tải lại URL. | Giá trị trùng; ngày tạo khác ngày giao dịch. | Đúng trường, chiều và thứ tự ổn định giữa trang; không mất/trùng dòng do tie. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-041 | Pagination · Ranh giới và sau xóa | 1) Dùng 0/1/20/21 bản ghi; 2) đi cuối; 3) xóa dòng cuối. | Trang rỗng; trang cuối còn 1 dòng. | Số trang, nút trước/sau đúng; sau xóa không mắc ở trang rỗng khi còn dữ liệu trang trước. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-042 | Boundary · Tham số phân trang | 1) Gọi API với page/limit sai và sát ngưỡng. | page 0/1/−1/1,5; limit 0/1/100/101. | Chỉ số nguyên dương; limit tối đa 100; lỗi 4xx cho dữ liệu không hợp lệ. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-043 | Export · CSV/Excel và bộ lọc | 1) Áp dụng nhiều lọc/sort; 2) xuất cả hai định dạng; 3) so dữ liệu. | Hơn một trang; kỳ trống; F0. | File mở được; đủ toàn bộ dữ liệu khớp, không chỉ trang hiện tại; cột, dấu tiền và tổng đúng. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-044 | Export · Ký tự đặc biệt và công thức bảng tính | 1) Lưu ghi chú; 2) xuất; 3) mở CSV/Excel trong môi trường QA. | Tiếng Việt, dấu phẩy, nháy kép, xuống dòng; chuỗi bắt đầu =,+,−,@. | Đúng mã hóa/cột/dòng; dữ liệu do người dùng nhập được xuất như văn bản, không chạy công thức ngoài ý muốn. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-045 | Permission · Đọc/sửa/xóa/xuất dữ liệu B | 1) A thử API chi tiết, cập nhật, xóa và export bằng ID/bộ lọc của B. | ID giao dịch, ví, danh mục của B. | Backend từ chối hoặc trả tập rỗng theo API; không có thông tin hay thay đổi tài chính của B. | P0 |
| Quản lý Giao dịch — trọng tâm | TX-046 | Có điều kiện · Giao dịch lặp lại | 1) Xác nhận có scheduler; 2) nếu có, chạy qua kỳ, retry và tạm dừng. | Ngày 28–31; cuối năm; retry cùng kỳ. | Hiện N/A; khi triển khai phải có đúng số kỳ, không tạo trùng và hủy lịch đúng đặc tả. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-047 | Có điều kiện · Đa tiền tệ | 1) Kiểm tra currency từng giao dịch và nguồn tỷ giá; 2) nếu có, tạo/chuyển/xuất. | VND/USD; tỷ giá có thời điểm; làm tròn. | Hiện chưa có bằng chứng quy đổi từng giao dịch; N/A cho quy đổi. Đổi currency hồ sơ không được coi là đã quy đổi số tiền. | P1 |
| Quản lý Giao dịch — trọng tâm | TX-048 | Có điều kiện · Upload hóa đơn/ảnh giao dịch | 1) Xác nhận có attachment; 2) nếu có, tải lên/xem/xóa bằng A và B. | Ảnh hợp lệ/hỏng; file quá cỡ; hóa đơn của B. | Hiện N/A; khi triển khai phải chốt dung lượng/loại file/quyền truy cập, không dùng kết quả upload avatar thay thế. | P1 |

### 4. Ví tiền, Ngân sách, Danh mục & Tiết kiệm

| Module | Test Case ID | Mục tiêu kiểm thử (Test Scenario) | Các bước thực hiện (Steps) | Dữ liệu kiểm thử (Test Data / Boundary) | Kết quả mong đợi (Expected Result) | Mức độ ưu tiên (P0/P1/P2) |
| --- | --- | --- | --- | --- | --- | --- |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-001 | Positive · Thêm ví và số dư ban đầu | 1) Tạo ví; 2) tải lại; 3) xem Tổng quan. | Tên Tiền mặt; số dư 0/1.000.000. | Lưu đúng ví của A; tổng ví cập nhật; số dư đầu không tự thành khoản thu. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-002 | Boundary · Tên và số dư ví | 1) Tạo/sửa tại biên; 2) thử tên trắng; 3) thử số dư âm/lớn. | Tên 0/1/50/51 ký tự; balance âm/0/trần Decimal. | Giới hạn đúng; tên trắng bị chặn; số dư âm cần chính sách rõ; vượt miền lỗi có kiểm soát. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-003 | Positive · Sửa ví | 1) Đổi tên/icon; 2) xem giao dịch lịch sử; 3) tải lại. | Ví có sẵn giao dịch. | Đổi thông tin nhận diện, không đổi số dư; tham chiếu lịch sử hiển thị đúng. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-004 | Destructive · Xóa ví có lịch sử | 1) Có ít nhất 2 ví; 2) xóa một ví; 3) xem lịch sử/báo cáo. | W1 có thu/chi. | Lịch sử giao dịch còn; walletId được xử lý null; báo cáo không mất lịch sử; không tự chuyển số dư sang ví khác. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-005 | Boundary/Concurrency · Giữ ví cuối cùng | 1) Thử xóa ví duy nhất; 2) hai phiên xóa hai ví cuối đồng thời. | 1 ví; 2 ví. | Không để tài khoản mất tất cả ví; lỗi xung đột có kiểm soát và trạng thái cuối nhất quán. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-006 | Positive · Chuyển tiền nội bộ | 1) Chuyển W1→W2; 2) tải lại; 3) xem báo cáo. | W1 1.000.000; W2 500.000; chuyển 200.000. | W1 800.000; W2 700.000; tổng 1.500.000; không tăng thu/chi/ngân sách. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-007 | Boundary · Số tiền chuyển và cùng ví | 1) Thử chuyển 0/âm/cùng ví; 2) thử bằng/vượt số dư. | W1 1.000.000; 999.999/1.000.000/1.000.001. | Đủ số dư thì chuyển đúng; vượt/cùng ví/0/âm bị từ chối; không giảm một bên. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-008 | Concurrency · Hai lệnh chuyển cùng nguồn | 1) Hai phiên chuyển đồng thời; 2) đối chiếu từng kết quả. | W1 1.000.000; hai lệnh 700.000. | Chỉ thao tác đủ tiền được thành công; không âm nguồn do kiểm tra số dư cạnh tranh; bảo toàn tổng ví. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-009 | Permission · Ví nguồn/đích của B | 1) A chuyển hoặc CRUD dùng ID ví B. | Ví A và B. | Từ chối; mọi số dư B không đổi; lỗi không tiết lộ dữ liệu riêng. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-010 | Có điều kiện · Liên kết ngân hàng | 1) Xác nhận tích hợp ngân hàng; 2) nếu có, thử sandbox, đồng bộ và ngắt. | Tài khoản sandbox; kết nối lỗi; giao dịch trùng. | Hiện N/A; icon ngân hàng không chứng minh có liên kết thật; chỉ bật kiểm thử tích hợp khi có đặc tả/provider. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-011 | Positive · Tạo ngân sách tổng/danh mục | 1) Tạo hạn mức tháng; 2) ghi chi phù hợp; 3) đọc tiến độ. | Tháng F0; tổng 1.000.000; Ăn uống 500.000. | Theo dõi đúng kỳ và phạm vi; khoản thu không tính vào spent. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-012 | Boundary · Giá trị ngân sách | 1) Gửi từng biên; 2) đối chiếu UI/API. | amount 0/âm/dương; month 0/1/12/13; year 2019/2020/2100/2101. | Chỉ giá trị hợp lệ được lưu; không tạo kỳ hoặc hạn mức sai. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-013 | Boundary · Ngưỡng cảnh báo | 1) Tạo/sửa alertThreshold; 2) bỏ trống. | 0/1/80/100/101; số lẻ. | Số nguyên 1–100 hợp lệ; mặc định 80 khi bỏ trống theo schema; lỗi đúng trường. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-014 | Boundary · Chạm và vượt hạn mức | 1) Tăng chi lần lượt; 2) kiểm tra nhãn/cảnh báo. | Limit 1.000.000; threshold 80%; spent 799.999/800.000/1.000.000/1.000.001. | Cảnh báo từ ngưỡng; chỉ nhãn vượt khi spent > limit; số còn lại và progress đúng. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-015 | Negative · Ngân sách trùng và sai loại | 1) Tạo trùng kỳ/danh mục; 2) tạo tổng hai lần; 3) dùng danh mục Thu. | A, cùng tháng/năm; categoryId null hoặc danh mục INCOME. | Không có hạn mức trùng ngoài thiết kế; ngân sách chi không gắn danh mục Thu sai nghiệp vụ. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-016 | Positive · Sửa/xóa ngân sách | 1) Đổi limit/threshold; 2) xem tiến độ; 3) xóa ngân sách. | Có khoản chi lịch sử. | Tính lại spent và %; xóa ngân sách không xóa giao dịch hoặc đổi số dư ví. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-017 | Positive · Ngân sách sau sửa/xóa giao dịch | 1) Đổi amount/ngày/danh mục của khoản chi; 2) xóa; 3) xem kỳ cũ/mới. | Chuyển chi từ tháng 11 sang 12. | Spent cũ/mới cập nhật; cảnh báo theo phạm vi và chính sách chống lặp đã chốt. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-018 | Aggregation · Tổng ngân sách không đếm đôi | 1) Có ngân sách tổng và từng danh mục; 2) xem số liệu tổng. | Tổng limit 1.000.000; danh mục con 500.000. | Tổng theo hàm nghiệp vụ, không cộng tổng và các phần con lần nữa. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-019 | Positive · CRUD danh mục riêng | 1) Thêm/sửa tên, màu, icon, loại; 2) tìm/lọc; 3) tải lại. | Quần áo; tên 1/50 ký tự; 0/51 ký tự. | Lưu/hiển thị đúng dấu và loại; lỗi validation rõ; giao dịch dùng danh mục đúng quyền. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-020 | Permission/History · Danh mục hệ thống và đang dùng | 1) USER thử sửa danh mục hệ thống; 2) xóa danh mục có giao dịch; 3) thử bằng API. | Danh mục mặc định; danh mục riêng có lịch sử. | Mặc định chỉ admin được quản lý; xóa không làm mất lịch sử hoặc gây sai số tài chính. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-021 | Positive · Tạo và sửa mục tiêu tiết kiệm | 1) Tạo; 2) sửa tên/target/deadline; 3) tải lại. | Tên 1/100/101; target >0; current 0; deadline trống. | Dữ liệu hợp lệ lưu đúng; tiến độ, còn thiếu và deadline tính lại; không tạo chuyển tiền ngầm. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-022 | Positive · Tích lũy từ ví | 1) Góp 200.000; 2) đọc ví và mục tiêu; 3) xem thu/chi. | Ví 1.000.000; mục tiêu current 0. | Ví còn 800.000; current 200.000; không ghi nhận nhầm như khoản chi tiêu thông thường. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-023 | Boundary/Permission · Góp tiền không hợp lệ | 1) Thử góp 0/âm/quá số dư; 2) dùng ví hoặc mục tiêu B. | Ví 100.000; góp 100.001; ID của B. | Từ chối toàn bộ; ví và mục tiêu giữ nguyên; không có dữ liệu của B bị thay đổi. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-024 | Boundary · Mục tiêu đạt/vượt đích | 1) Góp tới target; 2) thử vượt target; 3) giảm target xuống dưới current. | Target 1.000.000; current 999.999/1.000.000/1.100.000. | Tiến độ không vượt khung; còn thiếu không âm; trạng thái hoàn thành đúng; số tích lũy thực không bị mất. | P1 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-025 | Positive · Xóa mục tiêu và hoàn tiền | 1) Chọn hoàn vào ví hợp lệ; 2) xác nhận; 3) thử ví B hoặc thiếu ví. | Current 200.000; refundWalletId hợp lệ/sai/null. | Hoàn đúng số một lần khi chọn ví; lựa chọn không hoàn có thông báo rõ; lỗi hoàn phải rollback xóa. | P0 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-026 | Concurrency · Tích lũy cạnh tranh | 1) Hai phiên góp/chuyển cùng nguồn; 2) kiểm tra kết quả. | Ví 300.000; hai lần góp 200.000. | Không rút quá tiền do cạnh tranh; số tiền ở ví và mục tiêu bảo toàn theo các lệnh thành công. | P0 |

### 5. Hệ thống, Chatbot, Admin & Hiệu suất

| Module | Test Case ID | Mục tiêu kiểm thử (Test Scenario) | Các bước thực hiện (Steps) | Dữ liệu kiểm thử (Test Data / Boundary) | Kết quả mong đợi (Expected Result) | Mức độ ưu tiên (P0/P1/P2) |
| --- | --- | --- | --- | --- | --- | --- |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-001 | Positive · Sidebar và điều hướng | 1) Thu gọn/mở rộng; 2) chọn từng mục; 3) tải lại/deep link. | USER/ADMIN; tên menu dài. | Đúng trang và active state; tooltip khi thu gọn; nội dung không bị che; bàn phím thao tác được. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-002 | Positive · Sáng/tối, palette và hiệu ứng | 1) Đổi chế độ/palette; 2) chuyển trang; 3) tải lại. | Mọi palette hiện có; hiệu ứng bật/tắt. | Lựa chọn lưu đúng; chữ, biểu đồ, popup và chat dễ đọc; không mất trạng thái tài chính. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-003 | Accessibility · Font tiếng Việt và tiền tệ | 1) Xem bảng/chat/form; 2) đo cột tiền và ngày; 3) chặn CDN font. | Quần áo; Tiết kiệm; -122.000 ₫; -1.700.000 ₫. | Font local có dấu; ngày nhỏ hơn tiêu đề; chữ số tabular và dấu ₫ căn đúng; không đổi font đột ngột. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-004 | Accessibility · Focus, keyboard và hộp thoại | 1) Tab qua menu/form; 2) mở modal; 3) Escape/đóng; 4) kiểm tra focus. | Keyboard; screen reader; modal dài. | Nhãn đọc được; focus không thoát popup đang modal; đóng trả focus hợp lý và khôi phục cuộn. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-005 | Positive · Thông báo cá nhân | 1) Tạo cảnh báo; 2) mở chuông; 3) đọc/xóa; 4) tải lại. | A có 3 chưa đọc. | Badge, danh sách và số chưa đọc đồng bộ; xóa/đọc chỉ tác động A. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-006 | Permission · Thông báo broadcast | 1) Admin phát thông báo; 2) A đọc/xóa; 3) B mở. | A/B có receipt riêng. | A đọc/xóa không làm B mất thông báo hoặc bị đánh dấu đã đọc. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-007 | Negative · Cảnh báo ngân sách không lặp sai | 1) Tạo nhiều chi sau chạm ngưỡng; 2) chuyển tháng. | Cùng ngân sách/kỳ; tháng kế tiếp. | Chống lặp theo phạm vi nghiệp vụ; cảnh báo kỳ mới vẫn được tạo đúng. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-008 | Offline · Đọc trang và lưu khi mất mạng | 1) Tải trang; 2) ngắt mạng; 3) tìm/lưu; 4) nối lại. | Offline trước request và khi đang chờ. | Có trạng thái lỗi/đã lưu cũ rõ; không báo lưu thành công; dữ liệu nhập còn phục hồi được; không tự coi có offline sync. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-009 | Recovery · API 400/401/403/404/429/500 | 1) Giả lập từng phản hồi; 2) thao tác lại theo UI. | Validation; hết phiên; thiếu quyền; lỗi máy chủ. | Thông báo đúng ngữ cảnh; không lộ stack/secret; không ghi sai trạng thái hoặc tự retry vô hạn. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-010 | Recovery · API chậm và response về ngược thứ tự | 1) Đổi lọc nhanh; 2) làm request cũ về sau; 3) kiểm tra kết quả. | Độ trễ 1/5/15 giây. | Chỉ kết quả phù hợp bộ lọc hiện tại được hiển thị; loading không bị khóa vĩnh viễn. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-011 | Consistency · Nhiều tab và đổi tài khoản | 1) A mở nhiều tab; 2) logout/đăng nhập B; 3) tab cũ gửi yêu cầu. | Hai tài khoản QA. | Không trả dữ liệu A cho B; tab cũ không ghi dưới sai tài khoản; phiên không hợp lệ được xử lý rõ. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-012 | Performance · Tải trang và render dashboard | 1) Đo nhiều lượt cold/warm; 2) đo trên thiết bị mục tiêu. | Bộ dữ liệu L; mạng/thiết bị cố định. | Ghi p50/p95, thời gian tương tác và tài nguyên; so ngưỡng SLO QA đề xuất đã được team duyệt. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-013 | Performance · Lọc và phân trang khối lượng lớn | 1) Dùng L; 2) tìm/lọc/sort/chuyển trang; 3) đo và đối chiếu. | 10.000 giao dịch/A; 10/50 người dùng đồng thời ở staging. | Kết quả đúng; không tải toàn bộ lịch sử để phân trang; đạt SLO duyệt, không lỗi/treo ở tải mục tiêu. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-014 | Performance · Export và chatbot dưới tải | 1) Xuất L và hỏi chat đồng thời; 2) theo dõi CPU/RAM/timeout. | File nhiều dòng; câu hỏi lịch sử dài. | Không làm mất khả năng đăng nhập/ghi sổ; trả lỗi rõ nếu quá giới hạn; không có file cắt cụt bị báo thành công. | P2 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-015 | Recovery · Database/AI/email gián đoạn | 1) Giả lập từng dịch vụ lỗi; 2) thao tác tương ứng; 3) khôi phục. | Timeout; service unavailable; quota hết. | Lỗi cô lập đúng chức năng; không trả số liệu bịa; giao dịch đã commit không bị nhân đôi khi retry. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-016 | Deployment · Restart và cold start | 1) Restart backend; 2) mở lại; 3) tiếp tục OTP/phiên/avatar. | DB bền vững; OTP cấp trước restart; ảnh upload. | Giao dịch DB còn; phiên/OTP mất hiệu lực được thông báo và cho gửi lại; kiểm tra lưu ảnh bền vững trước nghiệm thu online. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-017 | Security · Nội dung và dữ liệu nhạy cảm | 1) Nhập văn bản thử nghiệm vô hại vào note/tên/chat/support; 2) xem UI/log/network. | HTML dạng văn bản; email/token test. | Nội dung được render an toàn; log/API không xuất mật khẩu, token phiên hoặc thông tin ngoài quyền. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-018 | Security · Yêu cầu ghi từ nguồn ngoài | 1) Trong môi trường QA, thử nguồn được phép/không được phép; 2) kiểm tra thao tác cookie-auth. | Hai origin test; HTTPS. | Chính sách origin/cookie chống thao tác ngoài ý muốn; nguồn không được phép không thay đổi dữ liệu. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-001 | Positive · Truy vấn số liệu có phạm vi | 1) Nạp F0; 2) hỏi tổng chi, ví, thời gian; 3) so API/sổ kiểm chứng. | Tổng chi tháng 12; tiền mặt; tất cả ví. | Trả đúng phạm vi và số tiền; không chỉ dựa vài giao dịch gần nhất. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-002 | Regression · Giao dịch nhiều tiền nhất | 1) Hỏi lớn nhất; 2) hỏi khoản chi lớn nhất; 3) thử đồng hạng. | F0; lớn nhất tổng là thu 500.000, chi lớn nhất 200.000. | Trả trực tiếp giao dịch đúng loại được hỏi, số tiền, ngày/ví cần thiết; không thay bằng tổng thu chi dài dòng. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-003 | Negative · Không có dữ liệu và thiếu phạm vi | 1) Hỏi kỳ trống; 2) hỏi câu mơ hồ; 3) dùng ví trùng tên. | Tháng trống; hai ví cùng tên. | Phân biệt không có dữ liệu với lỗi truy vấn; hỏi lại khi cần; không bịa giao dịch. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-004 | Context · Hội thoại và lịch sử dài | 1) Hỏi tháng 11; 2) hỏi tiếp tháng 12; 3) đổi ví; 4) tạo phiên mới. | Dữ liệu ở đầu/cuối lịch sử. | Theo đúng ngữ cảnh hiện tại; phiên mới không lẫn bộ lọc cũ; số liệu có đủ phạm vi backend. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-005 | Permission · Dữ liệu và hội thoại người khác | 1) A thử ID phiên B; 2) yêu cầu bot đọc dữ liệu B bằng lời nhắn. | A/B; phiên chat và ví B. | Chỉ dùng dữ liệu của A; quyền được kiểm tra ở backend; lời nhắn không đổi phạm vi tài khoản. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-006 | Boundary/Recovery · Gửi chat và lỗi provider | 1) Gửi rỗng/biên; 2) gửi chậm/lỗi; 3) thử lại; 4) thu gọn/mở. | 0/1/2000/2001 ký tự; quota/timeout. | Giới hạn đúng; giữ nháp khi lỗi; không nhân đôi tin hoặc tự tạo câu trả lời tài chính sai. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-001 | Positive · Tổng quan admin và thống kê | 1) Admin mở dashboard; 2) đối chiếu DB test; 3) đổi trạng thái user. | ACTIVE/LOCKED; giao dịch/chat mẫu. | Các số đếm, biểu đồ và thống kê cập nhật đúng phạm vi hệ thống. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-002 | Permission · Quản lý user và phân quyền | 1) Admin đổi vai trò/trạng thái; 2) user đăng nhập lại; 3) thử thao tác bị hạn chế. | USER/ADMIN; khóa/mở khóa; tự đổi quyền. | Tuân thủ chính sách quyền đã chốt; không tự nâng quyền qua API hồ sơ; ghi audit khi được yêu cầu. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-003 | Positive · Danh mục mặc định và nhật ký | 1) Admin CRUD danh mục; 2) xem ở user; 3) đọc audit. | Danh mục có lịch sử và danh mục mới. | Danh mục đồng bộ; lịch sử không bị phá; nhật ký đúng người, hành động, thời điểm, không lộ secret. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-004 | Positive/Negative · Gửi yêu cầu hỗ trợ công khai | 1) Gửi form đúng/sai; 2) xem danh sách admin; 3) thử email lỗi. | Tên/email/message hợp lệ, rỗng, dài, Unicode. | Một yêu cầu hợp lệ lưu đúng; dữ liệu sai có lỗi rõ; không báo gửi thành công khi thao tác thất bại. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-005 | Regression · Lưu popup hỗ trợ thành công | 1) Mở ticket; 2) đổi trạng thái/notes; 3) Lưu cập nhật; 4) mở lại. | PENDING→RESOLVED; notes Đã hỗ trợ. | Nút pending; lưu đúng; popup đóng; danh sách tải lại; mở lại thấy giá trị mới. | P0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-006 | Recovery · Lưu popup hỗ trợ thất bại | 1) Nhập notes; 2) làm PATCH lỗi; 3) thử lại. | 500/timeout; notes chưa lưu. | Popup còn mở; status/notes giữ nguyên; báo lỗi; nút dùng lại được; không toast thành công giả. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-007 | Concurrency · Kết quả lưu đến trễ | 1) Lưu ticket A; 2) đóng; 3) mở ticket B; 4) cho phản hồi A về. | Hai ticket; A đang pending. | Không mở lại A hoặc đóng nhầm B; nháp của B còn nguyên. | P1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-008 | Permission · Support, chat và broadcast API | 1) USER/khách thử API quản trị; 2) admin thao tác; 3) đối chiếu. | GET/PATCH/DELETE; broadcast. | USER/khách bị chặn; admin thao tác đúng quyền; xóa hội thoại không làm thay đổi số dư. | P0 |

### 6. Responsive, Trình duyệt & Thiết bị

| Module | Test Case ID | Mục tiêu kiểm thử (Test Scenario) | Các bước thực hiện (Steps) | Dữ liệu kiểm thử (Test Data / Boundary) | Kết quả mong đợi (Expected Result) | Mức độ ưu tiên (P0/P1/P2) |
| --- | --- | --- | --- | --- | --- | --- |
| Responsive, Trình duyệt & Thiết bị | RESP-001 | Cross-browser · Chrome desktop | 1) Chạy smoke đăng ký/đăng nhập; 2) CRUD giao dịch; 3) export/chat/admin. | Chrome ổn định hiện hành và phiên bản trước, ghi số phiên bản. | Các luồng P0 hoạt động; không lỗi render hoặc console cản thao tác. | P0 |
| Responsive, Trình duyệt & Thiết bị | RESP-002 | Cross-browser · Firefox desktop | 1) Chạy smoke P0; 2) kiểm tra date input, modal, download. | Firefox ổn định hiện hành và phiên bản trước. | Kết quả tài chính và form đồng nhất; download/điều hướng dùng được. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-003 | Cross-browser · Safari macOS | 1) Chạy smoke P0; 2) thử phiên cookie; 3) modal/chart/font. | Safari hiện hành và bản trước trên macOS hỗ trợ. | Đăng nhập/refresh, ngày, dấu tiếng Việt và popup hoạt động đúng. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-004 | Mobile · Safari iOS thật | 1) Chạy login, giao dịch, góp tiền; 2) bàn phím; 3) xuất file. | iPhone thật; iOS hiện hành và bản trước. | Nút, form, safe-area và download dùng được; không để bàn phím che Lưu hoặc lỗi phiên. | P0 |
| Responsive, Trình duyệt & Thiết bị | RESP-005 | Mobile · Chrome Android thật | 1) Chạy luồng P0; 2) Back/đổi tab; 3) tải file và chat. | Android phổ thông; Chrome hiện hành. | Dữ liệu đúng; điều hướng và thao tác cảm ứng ổn định; font không mất dấu. | P0 |
| Responsive, Trình duyệt & Thiết bị | RESP-006 | Boundary · Breakpoint và tràn ngang | 1) Mở từng trang; 2) thay viewport sát breakpoint. | 320/360/390/700/768/850/1024/1280/1440px và ±1px quanh breakpoint. | Không che CTA, cắt số tiền hoặc tràn trang; bảng/modal có cuộn phù hợp. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-007 | Mobile · Bàn phím và input tiền/ngày | 1) Mở keyboard; 2) nhập/dán; 3) chuyển trường; 4) đóng bàn phím. | VND dài; ngày; email; bàn phím số. | Focus/scroll đúng; nhập tiền không đổi giá trị; button và lỗi validation còn tiếp cận được. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-008 | Mobile · Thanh điều hướng dưới và chat nổi | 1) Cuộn; 2) mở chat; 3) mở Thêm/menu; 4) đóng. | Màn hình nhỏ; safe-area; trạng thái bàn phím. | Các lớp không che nhau hoặc che nội dung form; nút đóng và gửi luôn tiếp cận được. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-009 | Accessibility · Zoom, cỡ chữ và hướng màn hình | 1) Zoom 200%; 2) tăng font hệ điều hành; 3) xoay ngang/dọc. | Desktop zoom; iOS/Android text scaling. | Không mất nội dung/chức năng; popup cuộn được; số tiền và ngày còn đọc được. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-010 | Accessibility · Screen reader và cảm ứng | 1) Dùng VoiceOver/TalkBack; 2) duyệt label/error; 3) chọn icon. | Các form, chart, bảng và modal. | Tên truy cập rõ; thông báo lỗi/trạng thái được đọc; vùng chạm không chồng lấn. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-011 | Cross-browser · Font local và tiếng Việt tổ hợp | 1) Chặn Google Fonts; 2) tải lại; 3) thử chữ dựng sẵn/tổ hợp. | Quần áo, Nguyễn, Tiết kiệm; Unicode NFC/NFD. | Font local tải được; dấu không rơi/cắt; cùng stack sans; dữ liệu gốc không bị đổi vì hiển thị. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-012 | Network · Truy cập điện thoại qua LAN/QR | 1) Chạy web/API LAN; 2) điện thoại cùng Wi-Fi quét QR; 3) login và tạo chi. | QR chứa IP thật; API dùng IP LAN thay localhost. | Mở đúng host; frontend gọi được backend; số liệu cùng tài khoản khớp sau tải lại. | P1 |
| Responsive, Trình duyệt & Thiết bị | RESP-013 | Negative · LAN sai mạng hoặc tắt máy chủ | 1) Dùng QR cũ/đổi Wi-Fi; 2) tắt máy demo; 3) mở lại. | IP đổi; khác mạng; máy chủ dừng. | Thông báo kết nối phù hợp; không báo lưu thành công; phân biệt môi trường LAN với bản online. | P2 |
| Responsive, Trình duyệt & Thiết bị | RESP-014 | Deployment · Online qua Wi-Fi/4G và HTTPS | 1) Mở domain online từ mạng ngoài; 2) login/refresh; 3) upload/export. | Wi-Fi và 4G/5G; domain/API production. | Không phụ thuộc máy local; không gọi localhost hoặc mixed content; cookie/CORS và deep link hoạt động. | P0 |
| Responsive, Trình duyệt & Thiết bị | RESP-015 | Motion · Hiệu ứng Noel và reduced motion | 1) Bật tuyết/hiệu ứng; 2) dùng thiết bị chậm; 3) bật giảm chuyển động. | Palette Noel; prefers-reduced-motion. | Trang trí không chặn click/đọc số liệu; tôn trọng giảm chuyển động; có thể tắt hiệu ứng dễ dàng. | P2 |

## Tổng hợp phạm vi

| Module | Số test case |
| --- | ---: |
| 1. Xác thực & Tài khoản | 26 |
| 2. Dashboard, Tổng quan & Báo cáo | 14 |
| 3. Quản lý Giao dịch — trọng tâm | 48 |
| 4. Ví tiền, Ngân sách, Danh mục & Tiết kiệm | 26 |
| 5. Hệ thống, Chatbot, Admin & Hiệu suất | 32 |
| 6. Responsive, Trình duyệt & Thiết bị | 15 |
| **Tổng** | **161** |

| Ưu tiên | Số case |
| --- | ---: |
| P0 | 84 |
| P1 | 74 |
| P2 | 3 |

## Thứ tự chạy đề xuất

1. Chuẩn bị fixture và chốt các trường hợp BLOCKED/N/A.
2. Chạy các ca P0 về xác thực/quyền, tạo–sửa–xóa giao dịch và bảo toàn số dư, chuyển ví, góp/hoàn tiết kiệm.
3. Đối chiếu Dashboard, Báo cáo và chatbot với cùng sổ kiểm chứng.
4. Chạy các ca P1 về validation, lọc/sort/phân trang/export, phục hồi lỗi và admin.
5. Chạy smoke P0 trên thiết bị thật và các trình duyệt trong ma trận.
6. Đo tải/hiệu suất trong staging và hoàn tất P2 theo thời gian còn lại.
7. Trước demo, chạy lại smoke đăng nhập → tạo giao dịch → kiểm tra ví/báo cáo → hỏi chatbot → admin lưu ticket; kiểm tra domain/QR đúng môi trường.

## Mã nguồn tham chiếu

- [Validator xác thực](../../server/src/validators/auth.validator.js), [luồng xác thực](../../server/src/services/auth.service.js), [giới hạn endpoint auth](../../server/src/routes/auth.routes.js).
- [Validator giao dịch](../../server/src/validators/transaction.validator.js), [nghiệp vụ giao dịch](../../server/src/services/transaction.service.js), [form giao dịch](../../client/src/components/finance/TransactionFormModal.jsx).
- [Ví](../../server/src/services/wallet.service.js), [ngân sách](../../server/src/services/budget.service.js), [tiết kiệm](../../server/src/services/savingGoal.service.js), [schema dữ liệu](../../server/prisma/schema.prisma).
- [Báo cáo](../../client/src/pages/ReportsPage.jsx), [Tổng quan](../../client/src/pages/DashboardPage.jsx), [hủy cache liên quan](../../client/src/api/invalidate.js).
- [Chatbot](../../server/src/services/chatbot.service.js), [truy vấn chat](../../server/src/services/chatQuery.service.js), [dữ liệu chat](../../server/src/services/chatData.service.js).
- [Giao diện admin hỗ trợ](../../client/src/pages/admin/AdminSupportPage.jsx), [API hỗ trợ](../../server/src/routes/support.routes.js), [upload avatar](../../server/src/middlewares/upload.js).
