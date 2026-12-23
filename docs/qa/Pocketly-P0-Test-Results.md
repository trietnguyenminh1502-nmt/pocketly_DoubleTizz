# Pocketly — Kết quả kiểm thử P0

Ngày chạy 23/12/2026, múi giờ Asia/Ho_Chi_Minh (UTC+7). Người thực hiện Codex trong workspace của dự án. Kết quả áp dụng cho **working tree chưa commit**, dựa trên HEAD `b47bf68c`, gồm các bản sửa được mô tả bên dưới.

## Kết quả chính

| Phạm vi | Kết quả cuối |
| --- | --- |
| Backend Jest, PostgreSQL thật | **104/104 test đạt**, 7 suite |
| Frontend Vitest | **96/96 test đạt**, 17 file |
| Chrome E2E với API và DB thật | **12/12 checkpoint đạt** |
| Kiểm tra phân quyền bổ sung | **19/19 đạt**, gồm 18 request API và một kiểm tra URL admin |
| Frontend production build | Đạt |
| Frontend lint | 0 lỗi, 4 cảnh báo |
| ESLint trên các file backend/shared thay đổi trong đợt QA | 0 lỗi, 1 cảnh báo |
| Typecheck | Không có script typecheck trong dự án JavaScript hiện tại |
| Đối chiếu 84 hàng P0 | **49 PASS, 29 PARTIAL, 6 BLOCKED** |

**200 test tự động đạt không đồng nghĩa 84 ca P0 đã được nghiệm thu đầy đủ.** Một test có thể hỗ trợ nhiều hàng ma trận, và một hàng có nhiều biến thể. Những hàng chưa đủ biến thể, thiết bị hoặc môi trường được giữ PARTIAL/BLOCKED. Không có assertion thất bại trong các lượt cuối đã ghi nhận. Chưa đủ cơ sở kết luận toàn bộ website sẵn sàng phát hành.

### Môi trường và mức độ bằng chứng

- Node.js 24.22.3, PostgreSQL 16 trong container QA riêng `pocketly-p0-qa-20261223`, database `pocketly_p0_qa`, cổng loopback 15432.
- Backend QA `localhost:5501`, frontend QA `localhost:5517`. Dữ liệu fixture được tạo riêng cho từng nhóm test. Các thay đổi tài chính, khóa/xóa tài khoản và thử lỗi đồng thời đều được thực hiện trong DB QA.
- Chrome 159.0.8154.113, headless, locale vi-VN, timezone Asia/Ho_Chi_Minh. Desktop 1440×1000 và viewport 390×844. Viewport mobile chưa thay thế cho iPhone/Android thật.
- Mailer được mock trong bài OTP/reset. AI provider được mock trong regression chatbot, còn truy vấn dữ liệu tài chính dùng DB thật. Chưa xác nhận email thực hoặc chất lượng/khả dụng của dịch vụ AI ngoài.
- **S** là test backend/service/API với DB QA, **F** là test frontend/formatter, **E** là Chrome E2E, **G** là smoke phân quyền bổ sung. **Review** là nhận xét từ mã nguồn, không tính là test đã chạy.
- **PASS** ghi nhận kết quả đã đủ trong phạm vi và cấu hình nêu ở hàng. **PARTIAL** có kiểm tra đạt nhưng còn biến thể hoặc môi trường chưa xác nhận. **BLOCKED** cần quyết định nghiệp vụ hoặc điều kiện bên ngoài.
- [Bằng chứng tự động đã lược bỏ dữ liệu nhạy cảm](artifacts/P0-Automated-Results.json) chứa tên test, trạng thái và các checkpoint cuối. Không đưa token, mật khẩu, cookie hoặc fixture đăng nhập vào tài liệu này.

## Các lỗi đã sửa và chạy lại

