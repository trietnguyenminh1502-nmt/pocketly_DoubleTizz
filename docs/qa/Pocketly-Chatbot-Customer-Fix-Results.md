# Pocketly — Sửa câu hỏi điều kiện kép, thời gian và nhiều bước

25/12/2026. Tiếp nối [khám phá góc nhìn khách hàng](Pocketly-Chatbot-Customer-Perspective.md). Đã sửa code và kiểm tra trên DB QA riêng; chưa commit/push.

## Kết quả cuối

| Phạm vi | Kết quả |
| --- | --- |
| Backend Jest toàn bộ, code cuối | **338/338 test PASS**, 12 suite, timeout test 30 giây |
| Bộ khách hàng | **31/31 checkpoint PASS**: 20 câu lookup, 8 lượt service có cấu hình provider thật, 2 bài DB độc lập, 1 kiểm tra giữ nguyên dữ liệu |
| Hồi quy bộ câu hỏi trước, provider không hoạt động | **68/68 PASS** |
| Bộ lọc nhận xét AI giả lập | **5/5 PASS** trong lượt xác nhận trước đó, logic guard không đổi trong đợt này |
| Kiểm chứng mức chi ngày bằng oracle riêng | **2/2 PASS**, theo ngày cố định của lookup và đồng hồ thực của live |
| ESLint code/runner/test mới, syntax và git diff check | Đạt, 0 lỗi/cảnh báo lint trong phạm vi chạy |

Không cộng các bộ trên thành số câu hỏi độc lập hoặc coi là độ chính xác chung của bot. Các ca từ chối/làm rõ được đánh giá là đúng giới hạn, không tính là đã triển khai công nợ, thuê bao, dự báo hoặc ghi dữ liệu qua chat. Không đổi frontend nên không chạy build/frontend tests trong đợt này.

## Hành vi trước và sau

| Yêu cầu | Sau sửa và bằng chứng fixture |
| --- | --- |
| Trên 100 nghìn **và dưới 1 triệu** | Giữ đủ `>` và `<`, trả **200.000 ₫** thay vì 1.700.000 ₫. Có ca đảo thứ tự, biên bằng nhau, nhiều cận cùng phía. Cận mâu thuẫn hoặc nối “hoặc” được hỏi lại thay vì tự coi là “và”. |
| **Cộng** tháng 10 và tháng 11 | Trả **3.900.000 ₫**, không thay bằng chênh lệch. Tổng dùng hợp các phạm vi ngày trong DB, không đếm hai lần bản ghi thuộc kỳ chồng nhau. Cộng tháng 10 với chính nó vẫn **1.800.000 ₫**. |
| Giao dịch lớn **thứ hai** | Trả **5.000.000 ₫**, không lấy khoản lớn nhất 6.000.000 ₫. Hỗ trợ vị trí 1–100; vị trí vượt giới hạn hỏi lại. Đây là thứ tự từng giao dịch, đồng tiền được sắp tiếp theo ngày giảm dần rồi ID tăng dần, không phải dense rank trên số tiền khác nhau. |
| Ăn uống chiếm bao nhiêu **%** tháng 10 | **16,7%**, kèm 300.000/1.800.000 ₫. Mẫu số bỏ riêng lọc danh mục, giữ các bộ lọc còn lại; không chia cho 0 khi phạm vi không có chi. |
| Trung bình **ngày có chi** | **450.000 ₫/ngày**, nêu rõ **4 ngày có chi tiêu**. Phân biệt với trung bình trên 31 ngày lịch. |
| Chỉ chọn MB Bank **và** MoMo | Cộng đúng hai ví **1.700.000 ₫**, không trả tất cả ví và không từ chối vì có nhiều tên ví. Giữ nguyên topic khi hỏi số dư/ngân sách nhiều ví; ngân sách vẫn giải thích phạm vi tất cả ví theo nghiệp vụ hiện tại. |
| Mua laptop 10 triệu, **giữ lại 2 triệu** | So 10.650.000 − 2.000.000 với 10.000.000, trả **không đủ**. Nêu rõ phép so chưa xét các nghĩa vụ chưa được khai báo. |
| Mức chi/ngày còn lại trong ngân sách | Chia phần còn lại cho ngày còn lại **tính cả hôm nay**, làm tròn xuống để không đưa trần vượt ngân sách. Lookup 23/12: 1.050.000/9 → **116.666 ₫/ngày**. Live 25/12: 1.050.000/7 → **150.000 ₫/ngày**. Tháng khác hiện tại được hướng dẫn chọn tháng hiện tại, không dựng số dư ngân sách quá khứ theo hôm nay. |
| Từ **đầu năm** đến hết tháng 10 | Scope **01/01–31/10**. Bài DB thêm một khoản chi tháng 1 là 400.000 ₫: kết quả phải **2.200.000 ₫**, không còn trùng tình cờ với tháng 10 là 1.800.000 ₫. Fixture thêm được xóa sau bài. |
| So sánh tháng **10, 11 và 12** | Đọc đủ ba kỳ và trả đủ 1.800.000 / 2.100.000 / 2.950.000 ₫. Giới hạn tối đa 12 kỳ, không âm thầm bỏ kỳ. |
| “Tháng sau” / “tháng sáu” | Phân biệt chữ có dấu trước khi chuẩn hóa. Tháng sau/tháng tới từ tháng 12/2026 là tháng 1/2027; tháng **sáu** là tháng 6/2026. Câu dự báo không bị biến thành truy vấn tháng sáu. |
| Ghi giúp tôi ăn sáng 35k | Trả rõ không thể ghi dữ liệu qua chat; không hiển thị khoản ăn sáng cũ 50k như thể vừa ghi 35k. DB fixture vẫn đủ 14 giao dịch. |
| Cà phê viết tự nhiên | “Giao dịch nào mua cà phê…” lấy từ khóa ghi chú và trả đúng 30.000 ₫ ở cả lookup lẫn service. |

