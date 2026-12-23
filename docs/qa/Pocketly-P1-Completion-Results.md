# Pocketly — Hoàn thiện kiểm thử P1

Ngày 23/12/2026. Kết quả áp dụng cho working tree chưa commit, trên HEAD nền `b47bf68c`. Báo cáo này tiếp nối [đợt P1 đầu](Pocketly-P1-Test-Results.md) và phản ánh các bản sửa đã được chạy lại.

## Kết quả

**Đã chạy cả 8 ca P1 chưa chạy.** Cả 8 đạt trong môi trường QA. Trong 42 ca PARTIAL của đợt đầu, 41 ca đã bổ sung bằng chứng và đạt; SYS-004 hoàn tất phần keyboard/Chrome nhưng chuyển BLOCKED vì chưa có phiên screen reader thực.

| Trạng thái P1 | Đợt đầu | Sau hoàn thiện |
| --- | --- | --- |
| PASS | 9 | **58** |
| PARTIAL | 42 | **0** |
| NOT RUN | 8 | **0** |
| BLOCKED | 10 | **11** |
| N/A | 5 | **5** |
| Tổng | 74 | 74 |

| Kiểm tra chạy lại | Kết quả cuối |
| --- | --- |
| Backend Jest, gồm P0/P1 | **288/288 test đạt**, 10 suite |
| Frontend Vitest | **162/162 test đạt** |
| Chrome flow bổ sung | **12/12 checkpoint đạt** |
| Quét responsive toàn website | **1134/1134 phép đo đạt**, 27 route ×21 width ×2 mode |
| Restart backend + SMTP nội bộ | **4/4 checkpoint đạt** |
| Theme | **6 palette × sáng/tối**, lưu và xem 12 ảnh đối chiếu |
| Production build | Đạt |
| Frontend lint | 0 lỗi, 5 cảnh báo |
| Backend/shared/QA script lint trong phạm vi thay đổi | 0 lỗi, 6 cảnh báo |
| Typecheck | Dự án JavaScript hiện chưa có script typecheck |

**450 test tự động đạt không được quy đổi thành 450 test case P1.** Nhiều bài là hồi quy P0 hoặc các biến thể của cùng một hàng. PASS chỉ áp dụng cho dữ liệu/môi trường/mức bằng chứng ghi bên dưới. Không dùng Chrome desktop thay cho Safari, điện thoại thật hoặc screen reader.

## Môi trường và bằng chứng

- PostgreSQL 16 trong container riêng `pocketly-p0-qa-20261223`, DB `pocketly_p0_qa`, port loopback 15432. Mọi fixture ghi/xóa, đổi quyền, upload và lỗi DB đều dùng QA.
- Node.js 24.22.3, TZ=Asia/Ho_Chi_Minh. Backend QA bind 127.0.0.1:5502, Vite QA bind 127.0.0.1:5518. Không mở LAN/firewall.
- Chrome headless trên Windows. Các context user/admin/public tách cookie/storage. Bài layout kiểm tra đúng route trước khi đo, chờ layout/biểu đồ ổn định, ghi nhận **0 API failure và 0 pageerror** ở lượt cuối.
- 21 width gồm 320/360/390 và các mốc ±1 px quanh 700/768/850/1024/1280/1440. Có ảnh giao dịch, tổng quan, báo cáo ở viewport mobile 390×844.
- Bài SMTP dùng Nodemailer thật kết nối SMTP giả lập trên 127.0.0.1:2526. Thư được giữ trong bộ nhớ test, không gửi Gmail hoặc người thật. Provider AI trong test backend được mock. Browser QA không được cấp API key AI.
- **S** là backend/service/API + DB QA, **F** là Vitest/jsdom, **B** là Chrome flow, **L** là scan layout, **R** là restart/SMTP, **V** là ảnh theme đã xem.

### Artifact cuối