| Nhóm lỗi | Trước khi sửa | Thay đổi và kết quả xác nhận |
| --- | --- | --- |
| Ghi tài chính đồng thời | Sửa cùng giao dịch có thể làm số dư lệch. Bulk delete chồng lấn có thể hoàn tiền lặp. Hai lệnh chuyển/góp tiền có thể cùng vượt qua bước kiểm tra số dư. | Dùng transaction Serializable, retry toàn bộ thao tác khi P2034, trả 409 có kiểm soát nếu tiếp tục xung đột. Test sửa/xóa/bulk/chuyển/góp cạnh tranh và xóa mục tiêu hoàn tiền chỉ một lần đạt. |
| Giới hạn tiền | Amount vượt Decimal hoặc tổng ví tràn miền có thể trả lỗi 500. | Validator giới hạn amount. Chuẩn hóa lỗi overflow thành 400, rollback toàn bộ. Test sát trần và tràn số dư đạt. |
| Danh mục giao dịch | API có thể nhận danh mục sai loại. Sửa giao dịch có thể dùng danh mục riêng của tài khoản khác. | Kiểm tra quyền sở hữu/khả dụng và INCOME/EXPENSE ngay trong transaction, trước khi đổi số dư. Test từ chối và rollback đạt. |
| Danh mục ngân sách | Tạo ngân sách có thể tham chiếu danh mục riêng của B hoặc danh mục thu nhập. | Chặn category ngoài quyền và category INCOME. API trả 404/400 tương ứng, test đạt. |
| Export bị cắt dữ liệu | Export dùng lại danh sách phân trang và bị giới hạn ngầm ở 10000 dòng. | Tách tùy chọn phân trang cho export. CSV/Excel xuất đủ 10001 bản ghi trong test. |
| Ngày form giao dịch | Chuyển sang ISO UTC để điền input có thể làm lùi ngày lịch tại UTC+7. | Dùng formatter ngày input theo lịch địa phương. Test 00:15 UTC+7 và luồng mở sửa/lưu đạt. |
| Lưu khi offline | Mutation có thể bị giữ pending để phát lại khi nối mạng, trong khi người dùng chưa biết kết quả. Toast lỗi có thể nằm sau native dialog. | Mutation chạy ngay với networkMode always và retry false. Form có lỗi inline role alert, giữ draft. E2E ngắt mạng trước POST và làm mất response sau commit đạt, không có POST tự phát lại. |
| Đổi tài khoản giữa tab | Tab cũ có thể tiếp tục hiển thị dữ liệu tài khoản trước khi tài khoản mới đăng nhập ở tab khác. | Theo dõi storage event, xóa token trong bộ nhớ/cache và user của tab cũ, không xóa phiên mới dùng chung. Unit và Chrome nhiều tab đạt. |
| Focus OTP | Regression form xác minh có thể không focus ổn định khi chuyển bước. | Chuyển bước focus cần thiết sang useLayoutEffect. Bộ test frontend cuối đạt. |
| CORS | Origin không được phép được xử lý thành lỗi 500 chung. | Giữ chặn request và trả 403 rõ ràng. Test origin ngoài không sửa dữ liệu đạt. |
| Popup hỗ trợ admin | Lỗi đã được báo ở lượt trước. | Xác nhận lại bằng 3 frontend regression và Chrome lưu ticket thật. Popup đóng, notes/trạng thái cập nhật trong danh sách. |

Các bản sửa tập trung ở [financialTransaction.js](../../server/src/utils/financialTransaction.js), các service [transaction](../../server/src/services/transaction.service.js), [wallet](../../server/src/services/wallet.service.js), [savingGoal](../../server/src/services/savingGoal.service.js), [budget](../../server/src/services/budget.service.js), [validator giao dịch](../../server/src/validators/transaction.validator.js), [errorHandler](../../server/src/middlewares/errorHandler.js), [app backend](../../server/src/app.js), [formatter dùng chung](../../shared/formatters.js), [TransactionFormModal](../../client/src/components/finance/TransactionFormModal.jsx), [App frontend](../../client/src/App.jsx), [AuthContext](../../client/src/context/AuthContext.jsx), [axios session](../../client/src/api/axios.js) và [RegisterPage](../../client/src/pages/auth/RegisterPage.jsx).

Regression mới nằm ở [server/tests/p0.test.js](../../server/tests/p0.test.js), [TransactionForm.test.jsx](../../client/src/test/TransactionForm.test.jsx) và [session.test.jsx](../../client/src/test/session.test.jsx). Bộ test popup [AdminSupportPage.test.jsx](../../client/src/test/AdminSupportPage.test.jsx) từ lượt sửa trước cũng được chạy lại. Không commit/push trong lượt kiểm thử này.

## Tổng hợp theo module

| Module | PASS | PARTIAL | BLOCKED |
| --- | --- | --- | --- |
| Xác thực & Tài khoản | 6 | 10 | 0 |
| Dashboard, Tổng quan & Báo cáo | 2 | 4 | 0 |
| Quản lý Giao dịch — trọng tâm | 22 | 4 | 3 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | 14 | 3 | 0 |
| Hệ thống, Chatbot, Admin & Hiệu suất | 5 | 7 | 0 |
| Responsive, Trình duyệt & Thiết bị | 0 | 1 | 3 |
| **Tổng** | **49** | **29** | **6** |

## Kết quả từng ca P0

Giữ nguyên ID và mục tiêu của [ma trận gốc](Pocketly-Test-Case-Matrix.md). Cột cuối chỉ ra phần chưa đủ cơ sở ghi PASS.

