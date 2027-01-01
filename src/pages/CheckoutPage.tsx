import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  MapPin,
  ShieldCheck,
  Smartphone,
  Truck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Order, PaymentGateway, ShippingAddress } from '../types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { apiRequest, calculateShippingFee, formatCurrency } from '../lib/api';

interface CheckoutPageProps {
  onNavigate: (path: string) => void;
}

const CITIES = ['Dhaka', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh'];

const FALLBACK_GATEWAYS: PaymentGateway[] = [
  { id: 'cod', code: 'COD', name: 'Cash on Delivery', description: 'Pay in cash when your order arrives', agentNumber: '', enabled: true, sortOrder: 1 },
  { id: 'bkash', code: 'bKash', name: 'bKash', description: 'Send money to our bKash Agent number', agentNumber: '', enabled: true, sortOrder: 2 },
  { id: 'nagad', code: 'Nagad', name: 'Nagad', description: 'Send money to our Nagad Agent number', agentNumber: '', enabled: true, sortOrder: 3 },
  { id: 'rocket', code: 'Rocket', name: 'Rocket', description: 'Send money to our Rocket Agent number', agentNumber: '', enabled: true, sortOrder: 4 },
];

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { cart, cartSubtotal, clearCart, addresses: savedAddresses, paymentGateways, shippingSettings } = useStore();

  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [copiedAgent, setCopiedAgent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const availableGateways = useMemo(() => {
    const enabled = paymentGateways.filter((g) => g.enabled);
    return enabled.length > 0 ? enabled : FALLBACK_GATEWAYS;
  }, [paymentGateways]);

  const [form, setForm] = useState(() => {
    const def = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
    return {
      customerName: def?.fullName || user?.fullName || '',
      customerEmail: user?.email || '',
      customerPhone: def?.phone || user?.phone || '',
      shippingAddress: def?.street || '',
      area: def?.area || '',
      city: def?.city || 'Dhaka',
      postalCode: def?.postalCode || '',
      notes: '',
      paymentMethod: 'COD',
      paymentNumber: '',
      transactionId: '',
    };
  });

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || user.fullName || '',
        customerEmail: prev.customerEmail || user.email || '',
        customerPhone: prev.customerPhone || user.phone || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (savedAddresses.length > 0 && !selectedAddressId) {
      const def = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      if (def) {
        setSelectedAddressId(def.id);
        setForm((prev) => ({
          ...prev,
          customerName: def.fullName,
          customerPhone: def.phone,
          shippingAddress: def.street,
          area: def.area || '',
          city: def.city || 'Dhaka',
          postalCode: def.postalCode || '',
        }));
      }
    }
  }, [savedAddresses, selectedAddressId]);

  useEffect(() => {
    if (availableGateways.length > 0 && !availableGateways.some((g) => g.code === form.paymentMethod)) {
      setForm((prev) => ({ ...prev, paymentMethod: availableGateways[0].code }));
    }
  }, [availableGateways, form.paymentMethod]);

  const applyAddress = (addr: ShippingAddress) => {
    setSelectedAddressId(addr.id);
    setForm((prev) => ({
      ...prev,
      customerName: addr.fullName,
      customerPhone: addr.phone,
      shippingAddress: addr.street,
      area: addr.area || '',
      city: addr.city || 'Dhaka',
      postalCode: addr.postalCode || '',
    }));
  };

  const selectedGateway = useMemo(
    () => availableGateways.find((g) => g.code === form.paymentMethod) || availableGateways[0],
    [availableGateways, form.paymentMethod]
  );

  const isCod = form.paymentMethod.toUpperCase() === 'COD';

  const handleCopyAgent = async (num: string) => {
    if (!num) return;
    try {
      await navigator.clipboard.writeText(num);
      setCopiedAgent(true);
      toast.success('Agent number copied');
      setTimeout(() => setCopiedAgent(false), 1800);
    } catch {
      toast.error('Could not copy number');
    }
  };

  const shippingFee = calculateShippingFee(cartSubtotal, shippingSettings);
  const total = cartSubtotal + shippingFee;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (cart.length === 0) {
      setError('Your cart is empty.');
      return;
    }
    if (!isCod) {
      if (!form.paymentNumber.trim() || form.paymentNumber.trim().length < 6) {
        setError(`Please enter your ${selectedGateway?.name || form.paymentMethod} payment number.`);
        return;
      }
      if (!form.transactionId.trim() || form.transactionId.trim().length < 3) {
        setError(`Please enter the ${selectedGateway?.name || form.paymentMethod} Transaction ID.`);
        return;
      }
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: form.customerName.trim(),
          customerEmail: form.customerEmail.trim(),
          customerPhone: form.customerPhone.trim(),
          shippingAddress: form.shippingAddress.trim(),
          area: form.area.trim(),
          city: form.city.trim(),
          postalCode: form.postalCode.trim(),
          notes: form.notes.trim(),
          paymentMethod: form.paymentMethod,
          paymentNumber: isCod ? '' : form.paymentNumber.trim(),
          transactionId: isCod ? '' : form.transactionId.trim(),
          paymentAgentNumber: isCod ? '' : (selectedGateway?.agentNumber || ''),
          items: cart.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        }),
      });
      await clearCart();
      toast.success('Order placed successfully!');
      onNavigate(`/order-confirmation/${encodeURIComponent(res.order.orderNumber)}`);
    } catch (err: any) {
      setError(err?.message || 'Could not place your order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-500">Add products before proceeding to checkout.</p>
        <button
          type="button"
          onClick={() => onNavigate('/products')}
          className="mt-6 h-11 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Browse Products
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-fade-in">
      <button
        type="button"
        onClick={() => onNavigate('/cart')}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Cart
      </button>

      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 mb-6">Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
        <div className="space-y-6">
          {/* Saved addresses quick pick */}
          {savedAddresses.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-slate-500" />
                Saved Addresses
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {savedAddresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applyAddress(addr)}
                      className={`rounded-xl border p-3.5 text-left transition-all ${
                        isSelected
                          ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                          : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900">{addr.fullName}</p>
                        {addr.isDefault && (
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{addr.phone}</p>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {addr.street}, {addr.area ? `${addr.area}, ` : ''}{addr.city}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Shipping information */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Shipping Information</h2>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name *</label>
                <input
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  placeholder="Recipient full name"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number *</label>
                <input
                  required
                  type="tel"
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  placeholder="01XXXXXXXXX"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address <span className="font-normal text-slate-400">(optional, for order updates)</span>
              </label>
              <input
                type="email"
                value={form.customerEmail}
                onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                placeholder="you@example.com"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Street Address *</label>
              <textarea
                required
                rows={2}
                value={form.shippingAddress}
                onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                placeholder="House, road, apartment, or landmark"
                className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">City *</label>
                <select
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-slate-900 focus:outline-none"
                >
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Area / Thana</label>
                <input
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  placeholder="e.g. Banani"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Postal Code</label>
                <input
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  placeholder="1213"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Delivery Notes</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Any special delivery instructions (optional)"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </section>

          {/* Payment method */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Payment Method</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose Cash on Delivery or pay via Mobile Banking and submit your Transaction ID for verification.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {availableGateways.map((opt) => {
                const active = form.paymentMethod === opt.code;
                const IconComp = opt.code.toUpperCase() === 'COD' ? Truck : Smartphone;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setForm({ ...form, paymentMethod: opt.code })}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                      active
                        ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <IconComp className="h-5 w-5 text-slate-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{opt.name}</p>
                      {opt.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{opt.description}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {!isCod && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/70 pb-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                      {selectedGateway?.name} Payment Instructions
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Send <span className="font-bold text-slate-900">{formatCurrency(total)}</span> to the {selectedGateway?.name} Agent number below, then enter your Payment Number &amp; Transaction ID.
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-blue-200 bg-white px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {selectedGateway?.name} Agent Number
                    </p>
                    <p className="text-base font-extrabold text-slate-900 tracking-wide mt-0.5">
                      {selectedGateway?.agentNumber || 'Not configured yet (contact support)'}
                    </p>
                  </div>
                  {selectedGateway?.agentNumber && (
                    <button
                      type="button"
                      onClick={() => handleCopyAgent(selectedGateway.agentNumber)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedAgent ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedAgent ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Your {selectedGateway?.name} Payment Number *
                    </label>
                    <input
                      required
                      type="tel"
                      value={form.paymentNumber}
                      onChange={(e) => setForm({ ...form, paymentNumber: e.target.value })}
                      placeholder="01XXXXXXXXX"
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {selectedGateway?.name} Transaction ID *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.transactionId}
                      onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                      placeholder="e.g. 8N7A6B5C4D"
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm uppercase focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-32 space-y-4">
          <h2 className="text-lg font-bold text-slate-950">Order Summary</h2>

          <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <li key={item.productId} className="flex items-center gap-3 py-3 first:pt-0">
                <div className="relative h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden">
                  <img src={item.product.image} alt={item.product.name} className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 line-clamp-2">{item.product.name}</p>
                  <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
                </div>
                <span className="text-xs font-bold text-slate-900 shrink-0">
                  {formatCurrency(item.product.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="space-y-2.5 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold text-slate-900">{formatCurrency(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping</span>
              <span className="font-semibold text-slate-900">
                {shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}
              </span>
            </div>
          </div>

          <div className="flex items-baseline justify-between border-t border-slate-100 pt-4">
            <span className="text-sm font-semibold text-slate-900">Total</span>
            <span className="text-2xl font-extrabold text-slate-950">{formatCurrency(total)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Placing Order...
              </>
            ) : (
              `Place Order · ${formatCurrency(total)}`
            )}
          </button>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Your order is saved securely in our system</span>
          </div>
        </aside>
      </form>
    </div>
  );
};
