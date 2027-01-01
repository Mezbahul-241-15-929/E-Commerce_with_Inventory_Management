import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, Package, ArrowRight, Printer, Copy } from 'lucide-react';
import { Order } from '../types';
import { apiRequest, formatCurrency } from '../lib/api';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/OrderStatusBadge';

interface OrderConfirmationPageProps {
  orderNumber: string;
  onNavigate: (path: string) => void;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({
  orderNumber,
  onNavigate,
}) => {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [trackingIdCopied, setTrackingIdCopied] = useState(false);

  const copyTrackingId = async () => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setTrackingIdCopied(true);
      window.setTimeout(() => setTrackingIdCopied(false), 2000);
    } catch {
      setTrackingIdCopied(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiRequest<{ ok: boolean; order: Order }>(`/api/orders/track/${encodeURIComponent(orderNumber)}`)
      .then((res) => {
        if (active) setOrder(res.order);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderNumber]);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 sm:py-16 animate-fade-in">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-slate-950">Thank you for your order!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your order <span className="font-semibold text-slate-950">{orderNumber}</span> has been placed and is now being prepared.
          </p>
          <div className="mx-auto mt-5 flex max-w-sm items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Tracking ID</p>
              <p className="truncate font-mono text-sm font-bold text-slate-900">{orderNumber}</p>
            </div>
            <button
              type="button"
              onClick={copyTrackingId}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              aria-label={trackingIdCopied ? 'Tracking ID copied' : 'Copy tracking ID'}
            >
              {trackingIdCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {trackingIdCopied ? 'Copied' : 'Copy ID'}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 h-32 animate-pulse rounded-xl bg-slate-100" />
        ) : order ? (
          <div className="mt-8 space-y-6">
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[11px] font-medium text-slate-500">Order Status</p>
                <div className="mt-1.5">
                  <OrderStatusBadge status={order.orderStatus} />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[11px] font-medium text-slate-500">Payment</p>
                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-slate-900">{order.paymentMethod}</span>
                  <PaymentStatusBadge status={order.paymentStatus} />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[11px] font-medium text-slate-500">Total Amount</p>
                <p className="mt-1 text-base font-bold text-slate-950">{formatCurrency(order.total)}</p>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Items Ordered</h2>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-3.5">
                    {item.productImage ? (
                      <img src={item.productImage} alt={item.productName} className="h-12 w-12 rounded-md object-cover bg-slate-100" />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-slate-100 text-slate-400">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.productName}</p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} × {formatCurrency(item.price)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-slate-900">{formatCurrency(item.subtotal)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-sm border-t border-slate-100 pt-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping ({order.city})</span>
                <span>{order.shippingFee === 0 ? 'Free' : formatCurrency(order.shippingFee)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-950 pt-2">
                <span>Total</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 no-print">
          <button
            type="button"
            onClick={() => onNavigate(`/track-order?order=${encodeURIComponent(orderNumber)}`)}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Track Order
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/products')}
            className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold text-slate-600 hover:text-slate-950"
          >
            Continue Shopping
          </button>
        </div>
      </div>

      {order && typeof document !== 'undefined' && createPortal(
        <div id="printable-receipt-section" className="font-sans text-slate-900 max-w-2xl mx-auto">
          <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '12px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>ISMAIL TRADING</h1>
              <p style={{ fontSize: '12px', color: '#475569', margin: '4px 0 0' }}>Order Receipt &amp; Summary</p>
            </div>
            <div style={{ textAlign: 'right', fontSize: '12px' }}>
              <p style={{ fontWeight: 700, margin: 0 }}>{order.orderNumber}</p>
              <p style={{ color: '#475569', margin: '2px 0 0' }}>{new Date(order.createdAt).toLocaleString()}</p>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', marginBottom: '18px', fontSize: '12px' }}>
            <div>
              <p style={{ fontWeight: 700, margin: '0 0 4px', textTransform: 'uppercase', fontSize: '10px', color: '#64748b' }}>Billed / Shipped To</p>
              <p style={{ fontWeight: 700, margin: 0 }}>{order.customerName}</p>
              <p style={{ margin: '2px 0 0' }}>{order.customerPhone}</p>
              <p style={{ margin: '2px 0 0', color: '#475569' }}>
                {order.shippingAddress}{order.area ? `, ${order.area}` : ''}, {order.city} {order.postalCode || ''}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontWeight: 700, margin: '0 0 4px', textTransform: 'uppercase', fontSize: '10px', color: '#64748b' }}>Payment &amp; Status</p>
              <p style={{ margin: 0 }}>Method: <strong>{order.paymentMethod}</strong></p>
              <p style={{ margin: '2px 0 0' }}>Payment: <strong>{order.paymentStatus}</strong></p>
              <p style={{ margin: '2px 0 0' }}>Order: <strong>{order.orderStatus}</strong></p>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '16px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', background: '#f8fafc' }}>
                <th style={{ textAlign: 'left', padding: '8px' }}>Item</th>
                <th style={{ textAlign: 'center', padding: '8px' }}>Qty</th>
                <th style={{ textAlign: 'right', padding: '8px' }}>Price</th>
                <th style={{ textAlign: 'right', padding: '8px' }}>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '8px' }}>{item.productName}</td>
                  <td style={{ textAlign: 'center', padding: '8px' }}>{item.quantity}</td>
                  <td style={{ textAlign: 'right', padding: '8px' }}>{formatCurrency(item.price)}</td>
                  <td style={{ textAlign: 'right', padding: '8px', fontWeight: 600 }}>{formatCurrency(item.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginLeft: 'auto', maxWidth: '240px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span>Shipping ({order.city})</span>
              <span>{order.shippingFee === 0 ? 'Free' : formatCurrency(order.shippingFee)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0 0', marginTop: '6px', borderTop: '2px solid #0f172a', fontSize: '15px', fontWeight: 800 }}>
              <span>Total</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>

          <p style={{ marginTop: '28px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
            Thank you for shopping with Ismail Trading!
          </p>
        </div>,
        document.body
      )}
    </div>
  );
};
