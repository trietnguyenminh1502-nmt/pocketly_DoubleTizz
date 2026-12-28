import React from 'react';
import { Link } from 'react-router-dom';

export function NotificationTransactionLinks({ links, onNavigate, weekly = false }) {
  if (!links?.length) return null;
  const { startDate, endDate } = links[0].filters;
  const localDate = date => date.split('-').reverse().join('/');
  const prompt = weekly && startDate && endDate
    ? `Tổng kết thu chi tuần từ ${localDate(startDate)} đến ${localDate(endDate)} giúp mình.`
    : null;
  return (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
      {links.map(({ label, filters }) => {
        const search = new URLSearchParams(filters).toString();
        return <Link key={search} to={{ pathname: '/transactions', search }} onClick={onNavigate}
          className="text-xs font-semibold text-primary underline underline-offset-2">
          Xem giao dịch{links.length > 1 ? ` · ${label}` : ''}
        </Link>;
      })}
      {prompt && <Link to="/chat" state={{ prompt }} onClick={onNavigate}
        className="text-xs font-semibold text-primary underline underline-offset-2">Hỏi trợ lý</Link>}
    </div>
  );
}
