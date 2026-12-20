import { Link } from 'react-router-dom';
import { PhotoLayout } from '@/layouts/PhotoLayout';

const groups = [
  {
    title: 'Thu chi hằng ngày',
    tools: [
      { name: 'Giao dịch', to: '/transactions', text: 'Ghi lại từng khoản thu, chi theo ngày và ví.' },
      { name: 'Ví tiền', to: '/wallets', text: 'Xem số dư tiền mặt, tài khoản ngân hàng và ví điện tử.' },
      { name: 'Danh mục', to: '/categories', text: 'Tạo nhóm thu chi riêng cho những khoản bạn muốn theo dõi.' },
    ],
  },
  {
    title: 'Lập kế hoạch',
    tools: [
      { name: 'Ngân sách', to: '/budgets', text: 'Đặt hạn mức theo danh mục và xem tháng này bạn còn có thể chi bao nhiêu.' },
      { name: 'Tiết kiệm', to: '/goals', text: 'Đặt mục tiêu và theo dõi số tiền đã dành dụm cho từng kế hoạch.' },
    ],
  },
  {
    title: 'Phân tích chi tiêu',
    tools: [
      { name: 'Báo cáo', to: '/reports', text: 'So sánh thu chi giữa các tháng và xem khoản nào chiếm nhiều nhất.' },
      { name: 'Trợ lý tài chính', to: '/chat', text: 'Hỏi bằng tiếng Việt, chẳng hạn “Tháng này tôi đã chi bao nhiêu cho ăn uống?”' },
    ],
  },
];

export function FeaturesPage() {
  return (
    <>
      <PhotoLayout
        compact
        step="features"
        defaultScene="study"
        title="Tính năng Pocketly"
        subtitle="Chọn công cụ bạn muốn dùng. Bạn cần đăng nhập để xem dữ liệu cá nhân."
      />
      <div className="site-width site-section feature-directory">
        {groups.map(({ title, tools }) => (
          <section key={title}>
            <h2>{title}</h2>
            {tools.map(({ name, to, text }) => (
              <Link key={to} to={to} aria-label={name}>
                <h3>{name}<span aria-hidden="true">↗</span></h3>
                <p>{text}</p>
              </Link>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