| Module | Test Case ID | Mục tiêu | Kết quả | Bằng chứng | Kết quả thực tế | Phần còn thiếu / giới hạn |
| --- | --- | --- | --- | --- | --- | --- |
| Xác thực & Tài khoản | AUTH-001 | Positive · Đăng ký và xác minh email | **PARTIAL** | S+F | Đăng ký, chặn đăng nhập trước xác minh, OTP và refresh đạt với mailer mock. | Chưa kiểm tra email đến hộp thư thật và toàn bộ dữ liệu khởi tạo qua trình duyệt. |
| Xác thực & Tài khoản | AUTH-004 | Boundary · Mật khẩu và xác nhận mật khẩu | **PARTIAL** | S+F | API đạt các mốc 5/6/50/51 ký tự. UI đã kiểm tra xác nhận mật khẩu. | Chưa tách đủ biến thể mật khẩu toàn khoảng trắng ở UI và API. |
| Xác thực & Tài khoản | AUTH-006 | Boundary · Định dạng OTP | **PARTIAL** | S+F | API chặn 5/7 chữ số và chữ, chấp nhận OTP hợp lệ. UI retry đạt. | Chưa xác nhận riêng mã có số 0 đầu, dán mã và mọi biến thể khoảng trắng. |
| Xác thực & Tài khoản | AUTH-007 | Boundary · Hạn OTP và giới hạn lần sai | **PASS** | S | OTP hợp lệ ở 599999 ms, hết hạn tại 600000/600001 ms. Năm lần sai vô hiệu mã. | — |
| Xác thực & Tài khoản | AUTH-008 | Negative · Gửi lại và dùng lại OTP | **PARTIAL** | S+F | Resend sau khóa mã hoạt động. Chặn dùng lại và dùng mã sang email khác. | Chưa thử resend khi mã cũ còn hợp lệ rồi dùng ngay mã cũ. |
| Xác thực & Tài khoản | AUTH-010 | Positive/Negative · Đăng nhập | **PASS** | S+F+E | Đăng nhập đúng/sai và tài khoản chưa xác minh được xử lý. Chrome đăng nhập và tải lại đạt. | — |
| Xác thực & Tài khoản | AUTH-011 | Permission · Tài khoản bị khóa | **PARTIAL** | S | Tài khoản LOCKED bị chặn cả đăng nhập và access token đã cấp. | Chưa chạy toàn bộ chuỗi khóa rồi mở khóa qua UI admin. |
| Xác thực & Tài khoản | AUTH-014 | Session · Tải lại và hết access token | **PASS** | S+F+E | Cookie refresh xoay vòng, chặn refresh cũ, gom refresh khi nhiều request 401, tải lại Chrome khôi phục phiên. | — |
| Xác thực & Tài khoản | AUTH-015 | Session · Refresh hết hạn hoặc bị thu hồi | **PARTIAL** | S+F | Refresh bị thu hồi sau logout/đổi mật khẩu bị từ chối. Adapter xử lý 401 có regression test. | Chưa làm refresh hết hạn đúng lúc đang lưu từng loại form trong Chrome. |
| Xác thực & Tài khoản | AUTH-016 | Session · Đăng xuất và đổi tài khoản | **PASS** | S+F+E | Đổi tài khoản xóa cache và token trong bộ nhớ tab cũ. Chrome xác nhận tab cũ về đăng nhập. | — |
| Xác thực & Tài khoản | AUTH-018 | Boundary · Đặt lại mật khẩu | **PARTIAL** | S+F | Reset token hợp lệ dùng một lần, token hết hạn bị chặn, thu hồi refresh. UI xác nhận password đạt. | Chưa đủ các mốc sát trước/đúng/sau một giờ cùng 5/6/50/51 ký tự trên reset endpoint. |
| Xác thực & Tài khoản | AUTH-019 | Positive/Negative · Đổi mật khẩu trong hồ sơ | **PASS** | S | Mật khẩu hiện tại sai bị chặn, đổi đúng thành công, mật khẩu mới đăng nhập được và refresh cũ bị thu hồi. | — |
| Xác thực & Tài khoản | AUTH-022 | Security · Quyền sở hữu hồ sơ | **PARTIAL** | S | Truyền userId của B hoặc role ADMIN vào cập nhật hồ sơ không đổi B và không nâng quyền A. | Chưa chạy nhánh upload/avatar bằng ID của B. |
| Xác thực & Tài khoản | AUTH-023 | Permission · Tách USER và ADMIN | **PASS** | S+G | Khách trả 401, USER trả 403 trên GET/POST/PATCH/DELETE quản trị. URL /admin chuyển USER sang /403. | — |
| Xác thực & Tài khoản | AUTH-024 | Security · Cookie và lưu trữ phiên | **PARTIAL** | S+F | Kiểm tra Set-Cookie khi NODE_ENV=production có HttpOnly/Secure. Token cũ trong localStorage được dọn. | Chưa xác nhận cookie qua HTTPS thực và kiểm tra log toàn hệ thống. |
| Xác thực & Tài khoản | AUTH-025 | Destructive · Xóa tài khoản | **PARTIAL** | S | Xóa tài khoản QA thu hồi quyền dùng token cũ, tài khoản B còn nguyên. | Chưa chạy hủy xác nhận trong UI và fixture đủ toàn bộ quan hệ ví/giao dịch/chat. |
| Dashboard, Tổng quan & Báo cáo | DASH-001 | Positive · Tổng số dư và dòng tiền | **PASS** | S+F | F0 đối chiếu tổng ví 1700000, thu 500000, chi 300000. Số dư đầu ví không bị tính thành thu. | — |
| Dashboard, Tổng quan & Báo cáo | DASH-003 | Positive · Đồng bộ sau CRUD giao dịch | **PASS** | S+F+E | CRUD đồng bộ số dư, báo cáo/ngân sách. UI thay đổi rồi đọc lại API đối chiếu số tiền. | — |
| Dashboard, Tổng quan & Báo cáo | DASH-005 | Positive · Biểu đồ thu chi theo tháng | **PARTIAL** | S+F | API báo cáo nhiều tháng/năm và định dạng tooltip đạt. | Chưa đối chiếu trực quan từng cột/tooltip của mọi tháng trống, chỉ thu và chỉ chi. |
| Dashboard, Tổng quan & Báo cáo | DASH-007 | Boundary · Chốt kỳ và múi giờ | **PARTIAL** | S | Các mốc đầu/cuối tháng được kiểm tra ở TZ=Asia/Ho_Chi_Minh. | Chưa chạy đối chiếu server TZ=UTC. Mã hiện có dùng múi giờ process nên cần cấu hình TZ rõ trước deploy. |
| Dashboard, Tổng quan & Báo cáo | DASH-011 | Positive · Bộ lọc Báo cáo | **PARTIAL** | S+F | Báo cáo đọc đúng tháng/năm yêu cầu. UI phân biệt snapshot tháng hiện tại với kỳ đã chọn. | Chưa đủ bộ chọn quý 1/4 và 1–12 qua trình duyệt. |
| Dashboard, Tổng quan & Báo cáo | DASH-014 | Cross-device · Đồng bộ giữa thiết bị | **PARTIAL** | E | Tab thứ hai tải lại đọc được dữ liệu đã lưu. Đổi tài khoản làm sạch tab cũ. | Chưa kiểm tra đồng thời bằng điện thoại thật và desktop qua mạng. |
| Quản lý Giao dịch — trọng tâm | TX-001 | Positive · Tạo khoản thu | **PASS** | S+F | API tạo khoản thu và đối chiếu ví/báo cáo. Form hỗ trợ chuyển Thu/Chi, cơ chế đóng sau lưu dùng chung. | — |
| Quản lý Giao dịch — trọng tâm | TX-002 | Positive · Tạo khoản chi | **PASS** | S+E | Tạo chi từ UI, lưu amount dương/type EXPENSE và chỉ giảm ví một lần. | — |
| Quản lý Giao dịch — trọng tâm | TX-004 | Validation · Trường bắt buộc | **PARTIAL** | S+F | Ví/danh mục/số tiền/type thiếu hoặc không hợp lệ bị chặn khi tạo/sửa. | Ngày là bắt buộc ở UI nhưng API hiện cho phép bỏ để dùng thời điểm hiện tại. Cần chốt hợp đồng bắt buộc ngày. |
| Quản lý Giao dịch — trọng tâm | TX-005 | Negative · Số tiền bằng 0 và âm | **PASS** | S+F | Các mức 0, -1, -122000 bị chặn. Sửa amount 0 bị từ chối và không đổi số dư. | — |
| Quản lý Giao dịch — trọng tâm | TX-006 | Boundary · Đơn vị nhỏ và số thập phân | **BLOCKED** | Review | DB có Decimal(15,2), formatter VND hiển thị 0 chữ số lẻ. | Chưa chốt VND nguyên đồng hay cho số lẻ và quy tắc làm tròn. Không tự thay dữ liệu/precision. |
| Quản lý Giao dịch — trọng tâm | TX-007 | Boundary · Giới hạn Decimal(15,2) | **PASS** | S | Chấp nhận số sát trần khi số dư cho phép. Vượt Decimal(15,2) trả 400 và không ghi dở. | — |
| Quản lý Giao dịch — trọng tâm | TX-008 | Boundary · Số dư vượt miền sau cộng dồn | **PASS** | S | Khoản thu hợp lệ nhưng làm ví vượt miền bị trả lỗi có kiểm soát, transaction và balance rollback. | — |
| Quản lý Giao dịch — trọng tâm | TX-010 | Boundary · Định dạng nhập tiền | **BLOCKED** | Review | Trường nhập tiền là input number, có ví dụ dùng dấu chấm phân nhóm. | Chưa chốt parser dấu chấm/phẩy và số khoa học. Cần đặc tả để tránh diễn giải 122.000 thành 122. |
| Quản lý Giao dịch — trọng tâm | TX-015 | Boundary · Ngày khi mở form sửa | **PASS** | S+F+E | Đã sửa format ngày input theo lịch địa phương. Regression 00:15 UTC+7 và UI mở sửa/lưu đạt. | — |
| Quản lý Giao dịch — trọng tâm | TX-016 | Validation · Danh mục phù hợp loại | **PASS** | S+F | Chặn danh mục sai loại ở tạo và sửa. Form chuyển loại dùng danh mục phù hợp. | — |
| Quản lý Giao dịch — trọng tâm | TX-017 | Permission · Ví và danh mục của người khác | **PASS** | S | Chặn ví/danh mục riêng của B khi tạo/sửa. Không thay số dư hoặc dữ liệu B. | — |
| Quản lý Giao dịch — trọng tâm | TX-019 | Positive · Chi vượt số dư | **BLOCKED** | Review | Luồng chi thường hiện cho phép số dư âm, khác với chuyển ví/tích lũy có kiểm tra đủ tiền. | Chưa có quyết định nghiệp vụ cho phép hay chặn chi vượt số dư. |
| Quản lý Giao dịch — trọng tâm | TX-020 | Positive · Sửa số tiền | **PASS** | S+E | Sửa chi 100000 thành 150000 cho ví từ 1000000 còn 850000. Chrome và API khớp. | — |
| Quản lý Giao dịch — trọng tâm | TX-021 | Positive · Đổi loại Thu/Chi | **PASS** | S | Đổi Thu/Chi hoàn ảnh hưởng cũ rồi áp dụng loại mới, không cộng/trừ hai lần. | — |
| Quản lý Giao dịch — trọng tâm | TX-022 | Positive · Đổi ví giao dịch | **PASS** | S | Đổi ví hoàn nguồn cũ và áp dụng ví mới, giữ đúng tổng chi. | — |
| Quản lý Giao dịch — trọng tâm | TX-023 | Positive · Chỉ sửa ghi chú/ngày/danh mục | **PASS** | S | Sửa metadata không đổi số dư. Đổi ngày/danh mục chuyển đúng ngân sách kỳ/phạm vi. | — |
| Quản lý Giao dịch — trọng tâm | TX-024 | Recovery · Sửa lỗi giữa chừng | **PASS** | S | Sửa sang ví không tồn tại hoặc danh mục ngoài quyền bị rollback, dữ liệu cũ còn nguyên. | — |
| Quản lý Giao dịch — trọng tâm | TX-025 | Legacy · Giao dịch của ví đã xóa | **PASS** | S+F | Lịch sử ví đã xóa còn đọc/sửa ghi chú, không gán ngầm ví khác và không sửa số dư ví khác. | — |
| Quản lý Giao dịch — trọng tâm | TX-026 | Positive · Xóa khoản chi và khoản thu | **PASS** | S+E | Xóa thu/chi đảo số dư đúng một lần. Xóa khoản chi qua Chrome đối chiếu balance đạt. | — |
| Quản lý Giao dịch — trọng tâm | TX-028 | Positive · Xóa hàng loạt | **PASS** | S | Bulk nhiều ví và bulk chồng lấn chỉ đảo ảnh hưởng từng bản ghi được xóa một lần. | — |
| Quản lý Giao dịch — trọng tâm | TX-029 | Permission/Boundary · Bulk delete hỗn hợp | **PASS** | S | ID riêng B, ID lặp và ID thiếu không gây xóa/hoàn sai. Mảng rỗng bị chặn, deletedCount đúng. | — |
| Quản lý Giao dịch — trọng tâm | TX-031 | Concurrency · Nhấn lưu hai lần | **PASS** | E | Làm chậm POST và dblclick nút lưu. Chỉ phát một request tạo giao dịch và một lần trừ ví. | — |
| Quản lý Giao dịch — trọng tâm | TX-032 | Concurrency · Hai thao tác cùng ví | **PASS** | S | Sửa cùng giao dịch và bulk delete chồng lấn giữ số dư khớp dữ liệu đã commit sau retry Serializable. | — |
| Quản lý Giao dịch — trọng tâm | TX-033 | Concurrency · Xóa cùng giao dịch hai lần | **PASS** | S | Hai lần xóa đồng thời cùng ID chỉ hoàn tiền một lần. | — |
| Quản lý Giao dịch — trọng tâm | TX-034 | Recovery · Timeout sau khi backend đã lưu | **PARTIAL** | E | Đã commit rồi cắt response không tự phát lại POST khi offline/online. Reload thấy đúng một bản ghi. | Chưa kiểm tra đủ lời hướng dẫn người dùng ở mọi lỗi timeout và thao tác retry thủ công sau đó. |
| Quản lý Giao dịch — trọng tâm | TX-036 | Filters · Kết hợp loại, ví, danh mục | **PASS** | S+F+E | API giao các bộ lọc, UI bỏ chip/reset trang và Chrome kết hợp bộ lọc rồi export đúng. | — |
| Quản lý Giao dịch — trọng tâm | TX-037 | Boundary · Lọc ngày bao gồm hai đầu | **PASS** | S | Bao gồm 01/12 00:00 và 31/12 23:59:59.999 UTC+7, loại 01/01 kế tiếp ở cấu hình TZ đã chạy. | — |
| Quản lý Giao dịch — trọng tâm | TX-043 | Export · CSV/Excel và bộ lọc | **PARTIAL** | S+E | CSV/Excel xuất đủ 21 bản ghi dù page/limit nhỏ, đủ 10001 bản ghi. CSV tải thực qua Chrome. | Tên test có nhắc empty nhưng assertion hiện chưa kiểm tra file kỳ rỗng. Chưa đủ mọi tổ hợp sort/cột/tổng. |
| Quản lý Giao dịch — trọng tâm | TX-045 | Permission · Đọc/sửa/xóa/xuất dữ liệu B | **PARTIAL** | S | Chặn đọc/sửa/xóa giao dịch B. CSV lọc theo ví B không chứa bản ghi B. | Chưa lặp riêng bài quyền này với Excel và tất cả tổ hợp filter. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-001 | Positive · Thêm ví và số dư ban đầu | **PASS** | S+F | Tạo ví thuộc đúng người dùng, số dư đầu không thành khoản thu. Tổng ví và nhóm ví không đếm đôi. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-004 | Destructive · Xóa ví có lịch sử | **PASS** | S+F | Xóa ví giữ lịch sử walletId null. Sửa lịch sử không chuyển tiền sang ví khác. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-005 | Boundary/Concurrency · Giữ ví cuối cùng | **PASS** | S | Hai yêu cầu xóa các ví cuối cùng không làm tài khoản mất toàn bộ ví. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-006 | Positive · Chuyển tiền nội bộ | **PASS** | S+E | Chuyển tiền qua UI/API bảo toàn tổng ví, không làm tăng thu/chi báo cáo. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-007 | Boundary · Số tiền chuyển và cùng ví | **PARTIAL** | S | Đã chạy cùng ví, 0, âm, bằng số dư, vượt số dư và số tiền hợp lệ thông thường. | Chưa chạy riêng điểm 999999 trong bảng boundary gốc. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-008 | Concurrency · Hai lệnh chuyển cùng nguồn | **PASS** | S | Hai lệnh 700000 từ ví 1000000 chỉ một lệnh thành công. Nguồn còn 300000. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-009 | Permission · Ví nguồn/đích của B | **PASS** | S | Chặn nguồn/đích B và sửa/xóa ví B, không ghi một nửa. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-011 | Positive · Tạo ngân sách tổng/danh mục | **PASS** | S | Ngân sách tổng/danh mục tính đúng chi theo kỳ. Đã chặn category B và category INCOME. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-014 | Boundary · Chạm và vượt hạn mức | **PARTIAL** | S+F | Các mức 800000/1000000 là WARNING và 1000001 là EXCEEDED. UI overspending có regression. | Đã tạo 799999 nhưng chưa assertion trạng thái riêng tại mức đó và chưa xác nhận delivery thông báo. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-016 | Positive · Sửa/xóa ngân sách | **PASS** | S+F | Ngân sách và thay đổi giao dịch tính lại spent. Xóa ngân sách giữ giao dịch và số dư. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-017 | Positive · Ngân sách sau sửa/xóa giao dịch | **PARTIAL** | S | Chuyển khoản chi sang danh mục/tháng khác cập nhật spent cả phạm vi cũ/mới, xóa tính lại. | Chưa kiểm tra đầy đủ chính sách chống lặp thông báo ngân sách. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-018 | Aggregation · Tổng ngân sách không đếm đôi | **PASS** | S+F | Hàm tổng ưu tiên ngân sách tổng tháng và không cộng lại ngân sách danh mục con. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-020 | Permission/History · Danh mục hệ thống và đang dùng | **PASS** | S+F | USER không sửa được danh mục hệ thống, xóa danh mục đang dùng bị chặn. UI read-only tương ứng. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-022 | Positive · Tích lũy từ ví | **PASS** | S+E | Góp tiền giảm ví, tăng mục tiêu, không tăng chi thường. Luồng UI được đối chiếu API. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-023 | Boundary/Permission · Góp tiền không hợp lệ | **PASS** | S | Chặn góp tiền không hợp lệ/quá số dư và ví hoặc mục tiêu B, không ghi dở. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-025 | Positive · Xóa mục tiêu và hoàn tiền | **PASS** | S+E | Hoàn đúng current vào ví, sai ví rollback. Không hoàn trả kết quả rõ. Xóa đồng thời không hoàn hai lần. | — |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-026 | Concurrency · Tích lũy cạnh tranh | **PASS** | S | Góp tiền và chuyển tiền cạnh tranh cùng nguồn không tiêu hai lần, bảo toàn tiền sau các lệnh thành công. | — |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-006 | Permission · Thông báo broadcast | **PASS** | S | Receipt thông báo broadcast tách riêng. A đọc/xóa không đổi thông báo của B. | — |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-008 | Offline · Đọc trang và lưu khi mất mạng | **PARTIAL** | E | Offline trước lưu giữ draft và hiển thị lỗi trong dialog, không tự lưu sau reconnect. Mất response sau commit đã kiểm tra. | Chưa kiểm tra offline search và tất cả form khác ngoài giao dịch. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-011 | Consistency · Nhiều tab và đổi tài khoản | **PASS** | F+E | Storage event khi đổi tài khoản xóa màn hình/cache/token tab cũ mà không xóa phiên mới ở tab khác. | — |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-017 | Security · Nội dung và dữ liệu nhạy cảm | **PARTIAL** | S+F | API hồ sơ không lộ hash/token, cookie/token storage được kiểm tra. Nội dung React dùng cơ chế escape hiện có. | Chưa chạy bộ payload hiển thị HTML trên toàn bộ note/tên/chat/support và rà soát log đầy đủ. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-018 | Security · Yêu cầu ghi từ nguồn ngoài | **PARTIAL** | S | Nguồn không được phép bị chặn trước khi ghi, đã đổi phản hồi CORS từ 500 sang 403. | Chưa kiểm tra cookie-auth từ hai origin HTTPS thực trên trình duyệt. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-001 | Positive · Truy vấn số liệu có phạm vi | **PASS** | S | 16 regression chatbot đọc DB thật với provider mock, đối chiếu phạm vi ví/kỳ/tổng, không chỉ trang gần nhất. | Provider AI được mock. Kết quả này xác nhận tầng truy xuất và grounding, không xác nhận dịch vụ AI ngoài. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-002 | Regression · Giao dịch nhiều tiền nhất | **PARTIAL** | S | Câu hỏi giao dịch lớn nhất trả một kết quả đúng trọng tâm, hỗ trợ thu/chi và ngôn ngữ. | Chưa có assertion riêng tình huống hai giao dịch đồng hạng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-003 | Negative · Không có dữ liệu và thiếu phạm vi | **PARTIAL** | S | Kỳ trống, ví không biết, ngày sai không bị mở rộng sang tất cả dữ liệu và không bịa giao dịch. | Chưa tách ca hai ví trùng tên cần hỏi lại. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-005 | Permission · Dữ liệu và hội thoại người khác | **PASS** | S | Chặn đọc/gửi/xóa session B. Kế hoạch do AI trả về có userId/where ngoài phép bị loại. | — |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-002 | Permission · Quản lý user và phân quyền | **PARTIAL** | S | Thay role ở DB có hiệu lực với access token đã cấp. Profile không tự nâng quyền và LOCKED bị chặn. | Chưa chạy toàn chuỗi admin UI tự đổi quyền, mở khóa và audit theo chính sách. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-005 | Regression · Lưu popup hỗ trợ thành công | **PASS** | S+F+E | Ba regression UI đạt. Lưu ticket thật cập nhật trạng thái/notes, popup đóng, danh sách hiển thị notes mới. | — |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-008 | Permission · Support, chat và broadcast API | **PARTIAL** | S+G | 18 kiểm tra guest/USER trên GET/POST/PATCH/DELETE admin/support/broadcast/chat trả đúng 401/403. | Nhánh thành công cho ADMIN đã có ticket/broadcast trong suite, chưa bao phủ mọi thao tác admin chat. |
| Responsive, Trình duyệt & Thiết bị | RESP-001 | Cross-browser · Chrome desktop | **PARTIAL** | E+G | Chrome 159.0.8154.113 headless chạy luồng chính, admin, CSV, nhiều tab và viewport 390x844. Không pageerror trong vòng E. | Chưa kiểm tra Chrome phiên bản trước và toàn bộ đăng ký/chat bằng trình duyệt thật. |
| Responsive, Trình duyệt & Thiết bị | RESP-004 | Mobile · Safari iOS thật | **BLOCKED** | — | Đã có kiểm tra viewport mobile bằng Chrome desktop. | Không có iPhone/Safari iOS thật để kiểm tra bàn phím, safe-area và download. |
| Responsive, Trình duyệt & Thiết bị | RESP-005 | Mobile · Chrome Android thật | **BLOCKED** | — | Đã có kiểm tra viewport mobile bằng Chrome desktop. | Không có Android/Chrome thiết bị thật để kiểm tra cảm ứng, Back và tải file. |
| Responsive, Trình duyệt & Thiết bị | RESP-014 | Deployment · Online qua Wi-Fi/4G và HTTPS | **BLOCKED** | — | Lượt này dùng localhost riêng cho QA. | Chưa có domain HTTPS triển khai và mạng ngoài Wi-Fi/4G để xác nhận online. |