- [Backend 288 test](artifacts/P1-final-server.json), [frontend 162 test](artifacts/P1-final-client.json).
- [Chrome flow](artifacts/P1-browser-flows-results.json), [1134 layout](artifacts/P1-extra-layouts.json).
- [Restart và SMTP](artifacts/P1-runtime-results.json), [theme](artifacts/P1-theme-results.json).
- [Giao dịch mobile](artifacts/P1-browser/transactions-390.png), [tổng quan mobile](artifacts/P1-browser/dashboard-390.png), [báo cáo mobile](artifacts/P1-browser/reports-390.png).
- [Theme sáng Emerald](artifacts/P1-browser/theme-light-emerald.png), [theme tối Hổ phách](artifacts/P1-browser/theme-dark-amber.png).
- [Trạng thái P1 dạng JSON](artifacts/P1-completion-statuses.json).

Ảnh chỉ chứa dữ liệu QA. Các JSON test đã lược bỏ stack/payload không cần thiết và không lưu token, mật khẩu, cookie hoặc nội dung email OTP/reset.

## Các lỗi đã sửa trong lượt này

| Nhóm lỗi | Kết quả sửa và xác nhận |
| --- | --- |
| Avatar hỏng, MIME/đuôi sai vẫn được nhận | Dùng Sharp để kiểm tra định dạng và giải mã pixel, không chỉ tin MIME. Nhận JPEG/PNG/WebP/GIF đúng định dạng. Ảnh lỗi trả 400, không thay ảnh cũ. |
| Avatar đúng 3 MiB/quá cỡ trả 500 | Điều chỉnh giới hạn streaming và lỗi Multer. Đúng 3 MiB được nhận, quá cỡ trả 413. Thêm giới hạn giải mã 25 megapixel. |
| Lưu avatar lỗi DB có thể mất ảnh cũ | Chỉ dọn ảnh cũ sau khi DB cập nhật thành công. Dọn file mới khi lỗi. Đọc buffer trước giải mã để tránh khóa file trên Windows. |
| Dashboard che lỗi API bằng số 0 hoặc empty state | Từng phần summary, danh mục, xu hướng, ngân sách, mục tiêu, giao dịch có trạng thái lỗi/Retry riêng. Kiểm tra 24 tổ hợp và hồi phục qua Chrome. |
| Cảnh báo ngân sách lặp theo kỳ khác | Gắn kỳ vào tiêu đề cảnh báo, kiểm tra/tạo trong transaction Serializable. Kiểm tra warning/exceeded, kỳ tiếp theo và ba thao tác đồng thời. Không đổi số tiền ngân sách. |
| Xóa danh mục hệ thống đang dùng trả 500 | Trả 409 có kiểm soát, giữ lịch sử. Chặn đổi loại danh mục đã có giao dịch và chỉ thao tác đúng danh mục hệ thống. |
| Dữ liệu support sai kiểu/email/độ dài lọt qua hoặc trả 500 | Schema chặn dữ liệu sai trước ghi. Lưu ticket trả 201. Có emailDelivered và thông điệp phân biệt ticket đã lưu với email chưa gửi được. |
| DB gián đoạn bị báo INVALID_TOKEN | Middleware chuyển lỗi DB về 503 thay vì 401, tránh hiểu nhầm phiên hết hạn. Request kế tiếp phục hồi khi DB hoạt động. JSON hỏng được trả 400 gọn, không phản chiếu raw payload. |
| Deep link mất bộ lọc hoặc đường dẫn admin | Giữ pathname/search/hash sau đăng nhập. AdminRoute cũng lưu đường dẫn đích. Chrome xác nhận user query và /admin/support. |
| Focus popup thoát ra ngoài hoặc không trở lại nút mở | Bổ sung Tab/Shift+Tab boundary và phục hồi focus khi đóng. Chrome kiểm tra Tab, Escape và backdrop. Screen reader thực vẫn chưa được xác nhận. |
| Tạo ví vượt miền số dư trả 500 | Validator finite và giới hạn Decimal ngăn trước khi ghi, trả 400. Giữ chính sách số dư âm hiện có. |
| Ghi chú cũ 500 ký tự bị UI giới hạn 255 chặn sửa | UI/API dùng chung giới hạn 500. Có regression giữ nguyên ghi chú cũ khi chỉ sửa trường khác, không cắt lịch sử. |
| Chat nhận tin nhắn toàn khoảng trắng | Trim trước kiểm tra rỗng, không tạo lịch sử cho tin trắng. Các biên 0/1/2000/2001 đã chạy. |
| Chat mất tháng sau nhiều follow-up | Đọc tối đa 20 câu hỏi user trong đúng session, không lấy lời assistant làm dữ liệu. Chuỗi 12 follow-up giữ tháng, phiên mới reset phạm vi. Nếu thiếu mốc ngữ cảnh sau cửa sổ 20 câu thì hỏi lại. |
| Nhật ký admin lọc sai mã hoặc chỉ lọc trang hiện tại | Đồng bộ các action thực tế, lọc/search ở backend trước count/pagination, thứ tự date/id ổn định. Test lọc và search cả khi sang trang đạt. |
| Nhật ký admin tràn 320px | Select và container có min-width phù hợp. Chạy lại toàn bộ scan, cả sáng/tối đều đạt. Sửa prop icon không hợp lệ ở hai trang admin. |
| Giá trị nhỏ trên trục biểu đồ đều thành 0,0M | Formatter dùng k/M/tỷ theo độ lớn. 7000/28000 hiển thị 7k/28k, không thay dữ liệu hoặc tổng tiền. Có regression và ảnh theme cuối. |
| Request có thể chờ vô hạn | Timeout API/refresh 30 giây, chat 60 giây. Lỗi timeout thao tác ghi nhắc kiểm tra kết quả trước thử lại. Mutation vẫn không tự retry. |

