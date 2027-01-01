import React, { useEffect, useState } from 'react';
import { Check, Loader2, Package, Search, Truck } from 'lucide-react';
import { Order } from '../types';
import { apiRequest, formatCurrency } from '../lib/api';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/OrderStatusBadge';

interface TrackOrderPageProps {
  queryString?: string;
}

const STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export const TrackOrderPage: React.FC<TrackOrderPageProps> = ({ queryString = '' }) => {
  const initial = new URLSearchParams(queryString).get('order') || '';
  const [orderInput, setOrderInput] = useState(initial);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const lookup = async (num: string) => {
    const cleaned = num.trim();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const res = await apiRequest<{ ok: boolean; order: Order }>(
        `/api/orders/track/${encodeURIComponent(cleaned)}`
      );
      setOrder(res.order);
    } catch (err: any) {
      setError(err?.message || 'Order not found. Please verify your order number.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initial) void lookup(initial);
  }, [initial]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookup(orderInput);
  };

  const currentStepIdx = order ? STEPS.indexOf(order.orderStatus) : -1;

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 sm:py-16 animate-fade-in">
      <div className="text-center mb-8">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-900">
          <Truck className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-slate-950">Track Your Order</h1>
        <p className="mt-2 text-sm text-slate-500">
          Enter your order number to check live fulfillment and delivery status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-8">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            required
            value={orderInput}
            onChange={(e) => setOrderInput(e.target.value)}
            placeholder="e.g. ORD-2026-1001"
            className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm font-medium focus:border-slate-900 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Track Order
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 text-center">
          {error}
        </div>
      )}

      {order && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs text-slate-500">Order Number</p>
              <p className="text-lg font-bold text-slate-950">{order.orderNumber}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Placed on {new Date(order.createdAt).toLocaleDateString()} · Destination: {order.area ? `${order.area}, ` : ''}{order.city}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <OrderStatusBadge status={order.orderStatus} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          </div>

          {order.orderStatus === 'Cancelled' ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              This order has been cancelled. Contact customer support if you have any questions.
            </div>
          ) : (
            <div className="relative">
              <div className="grid grid-cols-5 gap-1">
                {STEPS.map((step, idx) => {
                  const done = idx <= currentStepIdx;
                  return (
                    <div key={step} className="flex flex-col items-center text-center">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold ${
                          done
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-400'
                        }`}
                      >
                        {done ? <Check className="h-4 w-4" /> : idx + 1}
                      </span>
                      <span className={`mt-2 text-[11px] font-medium ${done ? 'text-slate-950' : 'text-slate-400'}`}>
                        {step}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-3">Order Items</h2>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 p-3.5">
                  {item.productImage ? (
                    <img src={item.productImage} alt={item.productName} className="h-12 w-12 rounded-md object-cover bg-slate-100" />
                  ) : (
                    <Package className="h-8 w-8 text-slate-300" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.productName}</p>
                    <p className="text-xs text-slate-500">
                      Qty {item.quantity} × {formatCurrency(item.price)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">{formatCurrency(item.subtotal)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-between text-base font-bold text-slate-950">
              <span>Total</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