## Việc cần làm trước nghiệm thu toàn bộ P0

1. Chốt **độ chính xác VND và làm tròn**, cách nhập dấu chấm/phẩy/số khoa học, và quy tắc **chi vượt số dư**. Đây là ba ca BLOCKED TX-006, TX-010, TX-019. Chưa tự thay chính sách nghiệp vụ.
2. Chốt hợp đồng ngày bắt buộc tại API hay cho phép mặc định ngày hiện tại. Cấu hình rõ **TZ=Asia/Ho_Chi_Minh** cho môi trường hiện tại. Cần kiểm tra riêng khi deploy server UTC để không lệch kỳ báo cáo/lọc/chat.
3. Bổ sung các biến thể PARTIAL theo cột cuối, nhất là ranh giới reset token, OTP resend khi mã còn hạn, Excel theo quyền, HTML hiển thị, timeout/retry thủ công và các thao tác quản trị còn thiếu.
4. Chạy RESP-004/005 trên iPhone và Android thật, RESP-014 trên domain HTTPS từ mạng ngoài. Chạy email và AI provider thực bằng tài khoản QA khi môi trường sẵn sàng.

### Bằng chứng giao diện

- [Giao dịch ở viewport mobile](artifacts/P0-mobile-transactions.png)
- [Danh sách hỗ trợ sau khi popup lưu thành công](artifacts/P0-admin-support-saved.png)

