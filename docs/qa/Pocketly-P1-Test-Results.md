# Pocketly — Kết quả kiểm thử P1, đợt 1

Kết quả hoàn thiện mới nhất nằm tại [Pocketly-P1-Completion-Results.md](Pocketly-P1-Completion-Results.md). Báo cáo dưới đây được giữ làm lịch sử đợt đầu.

Ngày 23/12/2026. Kết quả áp dụng cho working tree chưa commit, gồm các thay đổi P0 trước đó và sửa P1 dưới đây. Ma trận gốc có **74 hàng P1**.

## Kết quả đã xác nhận

| Kiểm tra | Kết quả |
| --- | --- |
| Toàn bộ backend Jest, gồm P0 và P1 | **202/202 test đạt**, 9 suite |
| Hai file backend P1 mới | **98 test đạt**, gồm 74 validation/controller/mock và 24 DB/API |
| Toàn bộ frontend Vitest | **99/99 test đạt**, gồm 3 regression mới |
| Frontend production build | Đạt, xuất thư mục artifact riêng |
| Frontend lint | 0 lỗi, 5 cảnh báo |
| ESLint các file backend thay đổi trong P1 và hai file test mới | 0 lỗi, 0 cảnh báo |
| Typecheck | Không có script riêng trong dự án JavaScript hiện tại |

**301 test đạt không tương đương 74 ca P1 đều đã PASS.** Các suite có nhiều ca P0/hồi quy cũ và một hàng ma trận có nhiều biến thể cần kiểm tra. Phân loại từng hàng dưới đây là **9 PASS, 42 PARTIAL, 10 BLOCKED, 5 N/A, 8 NOT RUN**.

Đây là một đợt thực thi P1 có giới hạn bằng chứng. Chưa hoàn thành nghiệm thu toàn bộ P1. Tám hàng NOT RUN được liệt kê rõ, không được gộp vào PASS.

### Môi trường

- Node.js 24.22.3, TZ=Asia/Ho_Chi_Minh.
- PostgreSQL 16, container QA riêng `pocketly-p0-qa-20261223`, DB `pocketly_p0_qa`, loopback port 15432. Hai suite tích hợp P0/P1 có guard tên DB. Không chạy các thao tác QA trên DB tài chính đang sử dụng.
- Docker engine ban đầu chưa hoạt động. Sau khi engine sẵn sàng, đã mở container QA và chạy đầy đủ backend. Các kết quả DB trong báo cáo là kết quả sau khi engine hoạt động.
- Mailer/AI provider được mock trong suite. Frontend dùng jsdom và API mock. Đợt P1 này **chưa chạy Chrome/Safari/Firefox E2E mới**, không dùng kết quả viewport cũ để xác nhận responsive P1.
- Các artifact JSON kết quả cuối nằm tại [backend](artifacts/P1-server-after.json), [frontend](artifacts/P1-frontend-after.json). Tên test có ID ma trận để đối chiếu.

## Lỗi đã tái hiện, sửa và chạy lại

| Lỗi | Bằng chứng trước sửa | Kết quả sau sửa |
| --- | --- | --- |
| Tên chỉ chứa khoảng trắng được chấp nhận | Validation tên hồ sơ/đăng ký, ví, danh mục, mục tiêu thất bại | Trim trước min/max. Chặn tên rỗng sau trim khi tạo/sửa. |
| Ngày không tồn tại hoặc chuỗi ngày có đuôi vẫn lọt | 29/02/2027, 31/04, ngày có ký tự thừa được nhận | Validator lịch dùng chung kiểm tra tháng, ngày và năm nhuận. Giữ hỗ trợ ngày lịch và ISO timestamp có timezone hợp lệ. API từ chối trước ghi, ví không đổi. |
| Khoảng lọc ngày/tiền đảo và ngày lỗi chưa bị chặn | Các assertion range invalid thất bại | Schema lọc chặn ngày lỗi, min âm, min > max và startDate > endDate. |
| Báo cáo dùng parseInt/chuẩn hóa ngầm query sai | Kiểm tra bổ sung phát hiện thiếu schema query tại controller | Schema chung kiểm tra tháng/năm/số tháng/limit và đủ hai đầu range. Các API báo cáo trả 400 trước service đối với query sai. |
| Thứ tự khi giá trị sort trùng chưa ổn định | Assertion secondary ordering thất bại | Thêm ID làm khóa phụ cùng chiều. DB xác nhận phân trang date/amount/createdAt không trùng hoặc thiếu ID ở biến thể asc đã chạy. |
| CSV chưa escape tên ví/danh mục và chưa neutralize công thức | Assertion tên chứa dấu nháy/dấu phẩy và tiền tố công thức thất bại | Quote/escape toàn bộ cột chữ. Prefix =,+,-,@ ở phần đầu sau whitespace/control được xuất dạng text có dấu nháy đơn. Không đổi dữ liệu đã lưu. ExcelJS giữ ô văn bản, không biến thành formula. |
| Trang cuối rỗng không quay về trang hợp lệ | Frontend regression TX-041 thất bại | Sau fetch, nếu page vượt totalPages thì sửa URL về trang cuối hợp lệ và xóa selection. Test sau sửa đạt. |
| ID giao dịch sai định dạng gây lỗi 500 | Cả GET/PATCH/DELETE /transactions/not-a-uuid thất bại | Validate UUID trước service. Ba API trả 400, toàn bộ backend hồi quy đạt. |
| Select làm lọt helperText xuống DOM | Cảnh báo React được ghi nhận ở lượt P0 | Select render helperText riêng, không truyền prop đó vào DOM. Regression frontend đạt. |