## Các yêu cầu được giải thích rõ thay vì trả số sai

- **Dự báo tháng sau:** báo chưa hỗ trợ dự đoán, có thể xem thu chi đã ghi nhận. Không bịa mô hình dự báo từ fixture.
- **Công nợ và thuê bao:** báo chưa có dữ liệu nghiệp vụ được xác thực cho yêu cầu này; không suy tên chủ nợ hay ngày gia hạn từ ghi chú tự do.
- **Lọc sau 8 giờ tối:** báo hiện chưa hỗ trợ lọc giờ, dùng ngày giao dịch. Không trả toàn bộ ngày như thể đã lọc giờ.
- **Trả trùng tiền nhà:** nói rõ chưa tự xác nhận được thanh toán trùng hoặc ghi trùng, hướng dẫn kiểm tra ngày/số tiền/ví. Chưa tạo chức năng phát hiện gian lận hay đối soát ngân hàng.
- **“Còn cái kia?”** khi thiếu ngữ cảnh: hỏi lại phạm vi cần xem.
- **Số dư lịch sử** và **loại trừ từ khóa chưa xác định được danh mục**: tiếp tục thông báo giới hạn/hỏi lại, không bỏ điều kiện.

## Code và kiểm chứng

Các thay đổi nằm trong `server/src/services/chatLocalFilters.js`, `chatQuery.service.js`, `chatData.service.js` và bộ lọc nội bộ `transaction.service.js`. HTTP schema/payload, quyền sở hữu userId, CRUD giao dịch, cập nhật số dư và giao diện không đổi. Tổng, list, count, ranking và các nhóm dùng cùng where cho điều kiện tiền/danh mục/ví.

[chatCustomer.test.js](../../server/tests/chatCustomer.test.js) bổ sung hồi quy cho cận kép, mâu thuẫn, phạm vi ngày, tháng sáu/tháng sau, ba kỳ, thứ hạng, nhiều ví và topic, tiền giữ lại, chức năng chưa hỗ trợ. Các test và fixture trước được giữ; kỳ vọng câu chọn Tiền mặt + MoMo được cập nhật thành kết quả đúng do đã hỗ trợ nhiều ví.

Các artifact chính:

- [31 checkpoint khách hàng sau sửa](artifacts/Chat-Customer-After.json).
- [338 test backend cuối](artifacts/Chat-Customer-Server.json).
- [68 lượt hồi quy trước](artifacts/Chat-Exploration-After.json), [guard nhận xét](artifacts/Chat-Insight-Guards-After.json).
- [Oracle mức chi ngày](artifacts/Chat-Daily-Allowance-Oracle.json).
- Trước sửa được giữ tại [Chat-Customer-Perspective.json](artifacts/Chat-Customer-Perspective.json).

Runner `chat-exploration.mjs --customer --after --live` dùng AI thật theo cấu hình hiện có cho một số lượt phân loại. Nhiều câu đã có parser cục bộ nên không nhất thiết gọi AI; câu trả lời số liệu cuối do backend dựng. Có Gemini timeout 408 trong lượt live; không có lỗi runtime ở các checkpoint cuối. Không đưa prompt, token, cookie, API key hay dữ liệu tài chính thật vào artifact.

Giới hạn xác nhận: chỉ dữ liệu QA có kiểm soát và các mẫu ngôn ngữ đã thử; chưa hứa hiểu mọi câu dài, mọi cách viết thời gian, mọi ngôn ngữ hoặc mọi phép toán. Các câu chưa hỗ trợ phải tiếp tục làm rõ thay vì tự đoán. Phân tích dư nợ/thuê bao/dự báo chưa được triển khai chỉ bằng việc cải thiện câu trả lời.

DB riêng `pocketly_p0_qa`; các runner báo 0 tài khoản fixture còn lại. Đã dừng container QA và nạp lại API Pocketly local để thử bản mới; dữ liệu thật được giữ nguyên. Chưa commit/push.
