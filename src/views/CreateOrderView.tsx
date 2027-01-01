import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Order, Product } from '../types';
import { apiRequest, calculateShippingFee, formatCurrency } from '../lib/api';
import { useInventory } from '../context/InventoryContext';
import { useStore } from '../context/StoreContext';
import { appNavigate } from '../lib/appNavigate';
import { AppSelect } from '../components/AppSelect';

const ORDER_SOURCES = ['Facebook', 'WhatsApp', 'Phone', 'Instagram', 'Walk-in', 'Other'];
const CITIES = ['Dhaka', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh'];
const PAYMENT_STATUSES = ['Unpaid', 'Payment Checking', 'Paid'];

export const CreateOrderView: React.FC = () => {
  const { categories, setActiveView } = useInventory();
  const { shippingSettings } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');

  const [cartItems, setCartItems] = useState<{ product: Product; quantity: number }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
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

  const loadProducts = () => {
    setLoadingProducts(true);
    apiRequest<{ ok: boolean; products: Product[] }>('/api/admin/products')
      .then((res) => setProducts(res.products || []))
      .catch(() => toast.error('Failed to load products'))
      .finally(() => setLoadingProducts(false));
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status !== 'active') return false;
      if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
      if (!q) return true;
      return `${p.name} ${p.sku}`.toLowerCase().includes(q);
    });
  }, [products, search, selectedCat]);

  const addProductToOrder = (product: Product) => {
    if (product.stock <= 0) {
      toast.error('Product is out of stock');
      return;
    }
    setCartItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.error(`Only ${product.stock} unit(s) available`);
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) =>
        i.product.id === productId
          ? { ...i, quantity: Math.min(i.product.stock, nextQty) }
          : i
      )
    );
  };

  const subtotal = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    [cartItems]
  );

  const shippingFee = useMemo(() => {
    if (form.shippingFee !== '') return Math.max(0, Number(form.shippingFee) || 0);
    return cartItems.length > 0 ? calculateShippingFee(subtotal, shippingSettings) : 0;
  }, [form.shippingFee, form.city, subtotal, cartItems.length, shippingSettings]);

  const discount = Math.max(0, Number(form.discount) || 0);
  const total = Math.max(0, subtotal + shippingFee - discount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) {
      toast.error('Add at least one product to the order');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; order: Order }>('/api/admin/orders', {
        method: 'POST',
        body: JSON.stringify({
          source: form.source,
          customerName: form.customerName.trim(),
          customerPhone: form.customerPhone.trim(),
          customerEmail: form.customerEmail.trim(),
          shippingAddress: form.shippingAddress.trim(),
          area: form.area.trim(),
          city: form.city,
          postalCode: form.postalCode.trim(),
          notes: form.notes.trim(),
          paymentMethod: form.paymentMethod,
          paymentStatus: form.paymentStatus,
          orderStatus: form.orderStatus,
          paymentNumber: form.paymentNumber.trim(),
          transactionId: form.transactionId.trim(),
          shippingFee,
          discount,
          items: cartItems.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        }),
      });
      toast.success(`Order ${res.order.orderNumber} created!`);
      setCartItems([]);
      setForm((prev) => ({
        ...prev,
        customerName: '',
        customerPhone: '',
        customerEmail: '',
        shippingAddress: '',
        area: '',
        postalCode: '',
        notes: '',
        paymentNumber: '',
        transactionId: '',
        shippingFee: '',
        discount: '0',
      }));
      // Refresh stock locally
      setProducts((prev) =>
        prev.map((p) => {
          const ordered = cartItems.find((i) => i.product.id === p.id);
          return ordered ? { ...p, stock: Math.max(0, p.stock - ordered.quantity) } : p;
        })
      );
    } catch (err: any) {
      toast.error(err?.message || 'Could not create order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={loadProducts}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveView('ecommerce-orders');
            appNavigate('/orders');
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          View All Orders
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-5 items-start">
        {/* Left: POS Product Picker */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products by name or SKU..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="w-full sm:w-52">
              <AppSelect
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                aria-label="Filter by category"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </AppSelect>
            </div>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              <Package className="mx-auto h-8 w-8 text-slate-200 mb-2" />
              No matching products found.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[68vh] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const inCart = cartItems.find((i) => i.product.id === p.id);
                const outOfStock = p.stock <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addProductToOrder(p)}
                    className={`group flex flex-col rounded-xl border p-2.5 text-left transition-all ${
                      inCart
                        ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-500/30'
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                    } disabled:opacity-50`}
                  >
                    <div className="relative aspect-[4/3] w-full rounded-lg bg-slate-100 overflow-hidden mb-2">
                      {p.image ? (
                        <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-300">
                          <Package className="h-6 w-6" />
                        </div>
                      )}
                      {inCart && (
                        <span className="absolute right-1.5 top-1.5 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                          ×{inCart.quantity}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2 min-h-[2rem]">{p.name}</p>
                    <div className="mt-auto pt-1.5 flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-blue-600">{formatCurrency(p.price)}</span>
                      <span className={`text-[10px] font-semibold ${outOfStock ? 'text-red-600' : 'text-slate-400'}`}>
                        {outOfStock ? 'Out' : `${p.stock} left`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Order Cart + Customer Info Terminal */}
        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-blue-600" />
              Order Cart ({cartItems.reduce((s, i) => s + i.quantity, 0)})
            </h3>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={() => setCartItems([])}
                className="text-[11px] font-semibold text-red-600 hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          {cartItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
              Click products on the left to add them to this order
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto pr-1">
              {cartItems.map((item) => (
                <div key={item.product.id} className="flex items-center justify-between gap-2.5 py-2.5 text-xs">
                  {item.product.image ? (
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                      <Package className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 truncate">{item.product.name}</p>
                    <p className="text-[11px] text-slate-500">{formatCurrency(item.product.price)}</p>
                  </div>
                  <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, item.quantity - 1)}
                      className="p-1.5 text-slate-600 hover:text-slate-900"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-7 text-center font-bold text-slate-900">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, item.quantity + 1)}
                      className="p-1.5 text-slate-600 hover:text-slate-900"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="w-16 text-right font-bold text-slate-900">
                    {formatCurrency(item.product.price * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.product.id, 0)}
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Customer & Shipping Info */}
          <div className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-slate-500" />
              Customer &amp; Delivery Info
            </p>
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppSelect
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                aria-label="Order Source"
              >
                {ORDER_SOURCES.map((s) => (
                  <option key={s} value={s}>Source: {s}</option>
                ))}
              </AppSelect>
              <input
                required
                value={form.customerPhone}
                onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                placeholder="Phone * (01XXXXXXXXX)"
                className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="Customer Name *"
                className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
              <input
                type="email"
                value={form.customerEmail}
                onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                placeholder="Email (optional)"
                className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
            </div>
            <input
              required
              value={form.shippingAddress}
              onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
              placeholder="Street Address *"
              className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
            />
            <div className="grid grid-cols-3 gap-2 items-center">
              <AppSelect
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                aria-label="City"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </AppSelect>
              <input
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                placeholder="Area"
                className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
              <input
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                placeholder="Postal"
                className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
            </div>
          </div>

          {/* Payment & Totals */}
          <div className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2 items-center">
              <AppSelect
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                aria-label="Payment Method"
              >
                <option value="COD">Cash on Delivery</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
              </AppSelect>
              <AppSelect
                value={form.paymentStatus}
                onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                aria-label="Payment Status"
              >
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </AppSelect>
            </div>

            {form.paymentMethod !== 'COD' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={form.paymentNumber}
                  onChange={(e) => setForm({ ...form, paymentNumber: e.target.value })}
                  placeholder="Payment Number"
                  className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs"
                />
                <input
                  value={form.transactionId}
                  onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                  placeholder="Transaction ID"
                  className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs uppercase"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Shipping Fee</label>
                <input
                  type="number"
                  min={0}
                  value={form.shippingFee}
                  onChange={(e) => setForm({ ...form, shippingFee: e.target.value })}
                  placeholder={String(shippingFee)}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Discount</label>
                <input
                  type="number"
                  min={0}
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
                />
              </div>
            </div>

            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Order notes (optional)"
              className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
            />
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold text-slate-900">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping</span>
              <span className="font-semibold text-slate-900">{formatCurrency(shippingFee)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span className="font-semibold">-{formatCurrency(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-slate-950 pt-1">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cartItems.length === 0}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 shadow-sm"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? 'Creating Order...' : `Create Order · ${formatCurrency(total)}`}
          </button>
        </form>
      </div>
    </div>
  );
};
