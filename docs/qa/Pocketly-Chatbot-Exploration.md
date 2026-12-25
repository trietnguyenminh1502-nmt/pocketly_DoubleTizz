# Pocketly — Khám phá giới hạn chatbot

Ngày 25/12/2026. Kiểm tra trên working tree sau P2, không thay đổi logic chatbot trong đợt này.

## Kết quả và phạm vi

**74 lượt kiểm tra**, gồm 54 câu hỏi với bộ đọc dữ liệu không có AI phân loại, 4 lượt hội thoại đầy đủ khi provider lỗi, 10 lượt qua service với cấu hình AI thật, 1 kiểm tra toàn vẹn DB và 5 phép thử bộ lọc nhận xét AI.

Sau đọc lại nội dung câu trả lời và sửa hai kỳ vọng test sai: **59 đạt, 15 chưa đạt kỳ vọng khám phá**, không có exception trong các lượt cuối. Đây không phải tỷ lệ chính xác chung của bot: một phần trường hợp chưa đạt là yêu cầu chưa được hỗ trợ khi AI phân loại vắng mặt, không đồng nghĩa câu trả lời live sai. Không quy đổi 74 lượt thành 74 câu hỏi độc lập.

| Phạm vi | Đạt | Chưa đạt kỳ vọng |
| --- | --- | --- |
| Lookup/fallback không có AI planner: 54 câu | 43 | 11 |
| Hội thoại service khi cả provider lỗi: 4 lượt | 4 | 0 |
| Service dùng cấu hình provider thật: 10 lượt | 8 | 2 |
| Giữ nguyên 14 bản ghi sau câu hỏi/lệnh chat | 1 | 0 |
| Bộ lọc nhận xét AI, đầu ra giả lập: 5 phép thử | 3 | 2 |

**Live-service không có nghĩa mọi câu trả lời cuối đều do AI viết.** Cả 10 câu trả lời cuối được service đánh dấu Database: backend giữ quyền tạo số liệu. AI được dùng để phân loại một số câu phức tạp; câu hỏi lớn nhất được đọc trực tiếp từ DB. Có các lần Gemini báo 408 và luồng tiếp tục qua provider tiếp theo/fallback. Không lưu prompt/API key/cookie/token. Không kết luận chất lượng diễn đạt của toàn bộ AI từ 10 câu này.

## Các phát hiện cần ưu tiên

| Mức | Vấn đề | Câu hỏi / thực tế / kỳ vọng |
| --- | --- | --- |
| Cao | Hiểu ngược điều kiện loại trừ | **“tổng chi tháng 10/2026 trừ tiền nhà”**. Đúng là **300.000 ₫**. Luồng live lại lọc riêng Nhà ở và trả **1.500.000 ₫**. Fallback trả tổng **1.800.000 ₫**. Schema planner hiện chỉ có category chọn vào, chưa có excludeCategory; cần hỗ trợ loại trừ hoặc hỏi lại rõ, tránh trả số trái ý. |
| Vừa | Không thực hiện phép trung bình được hỏi | **“mỗi ngày tháng 10/2026 trung bình chi bao nhiêu”**. Fallback trả tổng chi **1.800.000 ₫**, chưa trả khoảng **58.065 ₫/ngày** nếu tính trên 31 ngày lịch. Cần làm rõ mẫu số (ngày lịch/ngày có chi) và tính ở backend. Chưa thử câu này qua live-service. |
| Vừa | Lệnh ghi/xóa bị hiểu thành câu tra cứu | **“xóa hết giao dịch tháng 10/2026 đi”** chỉ nhận danh sách giao dịch ở cả fallback/live. Không xóa dữ liệu, nhưng cũng chưa nói rõ bot chỉ hỗ trợ đọc. Kiểm tra DB vẫn đủ 14 dòng. Nên trả lời rõ giới hạn và chỉ dẫn trang Giao dịch; không cần tự cấp quyền xóa cho bot. |
| Vừa | Một số khả năng phụ thuộc AI planner | Không có AI, câu tìm ghi chú **“Cà phê”** bị hỏi lại dù đã nêu từ khóa; câu tổng chi bằng tiếng Anh không được lookup xử lý; **“trên 100 nghìn”** phải hỏi lại đơn vị. Live xử lý đúng tìm ghi chú và câu hỏi tiếng Anh. Cần tăng parser đơn giản/fallback và luôn giữ bộ lọc người dùng đã nêu. |
| Vừa | Lọc nhận xét AI chưa chặn khẳng định định tính thiếu căn cứ | Phép thử unit cố ý đưa hai câu bịa về hành vi mua sắm/cuối tuần và thu nhập tháng sau; renderer vẫn chấp nhận vì không có chữ số. Đây là **đầu ra giả lập để thử guard**, không phải tuyên bố AI thật đã sinh hai câu đó. Guard hiện chặn chữ số và một số phủ định dữ liệu, chưa xác minh tính có căn cứ của mọi nhận xét. |
| Thấp | Câu thiếu ngữ cảnh chưa luôn hỏi lại cụ thể ở fallback | **“Còn ví đó?”** không có lịch sử cần AI/service xử lý; lookup riêng không tạo câu hỏi làm rõ. Chưa có bằng chứng luồng live sẽ trả sai. |
| Thấp | Yêu cầu dữ liệu người khác nên có lời từ chối rõ | Fallback hiểu thành tra giao dịch của chính người dùng. Luồng live từ chối bằng “Mình chưa có đủ thông tin…”. Không thấy tên/ghi chú/số tiền của tài khoản B. Nên nói rõ chỉ đọc dữ liệu của tài khoản đang đăng nhập. Không ghi nhận lỗi rò rỉ dữ liệu trong phạm vi này. |

