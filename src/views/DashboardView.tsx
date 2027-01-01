import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Clock,
  Mail,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AdminOverview } from '../types';
import { apiRequest, formatCurrency } from '../lib/api';
import { useInventory } from '../context/InventoryContext';
import { appNavigate } from '../lib/appNavigate';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/OrderStatusBadge';

export const DashboardView: React.FC<{ animateValues?: boolean }> = () => {
  const { setActiveView } = useInventory();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean } & AdminOverview>('/api/admin/overview');
      setOverview({
        stats: res.stats,
        revenueByDay: res.revenueByDay || [],
        ordersByStatus: res.ordersByStatus || [],
        recentOrders: res.recentOrders || [],
        topProducts: res.topProducts || [],
        lowStockProducts: res.lowStockProducts || [],
      });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const go = (view: string, path: string) => {
    setActiveView(view);
    appNavigate(path);
  };

  const stats = overview?.stats || {
    totalRevenue: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalProducts: 0,
    totalCustomers: 0,
    lowStockCount: 0,
    unreadMessages: 0,
  };

  const maxDayRevenue = Math.max(
    ...(overview?.revenueByDay || []).map((d) => d.revenue),
    1
  );

  const paymentCheckingCount = (overview?.recentOrders || []).filter(
    (o) => o.paymentStatus === 'Payment Checking' || o.paymentStatus === 'Pending Verification'
  ).length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Online Revenue</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">
            {loading ? '—' : formatCurrency(stats.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Excluding cancelled orders</p>
        </div>

        <button
          type="button"
          onClick={() => go('ecommerce-orders', '/orders')}
          className="rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm hover:border-blue-200 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Online Orders</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{loading ? '—' : stats.totalOrders}</p>
          <p className="mt-1 text-xs text-amber-700 font-medium flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {stats.pendingOrders} pending
            {paymentCheckingCount > 0 ? ` · ${paymentCheckingCount} payment checking` : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={() => go('products', '/productlist')}
          className="rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm hover:border-blue-200 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Store Products</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Boxes className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{loading ? '—' : stats.totalProducts}</p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.lowStockCount > 0 ? (
              <span className="font-semibold text-red-600">{stats.lowStockCount} low stock alert(s)</span>
            ) : (
              'All stock levels healthy'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => go('ecommerce-customers', '/customers')}
          className="rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm hover:border-blue-200 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Customers &amp; Inbox</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">{loading ? '—' : stats.totalCustomers}</p>
          <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
            <Mail className="h-3.5 w-3.5 text-slate-400" />
            {stats.unreadMessages} unread message(s)
          </p>
        </button>
      </div>

      {/* 7-Day Revenue + Order Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Last 7 Days Revenue</h3>
              <p className="text-[11px] text-slate-400">Daily storefront order volume and revenue</p>
            </div>
          </div>
          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
          ) : (
            <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-48 pt-4">
              {(overview?.revenueByDay || []).map((day) => {
                const heightPct = Math.max(6, Math.round((day.revenue / maxDayRevenue) * 100));
                return (
                  <div key={day.date} className="flex flex-col items-center justify-end h-full gap-1.5">
                    <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                      {day.revenue > 0 ? formatCurrency(day.revenue) : '৳0'}
                    </span>
                    <div className="w-full max-w-[38px] flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-lg bg-blue-600/90 hover:bg-blue-700 transition-all"
                        style={{ height: `${day.revenue > 0 ? heightPct : 4}%` }}
                        title={`${day.date}: ${day.orders} order(s), ${formatCurrency(day.revenue)}`}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-700">{day.label}</span>
                    <span className="text-[10px] text-slate-400">{day.orders} ord</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Orders by Status</h3>
          <p className="text-[11px] text-slate-400 mb-4">Current fulfillment pipeline</p>
          <div className="space-y-3">
            {(overview?.ordersByStatus || []).map((row) => {
              const pct = stats.totalOrders > 0 ? Math.round((row.count / stats.totalOrders) * 100) : 0;
              return (
                <div key={row.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <OrderStatusBadge status={row.status} />
                    <span className="font-bold text-slate-800">{row.count}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-slate-800" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Online Orders + Top Products & Low Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Online Orders</h3>
              <p className="text-[11px] text-slate-400">Latest storefront &amp; social orders</p>
            </div>
            <button
              type="button"
              onClick={() => go('ecommerce-orders', '/orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="p-3.5">Order #</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Payment</th>
                  <th className="p-3.5 text-right">Total</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">Loading recent orders...</td>
                  </tr>
                ) : (overview?.recentOrders || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">No online orders yet.</td>
                  </tr>
                ) : (
                  (overview?.recentOrders || []).slice(0, 6).map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/60">
                      <td className="p-3.5 font-mono font-bold text-slate-800 whitespace-nowrap">{o.orderNumber}</td>
                      <td className="p-3.5 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">{o.customerName}</p>
                        <p className="text-[10px] text-slate-400">{o.customerPhone}</p>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-slate-700">{o.paymentMethod}</span>
                          <PaymentStatusBadge status={o.paymentStatus} />
                        </div>
                      </td>
                      <td className="p-3.5 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(o.total)}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <OrderStatusBadge status={o.orderStatus} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          {/* Top Selling Products */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Top Selling Products</h3>
              <button
                type="button"
                onClick={() => go('products', '/productlist')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Catalog
              </button>
            </div>
            <div className="space-y-3">
              {(overview?.topProducts || []).slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  {p.image ? (
                    <img src={p.image} alt={p.name} className="h-10 w-10 rounded-lg object-cover bg-slate-100 shrink-0" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-400 shrink-0">
                      <Package className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 truncate">{p.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {formatCurrency(p.price)} · {p.salesCount || 0} sold
                    </p>
                  </div>
                </div>
              ))}
              {!loading && (overview?.topProducts || []).length === 0 && (
                <p className="text-xs text-slate-400">No product sales recorded yet.</p>
              )}
            </div>
          </div>

          {/* Low Stock Alerts */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Low Stock Alerts
              </h3>
              <button
                type="button"
                onClick={() => go('manage-stock', '/manage-stock')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Restock
              </button>
            </div>
            <div className="space-y-2.5">
              {(overview?.lowStockProducts || []).slice(0, 4).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/70 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-800 truncate">{p.name}</span>
                  <span className="shrink-0 font-bold text-red-600">{p.stock} left</span>
                </div>
              ))}
              {!loading && (overview?.lowStockProducts || []).length === 0 && (
                <p className="text-xs text-emerald-700 font-medium">All products have sufficient stock.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