Các lỗi của công cụ QA như locator trùng, chờ query đã có cache, đo trước khi chart ổn định và thứ tự cleanup fixture được sửa riêng. Chúng không được tính là lỗi sản phẩm. Artifact cuối chỉ ghi kết quả chạy lại hợp lệ.

## Quy tắc đã thống nhất

- Theo phản hồi trực tiếp của người dùng, mật khẩu mới khi **đăng ký/đặt lại/đổi mật khẩu** phải có **8–50 ký tự, có chữ và số**. Login vẫn nhận mật khẩu hiện có để không tự khóa tài khoản cũ. UI/API và các test biên đã cập nhật.
- Ghi chú UI/API thống nhất **500 ký tự** theo miền API đã có, để giữ được dữ liệu lịch sử. Giới hạn nằm trong module dùng chung.
- Tiền tệ hồ sơ nhận VND/USD theo các lựa chọn UI hiện có; không tự quy đổi giao dịch.
- Chưa thay quy tắc làm tròn VND hoặc giao dịch tương lai. Các điểm cần quyết định vẫn được giữ BLOCKED.

## Trạng thái từng hàng

| Module | ID | Đợt đầu → hiện tại | Bằng chứng | Kết quả và giới hạn |
| --- | --- | --- | --- | --- |
| Xác thực & Tài khoản | AUTH-002 | PARTIAL → **PASS** | S/F/B | Đăng ký trùng chữ thường/chữ hoa trả 409, email có khoảng trắng API trả 400 đúng field. UI chuẩn hóa email trước gửi và Chrome đăng nhập bằng chữ hoa đạt. |
| Xác thực & Tài khoản | AUTH-003 | PARTIAL → **PASS** | S/F/B | Các mốc 1/2/100/101 và tên trắng đã chạy tại schema, đăng ký API, profile API và form/Chrome. Chấp nhận 2–100 ký tự sau trim. |
| Xác thực & Tài khoản | AUTH-005 | PARTIAL → **PASS** | S/F/B | Schema/API chặn email sai/trường thiếu. UI có lỗi gần trường, kiểm tra xác nhận và consent, không gửi đăng ký khi thiếu điều khoản. |
| Xác thực & Tài khoản | AUTH-009 | NOT RUN → **PASS** | S/R | Đã fault injection OTP gửi lỗi/chậm, mã gửi thất bại không dùng được và resend phục hồi. SMTP giả lập nội bộ chạy qua Nodemailer thật xác nhận lại. |
| Xác thực & Tài khoản | AUTH-012 | PARTIAL → **PASS** | S | Request auth thứ 31 bị chặn 429. Sau khi dịch đồng hồ QA vượt cửa sổ 15 phút, request được xử lý lại. Không chờ 15 phút thực. |
| Xác thực & Tài khoản | AUTH-013 | PARTIAL → **PASS** | B/L | Deep link người dùng giữ cả query sau đăng nhập. Admin trở lại /admin/support, USER không vào được /admin. Đã sửa mất query và thiếu state ở AdminRoute. |
| Xác thực & Tài khoản | AUTH-017 | PARTIAL → **PASS** | S/R | Email tồn tại/không tồn tại có cùng phản hồi công khai. SMTP inbox QA nhận link reset đúng CLIENT_URL và token. Không gửi Gmail hoặc email người thật. |
| Xác thực & Tài khoản | AUTH-020 | PARTIAL → **PASS** | S/B/L | Tên biên qua API, lưu/reload tên có dấu và USD qua Chrome đạt. Chặn currency ngoài VND/USD, đổi nhãn không quy đổi lịch sử. |
| Xác thực & Tài khoản | AUTH-021 | NOT RUN → **PASS** | S/R | JPEG/PNG/WebP/GIF, 3 MiB−1/đúng/+1, ảnh hỏng và MIME/đuôi sai đã chạy. Đúng 3 MiB được nhận, quá cỡ 413, ảnh sai 400, lỗi không mất avatar cũ. URL ảnh còn sau restart. |
| Xác thực & Tài khoản | AUTH-026 | N/A → **N/A** | Review | Chưa triển khai 2FA đăng nhập. OTP email được kiểm thử riêng. |
| Dashboard, Tổng quan & Báo cáo | DASH-002 | PARTIAL → **PASS** | S/F/B | Tài khoản/kỳ trống trả 0, formatter và UI empty state/CTA đạt, không NaN/Infinity trong các fixture đã chạy. |
| Dashboard, Tổng quan & Báo cáo | DASH-004 | PARTIAL → **PASS** | S/F/B/V | Hai danh mục 100000/200000 có tỷ trọng 33.3/66.7. Kiểm tra thêm 7 danh mục và tổng tỷ trọng. Chart/tooltip dùng formatter chung, ảnh 12 theme được xem. |
| Dashboard, Tổng quan & Báo cáo | DASH-006 | PARTIAL → **PASS** | S/F | Các trường hợp 0→0, 0→100000 và 100000→0 cho kết quả hữu hạn. UI ẩn so sánh % khi kỳ gốc bằng 0. |
| Dashboard, Tổng quan & Báo cáo | DASH-008 | PARTIAL → **PASS** | S/B | Chrome đối chiếu 5 giao dịch gần đây với truy vấn DB độc lập theo date/id. Link và ghi chú Unicode/HTML dạng text được kiểm tra; hồi quy lịch sử wallet null đạt. |
| Dashboard, Tổng quan & Báo cáo | DASH-009 | PARTIAL → **PASS** | S/B | Dashboard hiển thị ngân sách 80% và mục tiêu 50% đúng fixture, số tiền/ngày/nhãn hoàn thành được hồi quy cùng trang tài chính. |
| Dashboard, Tổng quan & Báo cáo | DASH-010 | NOT RUN → **PASS** | F/B | 24 tổ hợp 400/500/timeout/response rỗng trên 6 API, giữ phần dữ liệu còn dùng được và Retry. Chrome xác nhận XHR timeout thật với timeout override QA rồi phục hồi summary. |
| Dashboard, Tổng quan & Báo cáo | DASH-012 | PASS → **PASS** | S | Schema/controller/API thật chặn các kỳ sai trước khi truy vấn, hồi quy đạt. |
| Dashboard, Tổng quan & Báo cáo | DASH-013 | PARTIAL → **PASS** | S | 7 danh mục có đồng hạng, top 5 đúng thứ tự số tiền và kỳ. Excel được mở lại bằng ExcelJS, đủ cả 7 danh mục, cộng độc lập được 2900. Không tính là kiểm tra Excel desktop. |
| Quản lý Giao dịch — trọng tâm | TX-003 | PARTIAL → **PASS** | F/B | Đóng/Escape/backdrop không tạo giao dịch. Mở lại reset nháp theo thiết kế. Chrome kiểm tra focus còn trong modal và trở lại nút mở. |
| Quản lý Giao dịch — trọng tâm | TX-009 | PARTIAL → **PASS** | S/F/B | Sai kiểu amount bị chặn, JSON hỏng trả 400 không ghi. Input number trên Chrome không nhận abc. Nội dung tiền hợp lệ được giữ nguyên khi submit trong regression form. |
| Quản lý Giao dịch — trọng tâm | TX-011 | PARTIAL → **PASS** | S/F/B | UI/API hiện cùng giới hạn 500. Đã chạy 254/255/256/499/500/501, API không cắt âm thầm, sửa ghi chú cũ 500 vẫn giữ đủ nội dung. |
| Quản lý Giao dịch — trọng tâm | TX-012 | PARTIAL → **PASS** | S/B | NFC/NFD, emoji, dấu nháy, dấu phẩy, xuống dòng được giữ trong DB/CSV/Excel. Chrome hiển thị <b>... như văn bản, không tạo thẻ b. |
| Quản lý Giao dịch — trọng tâm | TX-013 | BLOCKED → **BLOCKED** | Đặc tả | Cần chốt quy tắc ngày tương lai và tác động tới số dư. Giữ hành vi hiện có. |
| Quản lý Giao dịch — trọng tâm | TX-014 | PASS → **PASS** | S | Năm nhuận hợp lệ được nhận, ngày không tồn tại/chuỗi thừa bị chặn trước ghi. |
| Quản lý Giao dịch — trọng tâm | TX-018 | PARTIAL → **PASS** | S/F | UUID sai ở đọc/sửa/xóa trả 400, ID không tồn tại/ngoài quyền được kiểm soát. Hồi quy form ví đã xóa không gán ngầm ví khác. |
| Quản lý Giao dịch — trọng tâm | TX-027 | PASS → **PASS** | F | Hủy hộp thoại không gọi DELETE và không đổi giao dịch, hồi quy đạt. |
| Quản lý Giao dịch — trọng tâm | TX-030 | PARTIAL → **PASS** | S/F/B | Chrome chọn tất cả rồi đổi trang xóa selection. Bộ lọc đi qua hàm reset selection chung. Backend bulk hỗn hợp và phạm vi ID được hồi quy với DB thật. |
| Quản lý Giao dịch — trọng tâm | TX-035 | PARTIAL → **PASS** | S/B | Tìm QUẦN ÁO và khoảng trắng khớp Quần áo. Có dấu và hoa/thường đã đối chiếu UI/API. Không mặc định tính tìm không dấu là tính năng được hỗ trợ. |
| Quản lý Giao dịch — trọng tâm | TX-038 | PARTIAL → **PASS** | S/F | Ngày/range tiền sai bị schema và API trả 400. UI hiển thị message cụ thể của field thay vì chỉ báo lỗi tải chung. |
| Quản lý Giao dịch — trọng tâm | TX-039 | PASS → **PASS** | S | Lọc 100000–200000 bao gồm đúng hai biên, loại 99999/200001. Meta tính toàn bộ kết quả dù limit=1. |
| Quản lý Giao dịch — trọng tâm | TX-040 | PARTIAL → **PASS** | S/B | Cả asc/desc của date/amount/createdAt có khóa ID phụ, nối các trang không thiếu/trùng. Deep link query được giữ khi đăng nhập. |
| Quản lý Giao dịch — trọng tâm | TX-041 | PASS → **PASS** | S/F | Các mốc 0/1/20/21 đạt. Sau xóa/fetch, trang vượt totalPages được đưa về trang hợp lệ. |
| Quản lý Giao dịch — trọng tâm | TX-042 | PASS → **PASS** | S | Biên page/limit và số lẻ được schema kiểm tra, chỉ nhận số nguyên dương, limit ≤100. |
| Quản lý Giao dịch — trọng tâm | TX-044 | PARTIAL → **PASS** | S/B | CSV escape cột chữ và neutralize tiền tố =,+,-,@. ExcelJS mở lại file, ô có chuỗi giống công thức vẫn là String, không đổi dữ liệu nguồn. Không tuyên bố đã mở trong Excel desktop. |
| Quản lý Giao dịch — trọng tâm | TX-046 | N/A → **N/A** | Review | Chưa có giao dịch lặp lại/scheduler. |
| Quản lý Giao dịch — trọng tâm | TX-047 | N/A → **N/A** | Review | Chưa có quy đổi tỷ giá theo từng giao dịch. |
| Quản lý Giao dịch — trọng tâm | TX-048 | N/A → **N/A** | Review | Chưa có đính kèm hóa đơn giao dịch, không lấy kết quả avatar thay thế. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-002 | PARTIAL → **PASS** | S | Tên ví/danh mục tại 0/1/50/51, tên trắng và số dư 0/sát trần/vượt trần đã chạy. Vượt trần trả 400. Không tự thay chính sách số dư âm. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-003 | PASS → **PASS** | S | Đổi tên/icon ví giữ đúng số dư và tham chiếu lịch sử. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-010 | N/A → **N/A** | Review | Chưa có tích hợp ngân hàng thật. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-012 | PARTIAL → **PASS** | S/F | API chạy amount 0/âm/dương, month 0/1/12/13 và year 2019/2020/2100/2101; UI tài chính và bộ validation được hồi quy. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-013 | PARTIAL → **PASS** | S | API chạy threshold 0/1/80/100/101/1.5, mặc định 80 khi bỏ trống; chỉ số nguyên 1–100 được lưu. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-015 | PARTIAL → **PASS** | S | Ngân sách tổng/danh mục trùng kỳ bị từ chối 409. Danh mục thu nhập và ngoài quyền bị chặn, hồi quy đạt. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-019 | PARTIAL → **PASS** | S/F | Tên danh mục biên qua API và UI CRUD tên/màu/icon/type, tìm tiếng Việt được hồi quy. Tên trắng không lưu. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-021 | PARTIAL → **PASS** | S/F | Title 0/1/100/101 qua API; deadline trống/ngày sai được kiểm tra. Create/update và metrics được hồi quy, không tự chuyển tiền khi chỉ tạo/sửa mục tiêu. |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | WB-024 | PARTIAL → **PASS** | S/F | Góp tới 999999/1000000/1100000 và hạ target còn 500000: progress tối đa 100, còn thiếu không âm, current vẫn 1100000, trạng thái hoàn thành đúng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-001 | PARTIAL → **PASS** | B/L | Chrome collapse/expand, chọn link và các deep link user/admin hoạt động. Quét toàn bộ các route công khai/chính/admin, có kiểm tra đúng URL. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-002 | PARTIAL → **PASS** | F/B/V | 6 palette × sáng/tối, effects và snow preference được hồi quy, reload giữ lựa chọn. Đã xem 12 ảnh dashboard theme và ảnh mobile; không phải chứng nhận WCAG toàn bộ. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-003 | PARTIAL → **PASS** | F/B/L/V | Font local, dấu NFC/NFD, tiền ₫ và tabular-nums trên Chrome đạt. Đã sửa nhãn biểu đồ số nhỏ từ 0,0M sang đơn vị k phù hợp. Không thay số tiền thực. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-004 | PARTIAL → **BLOCKED** | B + thiết bị/công cụ | Keyboard Tab/focus trap/Escape/return-focus trên Chrome đã đạt và đã sửa lỗi. Chưa có phiên screen reader thực để xác nhận đầu ra đọc và thứ tự đọc, nên không chốt toàn bộ hàng. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-005 | PARTIAL → **PASS** | S/B | Chrome đọc/xóa/mark-all làm badge cập nhật, reload giữ trạng thái; thông báo của tài khoản khác còn nguyên. API receipt/ownership cũng hồi quy đạt. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-007 | NOT RUN → **PASS** | S | Mỗi kỳ có một warning và một exceeded notice theo fixture. Sang kỳ mới không bị bỏ sót hoặc lặp. Ba yêu cầu đồng thời chỉ tạo một cảnh báo. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-009 | PARTIAL → **PASS** | S/F/B | Các mã 400/401/403/404/429/500 cùng 503 tạm gián đoạn được kiểm tra theo ngữ cảnh. Form/draft/popup lỗi giữ trạng thái, timeout có hướng dẫn, không tự retry thao tác ghi. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-010 | PARTIAL → **PASS** | B/F | Chrome làm response filter cũ về sau 1/5/15 giây, không ghi đè filter mới. XHR timeout có trạng thái lỗi và Retry hồi phục. API/refresh có timeout 30 giây, chat 60 giây. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-012 | BLOCKED → **BLOCKED** | SLO/môi trường | Chưa có SLO được duyệt và cấu hình thiết bị/mạng cố định để chốt p50/p95. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-013 | BLOCKED → **BLOCKED** | SLO/staging | Chưa có môi trường staging và SLO cho tải 10/50 người dùng. Không dùng kết quả correctness 10001 dòng để tuyên bố đạt load test. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-015 | PARTIAL → **PASS** | S/R | Provider AI mock lỗi vẫn giữ facts DB. Fault DB trả 503 thay vì INVALID_TOKEN rồi phục hồi, SMTP nội bộ lỗi/chậm/resend được kiểm tra. Hồi quy commit/rollback tài chính đạt. |
| Hệ thống, Chatbot, Admin & Hiệu suất | SYS-016 | NOT RUN → **PASS** | R | Restart backend giữ ledger, refresh cookie và ảnh. OTP cũ lưu memory bị chặn, resend mã mới xác minh được. Chỉ xác nhận filesystem local, chưa chứng minh volume online bền vững. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-004 | PARTIAL → **PASS** | S | Đã tái hiện và sửa mất tháng ở chuỗi 12 follow-up. Đọc tối đa 20 câu user trong đúng session, bỏ qua lời assistant. Phiên mới reset phạm vi, hết cửa sổ mà thiếu ngữ cảnh thì hỏi lại. |
| Hệ thống, Chatbot, Admin & Hiệu suất | CHAT-006 | PARTIAL → **PASS** | S/F/B | API chặn 0/2001 và tin trắng, nhận 1/2000 với provider mock. UI giữ draft khi lỗi/thu gọn, pending chặn gửi lặp. Provider offline có fallback từ DB, không gọi AI thật trong test. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-001 | NOT RUN → **PASS** | S/B | Thống kê so với DB độc lập và cập nhật trạng thái ACTIVE/LOCKED đạt. Chrome admin login/dashboard/support route được kiểm tra. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-003 | NOT RUN → **PASS** | S/F/B/L | CRUD danh mục mặc định đồng bộ và có audit đúng actor/target. Chặn xóa/đổi loại danh mục đã dùng. Sửa mã action UI và lọc/search ở backend trước pagination, regression đạt. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-004 | PARTIAL → **PASS** | S/F | Support chặn email/sai kiểu/rỗng/quá dài, lưu Unicode đúng và response 201. Email lỗi vẫn lưu ticket, trả emailDelivered=false và thông điệp đúng, không giả gửi thư thành công. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-006 | PASS → **PASS** | F | Lưu support thất bại giữ popup và nháp, không toast thành công giả. |
| Hệ thống, Chatbot, Admin & Hiệu suất | ADM-007 | PASS → **PASS** | F | Kết quả lưu ticket A về muộn không đóng B hoặc mất nháp B. |
| Responsive, Trình duyệt & Thiết bị | RESP-002 | BLOCKED → **BLOCKED** | Phiên bản trình duyệt | Có Firefox bundled của Playwright nhưng chưa chốt/đủ hai phiên bản Firefox hiện hành và trước đó theo ma trận. Không dùng Chrome để thay thế. |
| Responsive, Trình duyệt & Thiết bị | RESP-003 | BLOCKED → **BLOCKED** | macOS/Safari | Windows không cung cấp Safari macOS thật. WebKit bundled không được tính là Safari đã đạt. |
| Responsive, Trình duyệt & Thiết bị | RESP-006 | NOT RUN → **PASS** | B/L | 27 route gồm public, user, admin ×21 width×2 mode =1134 phép đo, đúng URL, không tràn ngang sau ổn định. Đã sửa tràn 320px ở bộ lọc audit. API failures/pageErrors cuối bằng 0. |
| Responsive, Trình duyệt & Thiết bị | RESP-007 | BLOCKED → **BLOCKED** | Thiết bị thật | Cần kiểm tra bàn phím và cuộn trên điện thoại thật. |
| Responsive, Trình duyệt & Thiết bị | RESP-008 | BLOCKED → **BLOCKED** | Thiết bị thật | Chat/nav mobile 390px trên Chrome đã đạt, nhưng safe-area và bàn phím điện thoại thật chưa được xác nhận. |
| Responsive, Trình duyệt & Thiết bị | RESP-009 | BLOCKED → **BLOCKED** | Thiết bị thật | Chưa xác nhận text scaling hệ điều hành, zoom và xoay màn hình trên các thiết bị mục tiêu. |
| Responsive, Trình duyệt & Thiết bị | RESP-010 | BLOCKED → **BLOCKED** | Thiết bị/công cụ trợ năng | Chưa có VoiceOver/TalkBack và thao tác cảm ứng thật để nghiệm thu. |
| Responsive, Trình duyệt & Thiết bị | RESP-011 | PARTIAL → **PASS** | B/L/V | Chrome với font local và các request font bên ngoài bị chặn vẫn hiển thị NFC/NFD, chữ có dấu và ký hiệu tiền. Không thay dữ liệu nguồn để chữa hiển thị. |
| Responsive, Trình duyệt & Thiết bị | RESP-012 | BLOCKED → **BLOCKED** | LAN/điện thoại | Giữ phạm vi localhost, chưa mở LAN/firewall và chưa quét QR từ điện thoại cùng Wi-Fi trong lượt này. |

