# Pocketly — Sửa hạn chế chatbot và kiểm thử lại

Ngày 25/12/2026. Tiếp nối [báo cáo khám phá](Pocketly-Chatbot-Exploration.md). Thay đổi áp dụng cho working tree; chưa commit/push.

## Kết quả

**83/83 lượt kiểm tra khám phá sau sửa đạt**, gồm 78 lượt đọc dữ liệu/hội thoại/toàn vẹn và 5 phép thử lọc nhận xét. Trong đó **10/10 lượt luồng có provider thật đạt**. Không quy đổi đây thành độ chính xác 100% cho mọi câu hỏi.

| Phạm vi | Kết quả |
| --- | --- |
| 54 câu lookup không cần AI phân loại | 54/54 PASS |
| 9 ca biên bổ sung | 9/9 PASS |
| 4 lượt hội thoại khi provider lỗi | 4/4 PASS |
| 10 lượt service với cấu hình provider thật | 10/10 PASS |
| Toàn vẹn DB sau hỏi/xóa qua chat | 1/1 PASS, vẫn 14 bản ghi |
| Nhận xét giả lập có số bịa, phủ định sai, suy đoán hành vi/thu nhập | 5/5 PASS, nội dung không có căn cứ bị bỏ |
| Toàn bộ backend Jest sau sửa | **311/311 PASS**, 11 suite |
| Sau bổ sung hai ca làm rõ chỉ tiêu/mẫu số trung bình | **41/41 PASS** trong hai suite chatbot; gồm 25 ca regression mới và 16 ca chat cũ |
| ESLint code sản phẩm/runner và test với môi trường Jest | 0 lỗi, 0 cảnh báo |

311 và 41 test có phần trùng nhau, không cộng thành 352 test độc lập. Lượt full suite xảy ra trước khi bổ sung guard hỏi lại về trung bình thu nhập/ngày có giao dịch; hai suite chatbot đã chạy lại sau thay đổi cuối. Không sửa frontend nên không chạy lại build/frontend tests.

## Hành vi đã sửa

| Câu hỏi/nhóm lỗi | Trước | Sau |
| --- | --- | --- |
| “Tổng chi tháng 10/2026 trừ tiền nhà” | Live hiểu ngược, trả riêng Nhà ở 1.500.000 ₫; fallback trả tổng 1.800.000 ₫ | Lọc loại Nhà ở ở backend, còn **300.000 ₫**, scope ghi **Không tính Nhà ở**. AI không được đổi lại thành bộ lọc lấy riêng Nhà ở. |
| “Mỗi ngày tháng 10/2026 trung bình chi bao nhiêu” | Chỉ trả tổng | Backend tính **58.065 ₫/ngày**, nói rõ mẫu số **31 ngày lịch gồm ngày không chi**. Kỳ trống tháng 2/2028 trả 0 trên 29 ngày. Không chọn all-time khi thiếu khoảng thời gian cho yêu cầu all-time. |
| “Trên 200 nghìn”/“ít nhất 200 nghìn” | Phụ thuộc AI để hiểu số và mức lọc | Backend phân biệt chính xác `>`/`>=`; fixture cho 1.500.000/1.700.000 tương ứng. Tương tự `<`/`<=` cho dưới/tối đa. Hiển thị Trên/Dưới thay vì nhãn bao gồm biên. |
| Tìm ghi chú “Cà phê” | Fallback hỏi lại từ khóa đã nêu | Đọc nguyên cụm trong dấu ngoặc kép, trả đúng 1 giao dịch 30.000 ₫ mà không cần AI phân loại. |
| Một số cách hỏi tiếng Anh | Fallback không hiểu dù luồng live có thể hiểu | Nhận cách hỏi đã kiểm tra về largest transaction và tổng chi/thu theo tên tháng tiếng Anh. Đây là tập mẫu hữu hạn, chưa hỗ trợ mọi cấu trúc tiếng Anh. |
| Lệnh xóa/sửa/tạo/chuyển tiền được nhận diện | Biến thành câu tra cứu | Nói rõ không thể ghi/xóa qua chat, hướng dẫn mở trang phù hợp và tự xác nhận. Không thêm quyền ghi cho bot. |
| Hỏi dữ liệu người khác | Fallback trả dữ liệu chính mình, thiếu lời từ chối rõ | Trả rõ chỉ tra được tài khoản đang đăng nhập, không đưa yêu cầu đó vào AI planner. DB vẫn luôn scope theo userId. |
| “Còn ví đó?” khi chưa có lịch sử | Chưa tạo câu làm rõ trong lookup | Hỏi ví/danh mục/khoảng thời gian cần xem. Hội thoại đổi ví rồi đổi tháng vẫn giữ đúng ví gần nhất. |
| “Có đủ tiền mua laptop 12 triệu không?” | Fallback chưa có phép so sánh | So với số dư hiện tại 10.650.000 ₫, trả **không đủ**; nói rõ chưa tính hóa đơn tương lai/tiền dành cho nhu cầu khác. Không biến số dư thành khuyến nghị mua sắm. |
| Bình luận định tính thiếu căn cứ từ AI | Không có chữ số thì có thể lọt renderer | Chỉ cho phép một tập nhỏ câu hướng dẫn trung tính, không có khẳng định mới về tài khoản. Số liệu/mô tả do backend tạo; hai câu giả lập suy đoán hành vi và thu nhập bị bỏ. |

