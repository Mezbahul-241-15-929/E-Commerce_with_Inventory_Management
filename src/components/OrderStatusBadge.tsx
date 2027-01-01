import React from 'react';

const ORDER_STATUS_STYLES: Record<string, string> = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  Processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Shipped: 'bg-sky-50 text-sky-700 border-sky-200',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Unpaid: 'bg-slate-100 text-slate-700 border-slate-200',
  'Payment Checking': 'bg-amber-50 text-amber-700 border-amber-200',
  'Pending Verification': 'bg-amber-50 text-amber-700 border-amber-200',
  Refunded: 'bg-red-50 text-red-700 border-red-200',
};

export const OrderStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const cls = ORDER_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {status}
    </span>
  );
};

export const PaymentStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const cls = PAYMENT_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>
      {status}
    </span>
  );
};