## Tổng hợp theo module

| Module | PASS | BLOCKED | N/A |
| --- | --- | --- | --- |
| Xác thực & Tài khoản | 9 | 0 | 1 |
| Dashboard, Tổng quan & Báo cáo | 8 | 0 | 0 |
| Quản lý Giao dịch — trọng tâm | 15 | 1 | 3 |
| Ví tiền, Ngân sách, Danh mục & Tiết kiệm | 8 | 0 | 1 |
| Hệ thống, Chatbot, Admin & Hiệu suất | 16 | 3 | 0 |
| Responsive, Trình duyệt & Thiết bị | 2 | 7 | 0 |
| **Tổng** | **58** | **11** | **5** |

SYS-004 chuyển từ PARTIAL sang BLOCKED có chủ đích vì phần keyboard đã đạt nhưng phần đọc thực bằng screen reader chưa có môi trường. Không đánh dấu PASS thay cho phần thiếu này.

## File và cách chạy lại

- Regression bổ sung nằm ở [p1.completion.test.js](../../server/tests/p1.completion.test.js), cùng các test frontend về FinancePages, TransactionForm, RegisterForm, passwordPolicy, formatters và AdminAuditLogsPage.
- Runner môi trường tại [scripts/](scripts/), dùng frontend QA cổng 5518 và backend loopback cổng 5502. Các runner có guard DB pocketly_p0_qa và tự dọn fixture mới.
- [sharp](../../server/package.json) được thêm vào dependencies backend, lockfile đã cập nhật. Không cần migration DB cho các bản sửa này.
- [Ma trận gốc](Pocketly-Test-Case-Matrix.md) cập nhật mật khẩu và giới hạn note theo quyết định mới. Các báo cáo cũ được giữ làm lịch sử, không ghi đè kết quả đợt đầu.