Bộ validation đầu có **15 assertion thất bại**, bài trang rỗng có **1**, bài UUID có **3**. Sau sửa, toàn bộ suite cuối không còn assertion thất bại. Không xem mỗi assertion là một lỗi độc lập.

## File thay đổi trong đợt P1

- [date.validator.js](../../server/src/validators/date.validator.js), [report.validator.js](../../server/src/validators/report.validator.js) mới.
- Các validator [auth](../../server/src/validators/auth.validator.js), [wallet](../../server/src/validators/wallet.validator.js), [category](../../server/src/validators/category.validator.js), [savingGoal](../../server/src/validators/savingGoal.validator.js), [transaction](../../server/src/validators/transaction.validator.js).
- [transaction.service.js](../../server/src/services/transaction.service.js), [report.controller.js](../../server/src/controllers/report.controller.js), [transaction.controller.js](../../server/src/controllers/transaction.controller.js).
- [TransactionsPage.jsx](../../client/src/pages/TransactionsPage.jsx), [Input.jsx](../../client/src/components/ui/Input.jsx).
- Hai test mới [p1.validation.test.js](../../server/tests/p1.validation.test.js), [p1.integration.test.js](../../server/tests/p1.integration.test.js).
- Bổ sung regression vào [FinancePages.test.jsx](../../client/src/test/FinancePages.test.jsx) và [sharedUiComponents.test.jsx](../../client/src/test/sharedUiComponents.test.jsx).

Không thay đổi quy tắc làm tròn VND, chi vượt số dư, quy đổi tiền tệ hoặc chính sách ngày tương lai. Query báo cáo không hợp lệ hiện trả 400 thay vì âm thầm lấy một kỳ khác. CSV có dấu nháy đơn bảo vệ ở cột text có tiền tố công thức. Đây là thay đổi có chủ đích trong hành vi validation/export.

## Trạng thái từng hàng P1

PASS ghi nhận đạt trong mức kiểm tra được mô tả. PARTIAL có bằng chứng nhưng thiếu biến thể/UI/môi trường. BLOCKED cần đặc tả, thiết bị hoặc môi trường. NOT RUN chưa được thực thi trong đợt này. N/A là tính năng điều kiện chưa có.

