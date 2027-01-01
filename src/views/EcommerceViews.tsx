import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Package,
  Plus,
  Search,
  Star,
  Trash2,
  Users,
  X,
  RefreshCw,
  CheckCircle2,
  ShoppingBag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AdminCustomer, ContactMessage, Order, Product } from '../types';
import { apiRequest, calculateShippingFee, formatCurrency } from '../lib/api';
import { PaymentStatusBadge } from '../components/OrderStatusBadge';
import { AppSelect } from '../components/AppSelect';
import { AdminProductsTab } from '../pages/admin/AdminCatalogTabs';
import { useStore } from '../context/StoreContext';
import { useInventory } from '../context/InventoryContext';
import { appNavigate } from '../lib/appNavigate';

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const PAYMENT_STATUSES = ['Unpaid', 'Payment Checking', 'Pending Verification', 'Paid', 'Refunded'];
const ORDER_SOURCES = ['Facebook', 'WhatsApp', 'Phone', 'Instagram', 'Other'];
const CITIES = ['Dhaka', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh'];
const SEEN_ORDERS_KEY = 'it_admin_seen_orders_v1';

const readSeenOrderIds = (): Set<string> => {
  try {
    const raw = localStorage.getItem(SEEN_ORDERS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
};

const writeSeenOrderIds = (ids: Set<string>) => {
  try {
    localStorage.setItem(SEEN_ORDERS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
};

// ─── 1. ONLINE ORDERS VIEW ──────────────────────────────────────────────────

export const EcommerceOrdersView: React.FC = () => {
  const { setActiveView } = useInventory();
  const { shippingSettings } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [seenOrderIds, setSeenOrderIds] = useState<Set<string>>(() => readSeenOrderIds());

  // Manual order creation modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [orderItems, setOrderItems] = useState<{ product: Product; quantity: number }[]>([]);
  const [manualForm, setManualForm] = useState({
    source: 'Facebook',
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    shippingAddress: '',
    area: '',
    city: 'Dhaka',
    postalCode: '',
    notes: '',
    paymentMethod: 'COD',
    paymentStatus: 'Unpaid',
    orderStatus: 'Confirmed',
    paymentNumber: '',
    transactionId: '',
    shippingFee: '',
    discount: '0',
  });

  const loadOrders = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<{ ok: boolean; orders: Order[] }>(`/api/admin/orders?${qs.toString()}`);
      setOrders(res.orders || []);
    } catch (err: any) {
      toast.error(err?.message || 'Sign in as admin to manage online orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, [statusFilter]);

  const updateOrder = async (orderId: string, payload: { orderStatus?: string; paymentStatus?: string }) => {
    try {
      const res = await apiRequest<{ ok: boolean; order: Order }>(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      if (selectedOrder?.id === orderId) setSelectedOrder(res.order);
      toast.success('Order updated');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update order');
    }
  };

  const openOrderDetails = (order: Order) => {
    if (!seenOrderIds.has(order.id)) {
      const next = new Set(seenOrderIds);
      next.add(order.id);
      setSeenOrderIds(next);
      writeSeenOrderIds(next);
    }
    setSelectedOrder(order);
  };

  const openCreateModal = async () => {
    setCreateOpen(true);
    if (catalogProducts.length === 0) {
      try {
        const res = await apiRequest<{ ok: boolean; products: Product[] }>('/api/admin/products');
        const list = (res.products || []).filter((p) => p.stock > 0);
        setCatalogProducts(list);
        if (list.length > 0) setSelectedProductId(list[0].id);
      } catch {
        toast.error('Failed to load products for order creation.');
      }
    }
  };

  const addManualItem = () => {
    const prod = catalogProducts.find((p) => p.id === selectedProductId);
    if (!prod) return;
    setOrderItems((prev) => {
      const existing = prev.find((i) => i.product.id === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === prod.id ? { ...i, quantity: Math.min(prod.stock, i.quantity + 1) } : i
        );
      }
      return [...prev, { product: prod, quantity: 1 }];
    });
  };

  const manualSubtotal = useMemo(
    () => orderItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    [orderItems]
  );

  const effectiveShippingFee = useMemo(() => {
    if (manualForm.shippingFee !== '') return Math.max(0, Number(manualForm.shippingFee) || 0);
    return orderItems.length > 0 ? calculateShippingFee(manualSubtotal, shippingSettings) : 0;
  }, [manualForm.shippingFee, manualForm.city, manualSubtotal, orderItems.length, shippingSettings]);

  const manualTotal = Math.max(
    0,
    manualSubtotal + effectiveShippingFee - (Number(manualForm.discount) || 0)
  );

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (orderItems.length === 0) {
      toast.error('Please add at least one product to the order.');
      return;
    }
    setCreatingOrder(true);
    try {
      const res = await apiRequest<{ ok: boolean; order: Order }>('/api/admin/orders', {
        method: 'POST',
        body: JSON.stringify({
          source: manualForm.source,
          customerName: manualForm.customerName.trim(),
          customerPhone: manualForm.customerPhone.trim(),
          customerEmail: manualForm.customerEmail.trim(),
          shippingAddress: manualForm.shippingAddress.trim(),
          area: manualForm.area.trim(),
          city: manualForm.city,
          postalCode: manualForm.postalCode.trim(),
          notes: manualForm.notes.trim(),
          paymentMethod: manualForm.paymentMethod,
          paymentStatus: manualForm.paymentStatus,
          orderStatus: manualForm.orderStatus,
          paymentNumber: manualForm.paymentNumber.trim(),
          transactionId: manualForm.transactionId.trim(),
          shippingFee: effectiveShippingFee,
          discount: Number(manualForm.discount) || 0,
          items: orderItems.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        }),
      });
      setOrders((prev) => [res.order, ...prev]);
      setCreateOpen(false);
      setOrderItems([]);
      setManualForm({
        source: 'Facebook',
        customerName: '',
        customerPhone: '',
        customerEmail: '',
        shippingAddress: '',
        area: '',
        city: 'Dhaka',
        postalCode: '',
        notes: '',
        paymentMethod: 'COD',
        paymentStatus: 'Unpaid',
        orderStatus: 'Confirmed',
        paymentNumber: '',
        transactionId: '',
        shippingFee: '',
        discount: '0',
      });
      toast.success(`Order ${res.order.orderNumber} created`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not create order.');
    } finally {
      setCreatingOrder(false);
    }
  };

  const pendingCount = orders.filter((o) => o.orderStatus === 'Pending').length;
  const totalRevenue = orders
    .filter((o) => o.orderStatus !== 'Cancelled')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveView('ecommerce-create-order');
            appNavigate('/create-order');
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Order
        </button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-400 uppercase">Total Orders</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{orders.length}</p>
        </div>
        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-400 uppercase">Pending</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{pendingCount}</p>
        </div>
        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-400 uppercase">Delivered</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {orders.filter((o) => o.orderStatus === 'Delivered').length}
          </p>
        </div>
        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-400 uppercase">Order Revenue</p>
          <p className="mt-1 text-2xl font-bold text-blue-600">{formatCurrency(totalRevenue)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
            placeholder="Search order #, customer, phone..."
            className="h-10 w-full rounded-full border border-slate-200 bg-white pl-10 pr-4 text-xs text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          />
        </div>
        <div className="w-full sm:w-52">
          <AppSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter orders by status"
          >
            <option value="all">All Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </AppSelect>
        </div>
      </div>

      {/* Orders table */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Date</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Payment Status</th>
                <th className="p-4 text-right">Total</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">Loading online orders...</td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-400">
                    <Package className="mx-auto h-8 w-8 text-slate-200 mb-2" />
                    <p className="font-semibold text-slate-500">No online orders found.</p>
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const isUnseen = !seenOrderIds.has(o.id);
                  return (
                  <tr
                    key={o.id}
                    className={
                      isUnseen
                        ? 'bg-blue-50/80 hover:bg-blue-100/60 border-l-4 border-l-blue-600 transition-colors'
                        : 'hover:bg-slate-50/60 transition-colors'
                    }
                  >
                    <td className="p-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span>{o.orderNumber}</span>
                        {isUnseen && (
                          <span className="rounded-full bg-blue-600 px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-white">
                            New
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <p className="font-semibold text-slate-800">{o.customerName}</p>
                      <p className="text-[11px] text-slate-400">{o.customerPhone}</p>
                    </td>
                    <td className="p-4 text-slate-500 whitespace-nowrap">{new Date(o.createdAt).toLocaleDateString()}</td>
                    <td className="p-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <span className="font-medium text-slate-700">{o.paymentMethod}</span>
                        {(o.paymentNumber || o.transactionId) && (
                          <div className="mt-0.5 text-[10px] text-slate-500 space-y-0.5">
                            {o.paymentNumber && <p>From: <span className="font-mono font-semibold text-slate-700">{o.paymentNumber}</span></p>}
                            {o.transactionId && <p>TrxID: <span className="font-mono font-semibold text-slate-700">{o.transactionId}</span></p>}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <PaymentStatusBadge status={o.paymentStatus} />
                    </td>
                    <td className="p-4 text-right font-bold text-slate-900 whitespace-nowrap">{formatCurrency(o.total)}</td>
                    <td className="p-4 min-w-[155px]">
                      <AppSelect
                        value={o.orderStatus}
                        onChange={(e) => updateOrder(o.id, { orderStatus: e.target.value })}
                        aria-label={`Order status for ${o.orderNumber}`}
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </AppSelect>
                    </td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openOrderDetails(o)}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors ${
                          isUnseen
                            ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                            : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                        }`}
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">{selectedOrder.orderNumber}</h4>
                <p className="text-xs text-slate-400">{new Date(selectedOrder.createdAt).toLocaleString()}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1.5">Order Status</label>
                <AppSelect
                  value={selectedOrder.orderStatus}
                  onChange={(e) => updateOrder(selectedOrder.id, { orderStatus: e.target.value })}
                  aria-label="Order Status"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </AppSelect>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1.5">Payment Status</label>
                <AppSelect
                  value={selectedOrder.paymentStatus}
                  onChange={(e) => updateOrder(selectedOrder.id, { paymentStatus: e.target.value })}
                  aria-label="Payment Status"
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </AppSelect>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
              <p className="font-bold text-slate-900">{selectedOrder.customerName}</p>
              <p>{selectedOrder.customerPhone}{selectedOrder.customerEmail ? ` · ${selectedOrder.customerEmail}` : ''}</p>
              <p>{selectedOrder.shippingAddress}, {selectedOrder.area ? `${selectedOrder.area}, ` : ''}{selectedOrder.city} {selectedOrder.postalCode || ''}</p>
              {selectedOrder.notes && <p className="italic text-slate-500 pt-1">Note: {selectedOrder.notes}</p>}
            </div>

            {(selectedOrder.paymentMethod.toUpperCase() !== 'COD' || selectedOrder.paymentNumber || selectedOrder.transactionId) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-amber-900 uppercase tracking-wider text-[11px]">
                    Payment Verification Info ({selectedOrder.paymentMethod})
                  </p>
                  {selectedOrder.paymentStatus !== 'Paid' && (
                    <button
                      type="button"
                      onClick={() => updateOrder(selectedOrder.id, { paymentStatus: 'Paid' })}
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      Verify &amp; Mark Paid
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-slate-700">
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-500 block">Agent Number</span>
                    <span className="font-mono font-bold text-slate-900">{selectedOrder.paymentAgentNumber || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-500 block">Payment Number</span>
                    <span className="font-mono font-bold text-slate-900">{selectedOrder.paymentNumber || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-500 block">Transaction ID</span>
                    <span className="font-mono font-bold text-slate-900">{selectedOrder.transactionId || '—'}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {selectedOrder.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 p-3 text-xs">
                  {item.productImage && (
                    <img src={item.productImage} alt={item.productName} className="h-10 w-10 rounded object-cover bg-slate-100" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{item.productName}</p>
                    <p className="text-slate-500">{item.quantity} × {formatCurrency(item.price)}</p>
                  </div>
                  <span className="font-bold text-slate-900">{formatCurrency(item.subtotal)}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm font-bold text-slate-900">
              <span>Total ({selectedOrder.paymentMethod})</span>
              <span>{formatCurrency(selectedOrder.total)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Create Manual Order Modal (Facebook / WhatsApp / Phone) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">Create Order (Facebook / WhatsApp / Phone)</h4>
                <p className="text-xs text-slate-400">Record an order placed outside the storefront with full customer details</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManualOrder} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Order Source *</label>
                  <select
                    value={manualForm.source}
                    onChange={(e) => setManualForm({ ...manualForm, source: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-blue-500 focus:outline-none"
                  >
                    {ORDER_SOURCES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer Name *</label>
                  <input
                    required
                    value={manualForm.customerName}
                    onChange={(e) => setManualForm({ ...manualForm, customerName: e.target.value })}
                    placeholder="Full name"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    required
                    value={manualForm.customerPhone}
                    onChange={(e) => setManualForm({ ...manualForm, customerPhone: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email (optional)</label>
                  <input
                    type="email"
                    value={manualForm.customerEmail}
                    onChange={(e) => setManualForm({ ...manualForm, customerEmail: e.target.value })}
                    placeholder="customer@example.com"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Street Address *</label>
                  <input
                    required
                    value={manualForm.shippingAddress}
                    onChange={(e) => setManualForm({ ...manualForm, shippingAddress: e.target.value })}
                    placeholder="House, road, apartment"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City *</label>
                  <select
                    value={manualForm.city}
                    onChange={(e) => setManualForm({ ...manualForm, city: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-blue-500 focus:outline-none"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Area / Thana</label>
                  <input
                    value={manualForm.area}
                    onChange={(e) => setManualForm({ ...manualForm, area: e.target.value })}
                    placeholder="e.g. Banani"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Postal Code</label>
                  <input
                    value={manualForm.postalCode}
                    onChange={(e) => setManualForm({ ...manualForm, postalCode: e.target.value })}
                    placeholder="1213"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Product Selector */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <label className="block font-bold text-slate-800">Order Items *</label>
                <div className="flex gap-2">
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-blue-500 focus:outline-none"
                  >
                    {catalogProducts.length === 0 ? (
                      <option value="">No in-stock products available</option>
                    ) : (
                      catalogProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatCurrency(p.price)} · Stock: {p.stock})
                        </option>
                      ))
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={addManualItem}
                    disabled={!selectedProductId}
                    className="h-10 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Add Item
                  </button>
                </div>

                {orderItems.length > 0 && (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                    {orderItems.map((item) => (
                      <div key={item.product.id} className="flex items-center justify-between gap-3 p-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900 truncate">{item.product.name}</p>
                          <p className="text-[11px] text-slate-500">{formatCurrency(item.product.price)}</p>
                        </div>
                        <input
                          type="number"
                          min={1}
                          max={item.product.stock}
                          value={item.quantity}
                          onChange={(e) => {
                            const qty = Math.max(1, Math.min(item.product.stock, Number(e.target.value) || 1));
                            setOrderItems((prev) =>
                              prev.map((i) => (i.product.id === item.product.id ? { ...i, quantity: qty } : i))
                            );
                          }}
                          className="h-8 w-16 rounded border border-slate-300 px-2 text-center text-xs font-semibold"
                        />
                        <span className="w-20 text-right font-bold text-slate-900">
                          {formatCurrency(item.product.price * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setOrderItems((prev) => prev.filter((i) => i.product.id !== item.product.id))
                          }
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
                  <select
                    value={manualForm.paymentMethod}
                    onChange={(e) => setManualForm({ ...manualForm, paymentMethod: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-blue-500 focus:outline-none"
                  >
                    <option value="COD">Cash on Delivery</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Rocket">Rocket</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={manualForm.paymentStatus}
                    onChange={(e) => setManualForm({ ...manualForm, paymentStatus: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-blue-500 focus:outline-none"
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Shipping Fee</label>
                  <input
                    type="number"
                    min={0}
                    value={manualForm.shippingFee}
                    onChange={(e) => setManualForm({ ...manualForm, shippingFee: e.target.value })}
                    placeholder={String(effectiveShippingFee)}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Discount</label>
                  <input
                    type="number"
                    min={0}
                    value={manualForm.discount}
                    onChange={(e) => setManualForm({ ...manualForm, discount: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {manualForm.paymentMethod !== 'COD' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Payment Number</label>
                    <input
                      value={manualForm.paymentNumber}
                      onChange={(e) => setManualForm({ ...manualForm, paymentNumber: e.target.value })}
                      placeholder="01XXXXXXXXX"
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Transaction ID</label>
                    <input
                      value={manualForm.transactionId}
                      onChange={(e) => setManualForm({ ...manualForm, transactionId: e.target.value })}
                      placeholder="TrxID"
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs uppercase focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Order Notes</label>
                <input
                  value={manualForm.notes}
                  onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                  placeholder="Optional delivery or customer notes"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div className="text-xs text-slate-600">
                  Subtotal: <strong className="text-slate-900">{formatCurrency(manualSubtotal)}</strong> · Total:{' '}
                  <strong className="text-sm text-slate-950">{formatCurrency(manualTotal)}</strong>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingOrder || orderItems.length === 0}
                    className="h-10 rounded-lg bg-blue-600 px-5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {creatingOrder ? 'Creating...' : 'Create Order'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── 2. MERGED CUSTOMERS & MESSAGES VIEW ────────────────────────────────────

export const EcommerceCustomersMessagesView: React.FC<{ initialTab?: 'customers' | 'messages' }> = ({
  initialTab = 'customers',
}) => {
  const [activeTab, setActiveTab] = useState<'customers' | 'messages'>(initialTab);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadCustomers = async () => {
    setLoadingCustomers(true);
    try {
      const res = await apiRequest<{ ok: boolean; customers: AdminCustomer[] }>('/api/admin/customers');
      setCustomers(res.customers || []);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load customers.');
    } finally {
      setLoadingCustomers(false);
    }
  };

  const loadMessages = async () => {
    setLoadingMessages(true);
    try {
      const res = await apiRequest<{ ok: boolean; messages: ContactMessage[] }>('/api/admin/messages');
      setMessages(res.messages || []);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    void loadCustomers();
    void loadMessages();
  }, []);

  const updateMessageStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/api/admin/messages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      toast.success(`Marked as ${status}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update message');
    }
  };

  const filteredCustomers = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${c.fullName} ${c.name} ${c.email} ${c.phone || ''}`.toLowerCase().includes(q);
  });

  const filteredMessages = messages.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${m.name} ${m.email} ${m.phone || ''} ${m.subject || ''} ${m.message}`.toLowerCase().includes(q);
  });

  const unreadCount = messages.filter((m) => m.status === 'Unread').length;

  return (
    <div className="space-y-6">
      {/* Search & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={activeTab === 'customers' ? 'Search customers...' : 'Search messages...'}
            className="h-10 w-full rounded-full border border-slate-200 bg-white pl-10 pr-4 text-xs text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (activeTab === 'messages') void loadMessages();
            else void loadCustomers();
          }}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Customers Tab (no Role column) */}
      {activeTab === 'customers' && (
        <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="p-4">Customer</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4">Orders</th>
                  <th className="p-4">Total Spent</th>
                  <th className="p-4">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingCustomers ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-slate-400">Loading customers...</td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-slate-400">
                      <Users className="mx-auto h-8 w-8 text-slate-200 mb-2" />
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">{c.fullName || c.name}</p>
                        <p className="text-[11px] text-slate-400">{c.email}</p>
                      </td>
                      <td className="p-4 text-slate-600">{c.phone || '—'}</td>
                      <td className="p-4 font-bold text-slate-800">{c.orderCount}</td>
                      <td className="p-4 font-bold text-blue-600">{formatCurrency(c.totalSpent)}</td>
                      <td className="p-4 text-slate-500">{new Date(c.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Messages Tab */}
      {activeTab === 'messages' && (
        loadingMessages ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-12 text-center text-xs text-slate-400">
            Loading messages...
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-14 text-center text-slate-400">
            <Mail className="mx-auto h-9 w-9 text-slate-200 mb-2" />
            <p className="text-sm font-semibold text-slate-600">No messages found</p>
            <p className="text-xs mt-1">Customer inquiries from /contact will appear here.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredMessages.map((m) => (
              <div key={m.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{m.subject || 'General Inquiry'}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {m.name} · {m.email}{m.phone ? ` · ${m.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        m.status === 'Unread'
                          ? 'bg-blue-50 text-blue-600 border border-blue-100'
                          : m.status === 'Resolved'
                          ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {m.status}
                    </span>
                    {m.status !== 'Resolved' && (
                      <button
                        type="button"
                        onClick={() => updateMessageStatus(m.id, 'Resolved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{m.message}</p>
                <p className="text-[10px] text-slate-400">{new Date(m.createdAt).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
};

// Backwards-compatible aliases
export const EcommerceCustomersView: React.FC = () => <EcommerceCustomersMessagesView initialTab="customers" />;
export const EcommerceMessagesView: React.FC = () => <EcommerceCustomersMessagesView initialTab="messages" />;

// ─── 3. STOREFRONT CATALOG (HIDDEN FROM SIDEBAR, CODE KEPT) ─────────────────

export const EcommerceProductsView: React.FC = () => {
  const { categories, brands, refreshCatalog } = useStore();
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3 flex items-center gap-2.5 text-xs text-blue-800">
        <ShoppingBag className="h-4 w-4 shrink-0" />
        <span>
          Toggle <Star className="inline h-3.5 w-3.5 text-amber-500" fill="currentColor" /> <b>Featured</b>, set <b>Compare-At Sale Prices</b>, and upload multiple storefront gallery images here.
        </span>
      </div>
      <AdminProductsTab
        categories={categories}
        brands={brands}
        onCatalogChanged={refreshCatalog}
      />
    </div>
  );
};