Chỉ chạy với DB QA riêng đã migrate và có fixture phù hợp cho các suite cũ.

```powershell
$env:NODE_ENV = 'test'
$env:TZ = 'Asia/Ho_Chi_Minh'
# Đặt DATABASE_URL vào kết nối DB QA riêng tên pocketly_p0_qa.
$env:SMTP_HOST = '127.0.0.1'
$env:SMTP_PORT = '9'
$env:SMTP_USER = 'qa@example.invalid'
$env:SMTP_PASS = 'qa-local-only'
npm --prefix server test
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
```

Các runner Chrome hiện trỏ tới Chrome Windows và Playwright bundled trong Codex runtime của môi trường QA. Để chạy ngoài môi trường này cần cấu hình vị trí browser/Playwright tương ứng. Thư mục bundle QA và log được gitignore.

Build còn cảnh báo chunk lớn. Lint frontend có các cảnh báo Fast Refresh/React Compiler và set-state-in-effect đã được ghi từ đợt trước; lint backend/script có cảnh báo console trong runner và tham số next của Express error middleware. Không có lint error trong phạm vi chạy.

Đã dừng các tiến trình/container QA riêng sau khi lưu bằng chứng, giữ container để có thể chạy tiếp. Chưa commit/push và chưa đưa Pocketly lên online.