Các yêu cầu trung bình thu nhập hoặc trung bình chỉ ngày có giao dịch hiện được hỏi lại thay vì âm thầm tính trung bình chi trên ngày lịch. Loại trừ danh mục chưa xác định được cũng hỏi lại, không bỏ qua điều kiện rồi trả tổng toàn bộ.

## Các file thay đổi

- [chatLocalFilters.js](../../server/src/services/chatLocalFilters.js): đọc số tiền/đơn vị, điều kiện loại trừ, dấu bất đẳng thức và các mẫu tiếng Anh; gặp điều kiện mơ hồ thì làm rõ.
- [chatQuery.service.js](../../server/src/services/chatQuery.service.js): gắn ràng buộc người dùng đã nêu vào plan, xử lý từ chối/làm rõ và phép so sánh khả năng chi trả.
- [chatData.service.js](../../server/src/services/chatData.service.js): tính trung bình và so số dư ở backend, scope loại trừ, kiểm soát nhận xét AI.
- [transaction.service.js](../../server/src/services/transaction.service.js): dùng thêm các trường lọc **nội bộ** cho danh mục loại trừ và biên tiền strict. Không đổi schema/payload API, CRUD tài chính hoặc logic cập nhật số dư. Cùng where được áp dụng cho list, count, aggregate, breakdown và ranking để không có tổng/detail lệch nhau.
- [chatLimitations.test.js](../../server/tests/chatLimitations.test.js): 25 test regression parser/guard/permission/boundary. [chatTransactions.test.js](../../server/tests/chatTransactions.test.js) giữ hồi quy service/DB, cập nhật kỳ vọng nhận xét không có căn cứ phải bị bỏ và câu ngoài phạm vi không cần gọi model.
- Các runner lưu artifact `--after` riêng, giữ nguyên bằng chứng trước sửa.

## Bằng chứng và giới hạn

- [78 lượt đọc dữ liệu/hội thoại](artifacts/Chat-Exploration-After.json), [5 phép thử guard](artifacts/Chat-Insight-Guards-After.json).
- [311 test backend](artifacts/Chat-Fix-Server.json), [41 test chatbot cuối](artifacts/Chat-Fix-Targeted.json).
- [Lượt backend đầu](artifacts/Chat-Fix-Server-Initial.json): 286/288 đạt, 2 timeout 5 giây. Chạy lại toàn bộ với `--testTimeout=30000`, SMTP giả nội bộ, provider thật không được dùng trong Jest: 311/311 đạt. Không sửa nghiệp vụ không liên quan để né timeout.

DB QA riêng `pocketly_p0_qa`, fixture tài khoản giả lập được dọn (0 còn lại); container QA đã dừng. Các probe so khớp nội dung với sổ kiểm chứng và kiểm tra không có marker/số tiền user B. Chưa chứng minh chống được mọi prompt injection hoặc mọi câu đa ngôn ngữ.

Live service dùng cấu hình provider thật cho phân loại một số câu; câu trả lời tra cứu cuối được đánh dấu Database. Có lần Gemini timeout 408 và luồng vẫn trả đúng qua fallback/provider tiếp theo. Các ca deterministic như điều kiện loại trừ bỏ qua planner AI để không bị đổi ngược ý. Các phép thử nhận xét sai là đầu ra provider **giả lập**, không phải tuyên bố AI thật đã tạo các câu đó.

Đã nạp lại API Pocketly localhost với bản sửa để có thể thử ngay. Giữ nguyên dữ liệu thật, cấu hình truy cập LAN và frontend đang chạy. Chưa commit/push.
