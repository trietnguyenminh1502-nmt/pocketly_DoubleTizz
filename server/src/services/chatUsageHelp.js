import { normalizeText } from './chatContext.service.js';
import { isEnglishQuestion } from './chatReplyText.js';

const asksHow = text => /\b(lam cach nao|lam the nao|lam sao|huong dan|cach (?:de )?(them|tao|nhap)|chi (?:toi|minh|tui|em) cach|how (?:do|can|to)|where (?:do|can))\b/.test(text);
const createAction = text => /\b(them|tao|nhap|add|create|record)\b/.test(text);

// Product help is based on actual form labels, independent of financial data
// and provider availability. It never creates records on the user's behalf.
export function getUsageHelp(content, history = []) {
  const text = normalizeText(content);
  const followsHelp = /^(?:con|the|vay|what about) (?:them |tao )?(?:giao dich|muc tieu(?: tiet kiem)?|vi(?: tien)?|transactions?|(?:savings )?goals?|wallets?)(?: thi sao)?[?.!]*$/.test(text) &&
    history.slice(-1).some(message => asksHow(normalizeText(message)) && createAction(normalizeText(message)));
  if (!(asksHow(text) && createAction(text)) && !followsHelp) return;
  const english = isEnglishQuestion(content);
  const transaction = /\b(giao dich|transaction)\b/.test(text);
  const goal = /\b(muc tieu|goals?)\b/.test(text);
  const wallet = /\b(vi|wallets?)\b/.test(text);
  if (transaction && !goal) return { facts: english
    ? 'To add a transaction in Pocketly:\n\n1. Open **Giao dịch** and select **Thêm giao dịch**.\n2. Choose **Chi tiêu** or **Thu nhập**.\n3. Enter a positive amount, then choose the category, payment wallet and transaction date. Add a note if needed.\n4. Select **Tạo giao dịch**.\n\nIf no wallet or category is available, create it on **Ví tiền** or **Danh mục** first. These steps guide you through the form; no transaction has been created by this chat.'
    : 'Để thêm giao dịch mới trong Pocketly:\n\n1. Mở trang **Giao dịch**, chọn **Thêm giao dịch**.\n2. Chọn **Chi tiêu** hoặc **Thu nhập**.\n3. Nhập **Số tiền (VND)** lớn hơn 0, chọn **Danh mục**, **Ví thanh toán** và **Ngày giao dịch**. Bạn có thể nhập thêm **Ghi chú chi tiết**.\n4. Nhấn **Tạo giao dịch** để lưu.\n\nNếu chưa có ví hoặc danh mục, bạn tạo trước ở trang **Ví tiền** hoặc **Danh mục** nhé. Đây là hướng dẫn thao tác; mình chưa tạo giao dịch nào qua chat.' };
  if (goal && !transaction) return { facts: english
    ? 'To add a savings goal:\n\n1. Open **Tiết kiệm** and select **Tạo mục tiêu**.\n2. Enter **Tên mục tiêu** and a positive **Số tiền mục tiêu (VND)**.\n3. Optionally enter **Số tiền đã có sẵn (VND)** and a target deadline.\n4. Select **Tạo mục tiêu** to save.\n\nThese steps guide you through the form; no goal has been created by this chat.'
    : 'Để thêm mục tiêu tiết kiệm mới:\n\n1. Mở trang **Tiết kiệm**, chọn **Tạo mục tiêu**.\n2. Nhập **Tên mục tiêu** và **Số tiền mục tiêu (VND)** lớn hơn 0.\n3. Bạn có thể nhập **Số tiền đã có sẵn (VND)** và chọn **Hạn chót dự kiến hoàn thành** nếu muốn.\n4. Nhấn **Tạo mục tiêu** để lưu.\n\nĐây là hướng dẫn thao tác; mình chưa tạo mục tiêu nào qua chat.' };
  if (wallet) return { facts: english
    ? 'To add a wallet in Pocketly:\n\n1. Open **Ví tiền** and select **Thêm ví**.\n2. Enter the wallet name and its starting balance in VND, or leave the balance at zero.\n3. Select an icon and click **Tạo ví ngay**.'
    : 'Để thêm ví mới trong Pocketly:\n\n1. Mở trang **Ví tiền**, chọn **Thêm ví**.\n2. Nhập **Tên ví** và **Số dư ban đầu (VND)**. Nếu ví chưa có tiền, bạn có thể để 0.\n3. Chọn **Biểu tượng loại ví**, rồi nhấn **Tạo ví ngay**.' };
  return { facts: english ? 'Would you like instructions for adding a transaction, a savings goal, or a wallet?'
    : 'Bạn muốn mình hướng dẫn thêm giao dịch, tạo mục tiêu tiết kiệm hay thêm ví?' };
}