| Module | ID | Mục tiêu | Trạng thái | Bằng chứng / phần còn thiếu |
| --- | --- | --- | --- | --- |
| Xác thực & Tài khoản | AUTH-002 | Negative · Email trùng và chuẩn hóa email | **PARTIAL** | Schema chuẩn hóa chữ hoa, email sai định dạng bị chặn. Hồi quy API email trùng đạt. Chưa chạy lại đầy đủ UI với khoảng trắng hai đầu. |
| Xác thực & Tài khoản | AUTH-003 | Boundary · Họ tên | **PARTIAL** | Kiểm tra độ dài 1/2/100/101 và tên toàn khoảng trắng ở schema đạt sau sửa trim. Chưa lặp tất cả qua UI. |
| Xác thực & Tài khoản | AUTH-005 | Negative · Email, trường thiếu và điều khoản | **PARTIAL** | Bộ frontend đăng ký/đăng nhập/điều hướng có hồi quy đạt. Chưa tách đủ biến thể của hàng này. |
| Xác thực & Tài khoản | AUTH-009 | Recovery · Email chậm hoặc dịch vụ gửi thư lỗi | **NOT RUN** | Chưa chạy fault injection gửi OTP lỗi/chậm và phục hồi email trong đợt P1 này. |
| Xác thực & Tài khoản | AUTH-012 | Security · Giới hạn yêu cầu xác thực | **PARTIAL** | HTTP test xác nhận 30 request lỗi được xử lý và request 31 trả 429. Chưa kiểm tra phục hồi sau đủ 15 phút. |
| Xác thực & Tài khoản | AUTH-013 | Positive · Điều hướng sau đăng nhập | **PARTIAL** | Bộ frontend đăng ký/đăng nhập/điều hướng có hồi quy đạt. Chưa tách đủ biến thể của hàng này. |
| Xác thực & Tài khoản | AUTH-017 | Positive/Negative · Quên mật khẩu | **PARTIAL** | Hồi quy reset token và UI quên mật khẩu đạt. Chưa đối chiếu phản hồi email tồn tại/không tồn tại và link trong hộp thư thật. |
| Xác thực & Tài khoản | AUTH-020 | Positive/Boundary · Cập nhật hồ sơ | **PARTIAL** | Schema hồ sơ chặn tên trắng. Hồi quy phân quyền hồ sơ đạt. Chưa bao phủ cập nhật currency và toàn bộ tên biên qua UI/API. |
| Xác thực & Tài khoản | AUTH-021 | Boundary/Security · Upload avatar | **NOT RUN** | Chưa upload bộ file JPEG/PNG/WebP/GIF, ảnh hỏng và các mốc 3 MiB. |
| Xác thực & Tài khoản | AUTH-026 | Có điều kiện · 2FA đăng nhập | **N/A** | Tính năng điều kiện chưa được triển khai theo ma trận gốc, chưa có thay đổi bổ sung trong lượt này. |
| Dashboard, Tổng quan & Báo cáo | DASH-002 | Recovery · Tài khoản mới và kỳ không có dữ liệu | **PARTIAL** | Frontend xử lý tỷ lệ số 0/âm và trạng thái trống có hồi quy đạt. Chưa đủ fixture so sánh 0→0/0→100000/100000→0 tại dashboard. |
| Dashboard, Tổng quan & Báo cáo | DASH-004 | Positive · Cơ cấu chi tiêu | **PARTIAL** | Hồi quy tính tổng/báo cáo/ngân sách/mục tiêu và formatter đạt. Chưa đối chiếu trực quan đầy đủ widget/tooltip/link theo hàng. |
| Dashboard, Tổng quan & Báo cáo | DASH-006 | Boundary · So sánh tháng trước bằng 0 | **PARTIAL** | Frontend xử lý tỷ lệ số 0/âm và trạng thái trống có hồi quy đạt. Chưa đủ fixture so sánh 0→0/0→100000/100000→0 tại dashboard. |
| Dashboard, Tổng quan & Báo cáo | DASH-008 | Positive · Giao dịch gần đây | **PARTIAL** | Hồi quy tính tổng/báo cáo/ngân sách/mục tiêu và formatter đạt. Chưa đối chiếu trực quan đầy đủ widget/tooltip/link theo hàng. |
| Dashboard, Tổng quan & Báo cáo | DASH-009 | Positive · Tiến độ ngân sách và mục tiêu | **PARTIAL** | Hồi quy tính tổng/báo cáo/ngân sách/mục tiêu và formatter đạt. Chưa đối chiếu trực quan đầy đủ widget/tooltip/link theo hàng. |
| Dashboard, Tổng quan & Báo cáo | DASH-010 | Recovery · Một API dashboard lỗi | **NOT RUN** | Chưa fault injection độc lập từng API dashboard để kiểm tra phần lỗi không hiển thị thành số 0. |
| Dashboard, Tổng quan & Báo cáo | DASH-012 | Boundary · Khoảng thời gian báo cáo sai | **PASS** | Schema/controller và API thật chặn tháng 0/13, năm ngoài miền, khoảng tháng ngược/thiếu một đầu và query không phải số. Trả 400 trước truy vấn. |
| Dashboard, Tổng quan & Báo cáo | DASH-013 | Positive · Top danh mục và Excel báo cáo | **PARTIAL** | Hồi quy kỳ báo cáo backend đạt. Chưa đối chiếu top >5 danh mục, đồng hạng và Excel báo cáo bằng phép cộng độc lập. |
| Quản lý Giao dịch — trọng tâm | TX-003 | Positive · Hủy tạo và mở lại form | **PARTIAL** | Form giao dịch có hồi quy khởi tạo/chuyển loại/mở sửa đạt. Chưa đủ hủy bằng Escape/nền ngoài và mở lại. |
| Quản lý Giao dịch — trọng tâm | TX-009 | Negative · Dữ liệu số sai kiểu | **PARTIAL** | Schema chặn abc, chuỗi số, null, boolean cho amount. Chưa chạy payload JSON hỏng và toàn bộ thao tác dán trên UI. |
| Quản lý Giao dịch — trọng tâm | TX-011 | Boundary · Ghi chú UI và API | **PARTIAL** | DB/API xác nhận 499/500 được lưu nguyên, 501 bị chặn. Chưa chạy riêng các mốc UI 254/255/256. |
| Quản lý Giao dịch — trọng tâm | TX-012 | Positive/Negative · Unicode và nội dung HTML | **PARTIAL** | DB/CSV/Excel giữ Unicode, emoji, dấu nháy và xuống dòng. Chưa kiểm tra văn bản HTML trên bảng/modal thực. |
| Quản lý Giao dịch — trọng tâm | TX-013 | Boundary · Ngày quá khứ/tương lai | **BLOCKED** | Chưa chốt nghiệp vụ giao dịch tương lai và tác động tới số dư, giữ chính sách hiện có. |
| Quản lý Giao dịch — trọng tâm | TX-014 | Boundary · Ngày không tồn tại và năm nhuận | **PASS** | Năm nhuận 2028 hợp lệ. 29/02/2027, 31/04 và chuỗi thừa bị chặn. API thật trả 400, không ghi dữ liệu và không đổi số dư. |
| Quản lý Giao dịch — trọng tâm | TX-018 | Permission · ID không hợp lệ/không tồn tại | **PARTIAL** | Đã sửa và xác nhận GET/PATCH/DELETE với ID sai trả 400. Hồi quy ví không tồn tại/xóa đạt, chưa bao phủ hết các ID đầu vào ở UI. |
| Quản lý Giao dịch — trọng tâm | TX-027 | Negative · Hủy xóa | **PASS** | UI test mở xác nhận rồi Hủy. Không gọi DELETE, giao dịch vẫn hiển thị. |
| Quản lý Giao dịch — trọng tâm | TX-030 | Selection · Chọn tất cả và đổi bộ lọc | **PARTIAL** | Hồi quy bỏ filter/chuyển trang reset tham số đạt, code setFilters xóa selection. Chưa chạy đầy đủ chọn tất cả rồi bulk qua nhiều trang. |
| Quản lý Giao dịch — trọng tâm | TX-035 | Search · Từ khóa và Unicode | **PARTIAL** | API/DB tìm QUẦN ÁO và khoảng trắng khớp Quần áo. Tìm không dấu chưa có đặc tả, chưa tính là được hỗ trợ. |
| Quản lý Giao dịch — trọng tâm | TX-038 | Boundary · Khoảng ngày/tiền không hợp lệ | **PARTIAL** | Schema/API chặn ngày không hợp lệ và range tiền/ngày đảo. Chưa kiểm tra đầy đủ cách hiển thị lỗi ở UI. |
| Quản lý Giao dịch — trọng tâm | TX-039 | Boundary · Lọc tiền tại ngưỡng | **PASS** | DB có 99999/100000/200000/200001. Min/max lấy đúng hai điểm 100000/200000, meta tổng 300000 trên toàn kết quả dù limit=1. |
| Quản lý Giao dịch — trọng tâm | TX-040 | Sort · Ngày, số tiền, ngày tạo | **PARTIAL** | Thứ tự date/amount/createdAt có ID phụ ổn định, nhiều trang không thiếu/trùng. Bài mới chạy asc, chưa lặp đủ desc và tải lại URL. |
| Quản lý Giao dịch — trọng tâm | TX-041 | Pagination · Ranh giới và sau xóa | **PASS** | API đạt 0/1/20/21 bản ghi. Test UI tái hiện trang cuối rỗng rồi đạt sau sửa tự quay về trang hợp lệ. |
| Quản lý Giao dịch — trọng tâm | TX-042 | Boundary · Tham số phân trang | **PASS** | Schema chạy page 0/1/-1/1.5 và limit 0/1/100/101, chỉ nhận số nguyên dương đúng giới hạn. |
| Quản lý Giao dịch — trọng tâm | TX-044 | Export · Ký tự đặc biệt và công thức bảng tính | **PARTIAL** | CSV quote toàn bộ cột chữ và neutralize =,+,-,@ kể cả whitespace đầu. DB/Excel xác nhận text không thành formula, UTF-8 BOM/Unicode còn nguyên. Chưa mở file bằng Excel desktop thực. |
| Quản lý Giao dịch — trọng tâm | TX-046 | Có điều kiện · Giao dịch lặp lại | **N/A** | Tính năng điều kiện chưa được triển khai theo ma trận gốc, chưa có thay đổi bổ sung trong lượt này. |
| Quản lý Giao dịch — trọng tâm | TX-047 | Có điều kiện · Đa tiền tệ | **N/A** | Tính năng điều kiện chưa được triển khai theo ma trận gốc, chưa có thay đổi bổ sung trong lượt này. |
| Quản lý Giao dịch — trọng tâm | TX-048 | Có điều kiện · Upload hóa đơn/ảnh giao dịch | **N/A** | Tính năng điều kiện chưa được triển khai theo ma trận gốc, chưa có thay đổi bổ sung trong lượt này. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-002 | Boundary · Tên và số dư ví | **PARTIAL** | Đã chặn tên ví trắng khi tạo/sửa. Chưa đủ tên 0/1/50/51 và số dư trần/âm trên API. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-003 | Positive · Sửa ví | **PASS** | DB thật đổi tên/icon ví, lịch sử dùng tên mới, số dư không đổi ngoài khoản chi đã có. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-010 | Có điều kiện · Liên kết ngân hàng | **N/A** | Tính năng điều kiện chưa được triển khai theo ma trận gốc, chưa có thay đổi bổ sung trong lượt này. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-012 | Boundary · Giá trị ngân sách | **PARTIAL** | Schema chạy tháng 0/1/12/13, năm 2019/2020/2100/2101, threshold 0/1/80/100/101/1.5. Chưa đủ biến thể UI và mặc định khi bỏ trống. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-013 | Boundary · Ngưỡng cảnh báo | **PARTIAL** | Schema chạy tháng 0/1/12/13, năm 2019/2020/2100/2101, threshold 0/1/80/100/101/1.5. Chưa đủ biến thể UI và mặc định khi bỏ trống. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-015 | Negative · Ngân sách trùng và sai loại | **PARTIAL** | Hồi quy API chặn danh mục INCOME và danh mục riêng B đạt. Chưa tách đủ ngân sách trùng tổng/danh mục cùng kỳ. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-019 | Positive · CRUD danh mục riêng | **PARTIAL** | Frontend CRUD danh mục/màu/icon/type và tìm tiếng Việt đạt. Schema đã chặn tên trắng, chưa đủ mốc tên 0/1/50/51 qua API. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-021 | Positive · Tạo và sửa mục tiêu tiết kiệm | **PARTIAL** | Schema chặn title trắng và deadline ngày không tồn tại. Hồi quy mục tiêu/tích lũy đạt, chưa đủ create/edit tại mọi biên. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-024 | Boundary · Mục tiêu đạt/vượt đích | **PARTIAL** | Frontend trạng thái hoàn thành/tiến độ và số còn thiếu có hồi quy đạt. Chưa chạy chuỗi góp vượt target rồi hạ target dưới current. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-001 | Positive · Sidebar và điều hướng | **PARTIAL** | Bộ frontend có hồi quy theme/palette/hiệu ứng, typography/formatter, modal/chat và UI liên quan. Select helperText đã hiển thị riêng, không lọt prop ra DOM. Chưa nghiệm thu trực quan/keyboard đầy đủ tất cả trang. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-002 | Positive · Sáng/tối, palette và hiệu ứng | **PARTIAL** | Bộ frontend có hồi quy theme/palette/hiệu ứng, typography/formatter, modal/chat và UI liên quan. Select helperText đã hiển thị riêng, không lọt prop ra DOM. Chưa nghiệm thu trực quan/keyboard đầy đủ tất cả trang. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-003 | Accessibility · Font tiếng Việt và tiền tệ | **PARTIAL** | Bộ frontend có hồi quy theme/palette/hiệu ứng, typography/formatter, modal/chat và UI liên quan. Select helperText đã hiển thị riêng, không lọt prop ra DOM. Chưa nghiệm thu trực quan/keyboard đầy đủ tất cả trang. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-004 | Accessibility · Focus, keyboard và hộp thoại | **PARTIAL** | Bộ frontend có hồi quy theme/palette/hiệu ứng, typography/formatter, modal/chat và UI liên quan. Select helperText đã hiển thị riêng, không lọt prop ra DOM. Chưa nghiệm thu trực quan/keyboard đầy đủ tất cả trang. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-005 | Positive · Thông báo cá nhân | **PARTIAL** | Bộ frontend có hồi quy theme/palette/hiệu ứng, typography/formatter, modal/chat và UI liên quan. Select helperText đã hiển thị riêng, không lọt prop ra DOM. Chưa nghiệm thu trực quan/keyboard đầy đủ tất cả trang. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-007 | Negative · Cảnh báo ngân sách không lặp sai | **NOT RUN** | Chưa chạy chuỗi cảnh báo chạm ngưỡng nhiều lần và chuyển tháng để xác nhận chống lặp. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-009 | Recovery · API 400/401/403/404/429/500 | **PARTIAL** | Hồi quy 400/401/403/404, rate limit 429 và lỗi mutation/support đạt trong các test đã chạy. Chưa bao phủ từng mã lỗi trên mọi màn hình. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-010 | Recovery · API chậm và response về ngược thứ tự | **PARTIAL** | Test admin phản hồi lưu trễ không đóng nhầm ticket đạt. Chưa fault injection filter request về ngược ở 1/5/15 giây. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-012 | Performance · Tải trang và render dashboard | **BLOCKED** | Chưa có SLO được duyệt và môi trường staging/thiết bị/mạng cố định để nghiệm thu p50/p95 cùng tải 10/50 người dùng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-013 | Performance · Lọc và phân trang khối lượng lớn | **BLOCKED** | Chưa có SLO được duyệt và môi trường staging/thiết bị/mạng cố định để nghiệm thu p50/p95 cùng tải 10/50 người dùng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-015 | Recovery · Database/AI/email gián đoạn | **PARTIAL** | Regression chatbot mock cả provider offline và giữ facts từ DB đạt. Chưa đủ gián đoạn DB/email/AI rồi phục hồi theo toàn bộ hàng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-016 | Deployment · Restart và cold start | **NOT RUN** | Docker đã khởi động lại, nhưng chưa thực hiện bài restart backend có OTP/phiên/avatar tạo trước restart. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-004 | Context · Hội thoại và lịch sử dài | **PARTIAL** | Các regression đổi tháng/ví, theo ngữ cảnh qua nhiều lượt và phạm vi dữ liệu backend đạt. Provider mock, chưa chạy UI hội thoại dài đầy đủ. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-006 | Boundary/Recovery · Gửi chat và lỗi provider | **PARTIAL** | Frontend giữ draft khi lỗi, thu gọn/mở và regression provider offline đạt. Chưa đủ các mốc 0/1/2000/2001 và timeout/retry. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-001 | Positive · Tổng quan admin và thống kê | **NOT RUN** | Chưa có bài P1 chuyên biệt đối chiếu thống kê admin/audit và CRUD danh mục mặc định theo toàn bộ hàng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-003 | Positive · Danh mục mặc định và nhật ký | **NOT RUN** | Chưa có bài P1 chuyên biệt đối chiếu thống kê admin/audit và CRUD danh mục mặc định theo toàn bộ hàng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-004 | Positive/Negative · Gửi yêu cầu hỗ trợ công khai | **PARTIAL** | Hồi quy backend ticket CRUD và frontend form hỗ trợ đạt. Chưa đủ độ dài/rỗng/Unicode và email delivery lỗi. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-006 | Recovery · Lưu popup hỗ trợ thất bại | **PASS** | Frontend lưu hỗ trợ thất bại giữ popup, status/notes và không báo thành công giả. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-007 | Concurrency · Kết quả lưu đến trễ | **PASS** | Frontend response lưu A tới trễ không đóng nhầm ticket B và giữ nháp B. |
| Responsive, Trình duyệt & Thiết bị | RESP-002 | Cross-browser · Firefox desktop | **BLOCKED** | Chưa có môi trường Firefox hai phiên bản / Safari macOS để thực hiện bài cross-browser này. |
| Responsive, Trình duyệt & Thiết bị | RESP-003 | Cross-browser · Safari macOS | **BLOCKED** | Chưa có môi trường Firefox hai phiên bản / Safari macOS để thực hiện bài cross-browser này. |
| Responsive, Trình duyệt & Thiết bị | RESP-006 | Boundary · Breakpoint và tràn ngang | **NOT RUN** | Chưa chạy lại bộ viewport và ±1px quanh mọi breakpoint trên các trang trong đợt P1. |
| Responsive, Trình duyệt & Thiết bị | RESP-007 | Mobile · Bàn phím và input tiền/ngày | **BLOCKED** | Cần điện thoại và công cụ trợ năng thật để xác nhận bàn phím, safe-area, zoom/text scaling và VoiceOver/TalkBack. |
| Responsive, Trình duyệt & Thiết bị | RESP-008 | Mobile · Thanh điều hướng dưới và chat nổi | **BLOCKED** | Cần điện thoại và công cụ trợ năng thật để xác nhận bàn phím, safe-area, zoom/text scaling và VoiceOver/TalkBack. |
| Responsive, Trình duyệt & Thiết bị | RESP-009 | Accessibility · Zoom, cỡ chữ và hướng màn hình | **BLOCKED** | Cần điện thoại và công cụ trợ năng thật để xác nhận bàn phím, safe-area, zoom/text scaling và VoiceOver/TalkBack. |
| Responsive, Trình duyệt & Thiết bị | RESP-010 | Accessibility · Screen reader và cảm ứng | **BLOCKED** | Cần điện thoại và công cụ trợ năng thật để xác nhận bàn phím, safe-area, zoom/text scaling và VoiceOver/TalkBack. |
| Responsive, Trình duyệt & Thiết bị | RESP-011 | Cross-browser · Font local và tiếng Việt tổ hợp | **PARTIAL** | Formatter tiếng Việt và UI regression đạt, font hiện có là local. Chưa chặn Google Fonts trên browser và đối chiếu NFC/NFD trực quan. |
| Responsive, Trình duyệt & Thiết bị | RESP-012 | Network · Truy cập điện thoại qua LAN/QR | **BLOCKED** | Môi trường hiện tại chưa có bài quét QR bằng điện thoại cùng Wi-Fi. Không tự mở bind LAN/firewall cho lượt QA này. |