Các ảnh lấy từ DB QA, không dùng dữ liệu tài chính thật. File CSV kiểm thử chỉ chứa bản ghi QA.

## Cách chạy lại phần tự động

Chỉ trỏ DATABASE_URL vào **DB QA riêng đã migrate**. Một số bộ test cũ dùng tài khoản demo và thao tác dữ liệu, không chạy chúng trên DB đang sử dụng. Suite mới p0.test.js có guard yêu cầu tên DB pocketly_p0_qa. Các suite cũ cần dữ liệu tài khoản/category QA tương ứng, nên không dùng prisma/seed.js trên DB thật để chuẩn bị test.

PowerShell, tại thư mục gốc dự án, với Node 24.22.3 tương thích runtime đã dùng.

```powershell
$env:NODE_ENV = 'test'
$env:TZ = 'Asia/Ho_Chi_Minh'
# Đặt DATABASE_URL vào kết nối PostgreSQL QA riêng, tên DB pocketly_p0_qa.
$env:SMTP_HOST = '127.0.0.1'
$env:SMTP_PORT = '9'
npm --prefix server test -- --json --outputFile=../p0-server-results.json
npm --prefix client test -- --reporter=json --outputFile=../p0-client-results.json
npm --prefix client run lint
npm --prefix client run build
git diff --check
```