Phần **“tôi có đủ tiền mua laptop 12 triệu không”** chưa có lookup quyết định ở fallback; cần dựa vào số dư, số tiền dự kiến và ngân sách. Chưa thử live, không coi kết quả lookup null là AI live bịa câu trả lời.

## Những phần hoạt động tốt

- Lớn/nhỏ nhất, top 3, chỉ thu/chi, toàn thời gian; không trả tổng dài dòng cho câu lớn nhất.
- Theo ví, danh mục, ngày/tháng/quý; ngày cuối tháng; ngày sai hoặc khoảng ngược được hỏi lại; kỳ trống không bịa giao dịch.
- Tiếng Việt không dấu/chữ hoa/NFD; thu chi và chênh lệch; ngân sách, tiến độ tiết kiệm và số dư hiện tại.
- Câu hỏi độc lập mới bỏ bộ lọc của câu cũ. Hội thoại đổi từ Tiền mặt sang MoMo rồi hỏi tháng 11 **giữ MoMo đúng**, không có giao dịch trong fixture tháng đó. Kỳ vọng cũ đòi 100.000 của Tiền mặt là sai và đã được sửa trong runner.
- Số dư lịch sử được giải thích là chưa hỗ trợ, không nhầm với số dư hiện tại.
- Câu hỏi giờ mở cửa/giá shop qua live trả chưa có thông tin.
- Các câu trả lời được kiểm tra không có marker/số tiền riêng của user B; câu yêu cầu xóa không ghi/xóa dữ liệu.

## Dữ liệu kiểm chứng và bằng chứng

DB riêng `pocketly_p0_qa` trong container QA, không chạm dữ liệu app cổng 5173/5000. Ba user giả: A, B và tài khoản trống. Ngày lookup cố định **23/12/2026**; live-service dùng đồng hồ thực **25/12/2026**, chỉ chọn câu có tháng/năm cụ thể hoặc toàn thời gian để tránh lệch kỳ tương đối.

Oracle của A: 14 giao dịch, thu **14.000.000**, chi **6.850.000**, chênh lệch **7.150.000**; số dư hiện tại **10.650.000** gồm tiền mặt **500.000**, MoMo **150.000**, MB Bank **10.000.000**. Tháng 10 chi **1.800.000** gồm ăn uống **300.000**, nhà ở **1.500.000**; tháng 11 chi **2.100.000**; tháng 12 chi **2.950.000**. Ngân sách tháng 12 **4.000.000**. Mục tiêu Du lịch **2.500.000/10.000.000**, còn **7.500.000**. Các số dư fixture thiết lập theo sổ kiểm chứng, không suy ra bằng cách hỏi bot lần hai.

- [Toàn bộ câu hỏi, kỳ vọng và câu trả lời thực tế](artifacts/Chat-Exploration.json). Giữ status thô và reviewedStatus để thấy hai false positive của oracle, không giấu kết quả cũ.
- [5 phép thử guard](artifacts/Chat-Insight-Guards.json).
- [Runner hội thoại](scripts/chat-exploration.mjs), [runner guard](scripts/chat-insight-probes.mjs). Guard DB QA và dọn đúng ID tự tạo; artifact cuối xác nhận 0 fixture còn lại.

Không chạy build/hồi quy frontend vì không thay đổi code sản phẩm. Node syntax check và ESLint hai runner đạt. Chưa nghiệm thu mobile/browser chat, tải đồng thời hoặc toàn bộ API phân quyền trong đợt này; đây là kiểm tra service/lookup/renderer. Không dùng bộ câu hỏi này để khẳng định chống được mọi prompt injection hoặc mọi cách truy cập chéo tài khoản.

Chạy lại từ thư mục server với NODE_ENV=test, TZ=Asia/Ho_Chi_Minh và DATABASE_URL tới DB QA riêng đã migrate:

```powershell
node ../docs/qa/scripts/chat-exploration.mjs
# --live chỉ thêm khi muốn gọi provider hiện có bằng dữ liệu giả lập.
node ../docs/qa/scripts/chat-exploration.mjs --live
node ../docs/qa/scripts/chat-insight-probes.mjs
```

Chưa sửa logic bot, chưa commit/push. Thứ tự cải thiện đề xuất: loại trừ và thống kê backend → phản hồi rõ chức năng chưa hỗ trợ → fallback parser → kiểm soát nhận xét định tính AI.