## Phần cần tiếp tục

- **8 hàng chưa chạy** gồm AUTH-009, AUTH-021, DASH-010, SYS-007, SYS-016, ADM-001, ADM-003, RESP-006. Cần đợt fault injection, upload boundary, admin/audit và browser viewport riêng.
- **10 hàng bị chặn** gồm ngày tương lai chưa có quyết định nghiệp vụ, performance chưa có SLO/staging, Firefox/Safari, thiết bị thật và LAN/QR.
- **42 hàng partial** cần bổ sung đúng các biến thể trong cột cuối, nhất là email thực, avatar, Unicode HTML, UI filter/sort, timeout và accessibility.
- Frontend lint có 4 cảnh báo Fast Refresh/React Compiler đã có, cùng 1 cảnh báo set-state-in-effect tại đoạn đồng bộ URL khi page vượt giới hạn. Backend lint trong phạm vi thay đổi không có lỗi/cảnh báo. Build vẫn có cảnh báo chunk lớn, chưa làm performance benchmark.
- Chưa commit/push và chưa khởi động website chính để xem UI trong lượt này.

## Chạy lại

Dùng DATABASE_URL của **DB QA riêng** đã migrate và có fixture demo tương ứng cho suite cũ. Không dùng DB thật.

```powershell
$env:NODE_ENV = 'test'
$env:TZ = 'Asia/Ho_Chi_Minh'
# DATABASE_URL trỏ vào DB pocketly_p0_qa riêng.
$env:SMTP_HOST = '127.0.0.1'
$env:SMTP_PORT = '9'
npm --prefix server test
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
```

Kiểm tra backend mới không gửi email hoặc gọi AI thật. Các fixture P1 được xóa sau từng test. Container QA được dừng sau đợt chạy, giữ lại để chạy tiếp. Không tự mở firewall/bind LAN trong đợt này.