Bài OTP/reset mock mailer. Không gọi AI provider thật trong regression chatbot. Kiểm tra Chrome dùng tài khoản fixture QA, cùng các bước của ma trận gốc. JSON bằng chứng lưu nhãn và kết quả kiểm tra cuối để đối chiếu.

Lượt build thực tế xuất ra thư mục artifact riêng vì client/dist đang bị khóa quyền ghi. Build thành công với cảnh báo chunk lớn hơn 500 kB. Bốn cảnh báo frontend liên quan Fast Refresh/React Compiler có sẵn, cảnh báo backend là tham số next trong error middleware Express. Chưa sửa các cảnh báo đó ngoài phạm vi P0 này.

Log dev server trong luồng mục tiêu tiết kiệm còn có cảnh báo React về prop helperText truyền xuống DOM. Cảnh báo không chặn các checkpoint E2E đã chạy. Kết quả pageErrors rỗng trong artifact chỉ xác nhận không có exception pageerror, không đồng nghĩa toàn bộ console không có cảnh báo.

Sau khi lưu bằng chứng, đã dừng hai tiến trình frontend/backend QA và container PostgreSQL QA riêng. Container và dữ liệu QA được giữ để chạy lại. Không dừng phiên frontend có sẵn trên cổng 5187.

Trong các lần chạy lặp có gặp 429 do vượt giới hạn 300 request/15 phút của backend QA, và locator trùng vì nhiều ticket QA có cùng notes. Đã khởi động mới **chỉ tiến trình QA**, giữ nguyên rate limiter của ứng dụng, tạo fixture mới và dùng ghi chú duy nhất để chạy lại. Kết quả cuối trong artifact đều đạt, không tính các lần bị giới hạn này thành lỗi tính toán tài chính.
