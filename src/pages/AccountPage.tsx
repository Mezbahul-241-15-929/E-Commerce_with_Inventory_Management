import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  Edit2,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  MapPin,
  Package,
  Plus,
  Shield,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Order, ShippingAddress } from '../types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatCurrency } from '../lib/api';
import { uploadImageToImgBB } from '../lib/image-upload';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/OrderStatusBadge';

const AVATAR_PRESETS = [
  'from-blue-500 to-indigo-600',
  'from-emerald-400 to-teal-600',
  'from-rose-400 to-pink-600',
  'from-amber-400 to-orange-500',
  'from-violet-500 to-purple-700',
  'from-cyan-500 to-blue-600',
];

interface AccountPageProps {
  path: string;
  onNavigate: (path: string) => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({ path, onNavigate }) => {
  const { user, isLoading, updateProfile, changePassword } = useAuth();
  const { wishlist, addresses: storeAddresses, addressesLoading: storeAddressesLoading, refreshAddresses } = useStore();

  const segments = path.split('/').filter(Boolean);
  const activeTab = segments[1] || 'overview';
  const orderDetailNum = activeTab === 'orders' && segments[2] ? decodeURIComponent(segments[2]) : '';

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [addresses, setAddresses] = useState<ShippingAddress[]>(storeAddresses);
  const [addressesLoading, setAddressesLoading] = useState(storeAddressesLoading);

  // Profile form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState('');
  const [customImage, setCustomImage] = useState('');
  const [hasUnsavedAvatar, setHasUnsavedAvatar] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Password form
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showCurPwd, setShowCurPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  // Address form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addrForm, setAddrForm] = useState({
    fullName: '',
    phone: '',
    street: '',
    area: '',
    city: 'Dhaka',
    postalCode: '',
    isDefault: false,
  });

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      const img = user.image || '';
      setSelectedPreset(img.startsWith('preset:') ? img.replace('preset:', '') : '');
      setCustomImage(img.startsWith('preset:') ? '' : img);
      setHasUnsavedAvatar(false);
    }
  }, [user]);

  useEffect(() => {
    setAddresses(storeAddresses);
    setAddressesLoading(storeAddressesLoading);
  }, [storeAddresses, storeAddressesLoading]);

  useEffect(() => {
    if (!user) return;
    setOrdersLoading(true);
    apiRequest<{ ok: boolean; orders: Order[] }>('/api/orders/my')
      .then((res) => setOrders(res.orders || []))
      .catch(() => {})
      .finally(() => setOrdersLoading(false));
  }, [user]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-28">
        <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-950">Sign in to view your account</h1>
        <p className="mt-2 text-sm text-slate-500">Access your order history, saved addresses, and profile.</p>
        <button
          type="button"
          onClick={() => onNavigate(`/login?redirect=${encodeURIComponent(path)}`)}
          className="mt-6 h-11 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Image file is too large. Please select an image under 8MB.');
      e.target.value = '';
      return;
    }
    setIsUploadingImage(true);
    try {
      const imageURL = await uploadImageToImgBB(file);
      setCustomImage(imageURL);
      setSelectedPreset('');
      setHasUnsavedAvatar(true);
      toast.success('Photo uploaded — click Save Avatar to apply');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to upload profile picture.');
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveAvatar = async () => {
    if (!hasUnsavedAvatar || isUploadingImage) return;
    const finalImage = selectedPreset ? `preset:${selectedPreset}` : customImage;
    setSavingProfile(true);
    try {
      await updateProfile({ fullName: fullName.trim() || user.fullName || 'User', phone: phone.trim(), image: finalImage });
      setHasUnsavedAvatar(false);
      toast.success('Profile avatar updated');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update avatar');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({ fullName: fullName.trim(), phone: phone.trim() });
      toast.success('Profile updated');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await changePassword(curPwd, newPwd);
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
      toast.success('Password updated');
    } catch (err: any) {
      toast.error(err?.message || 'Could not change password');
    } finally {
      setSavingPwd(false);
    }
  };

  const resetAddrForm = () => {
    setAddrForm({ fullName: '', phone: '', street: '', area: '', city: 'Dhaka', postalCode: '', isDefault: false });
    setEditingAddrId(null);
    setShowAddrForm(false);
  };

  const startEditAddress = (addr: ShippingAddress) => {
    setEditingAddrId(addr.id);
    setAddrForm({
      fullName: addr.fullName,
      phone: addr.phone,
      street: addr.street,
      area: addr.area || '',
      city: addr.city || 'Dhaka',
      postalCode: addr.postalCode || '',
      isDefault: addr.isDefault,
    });
    setShowAddrForm(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingAddrId) {
        const res = await apiRequest<{ ok: boolean; address: ShippingAddress }>(`/api/addresses/${editingAddrId}`, {
          method: 'PATCH',
          body: JSON.stringify(addrForm),
        });
        setAddresses((prev) =>
          prev.map((a) => {
            if (a.id === editingAddrId) return res.address;
            return res.address.isDefault ? { ...a, isDefault: false } : a;
          })
        );
        toast.success('Address updated');
      } else {
        const res = await apiRequest<{ ok: boolean; address: ShippingAddress }>('/api/addresses', {
          method: 'POST',
          body: JSON.stringify(addrForm),
        });
        setAddresses((prev) =>
          res.address.isDefault
            ? [res.address, ...prev.map((a) => ({ ...a, isDefault: false }))]
            : [...prev, res.address]
        );
        toast.success('Address saved');
      }
      resetAddrForm();
      void refreshAddresses();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save address');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await apiRequest(`/api/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      void refreshAddresses();
      toast.success('Address removed');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove address');
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await apiRequest(`/api/addresses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isDefault: true }),
      });
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
      void refreshAddresses();
      toast.success('Default address updated');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update address');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      const res = await apiRequest<{ ok: boolean; order: Order }>(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      toast.success('Order cancelled');
    } catch (err: any) {
      toast.error(err?.message || 'Could not cancel order');
    }
  };

  const navItems = [
    { id: 'overview', label: 'Overview', path: '/account', icon: UserIcon },
    { id: 'orders', label: 'Order History', path: '/account/orders', icon: Package },
    { id: 'addresses', label: 'Saved Addresses', path: '/account/addresses', icon: MapPin },
    { id: 'profile', label: 'Profile & Security', path: '/account/profile', icon: UserIcon },
  ];

  const selectedOrder = orderDetailNum
    ? orders.find((o) => o.orderNumber.toLowerCase() === orderDetailNum.toLowerCase() || o.id === orderDetailNum)
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fade-in">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 mb-6">My Account</h1>

      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
        <aside className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="border-b border-slate-100 px-3 py-3 mb-2">
            <p className="text-sm font-bold text-slate-900 truncate">{user.fullName || user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 min-w-0">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-950">Welcome back, {(user.fullName || 'there').split(' ')[0]}</h2>
                <p className="mt-1 text-sm text-slate-500">Manage your orders, shipping addresses, and account details.</p>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('/account/orders')}
                  className="rounded-xl border border-slate-200 p-5 text-left hover:border-slate-400 transition-colors"
                >
                  <Package className="h-5 w-5 text-slate-700" />
                  <p className="mt-3 text-2xl font-bold text-slate-950">{orders.length}</p>
                  <p className="text-xs text-slate-500">Total Orders</p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/account/addresses')}
                  className="rounded-xl border border-slate-200 p-5 text-left hover:border-slate-400 transition-colors"
                >
                  <MapPin className="h-5 w-5 text-slate-700" />
                  <p className="mt-3 text-2xl font-bold text-slate-950">{addresses.length}</p>
                  <p className="text-xs text-slate-500">Saved Addresses</p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/wishlist')}
                  className="rounded-xl border border-slate-200 p-5 text-left hover:border-slate-400 transition-colors"
                >
                  <Heart className="h-5 w-5 text-slate-700" />
                  <p className="mt-3 text-2xl font-bold text-slate-950">{wishlist.length}</p>
                  <p className="text-xs text-slate-500">Wishlist Items</p>
                </button>
              </div>

              {orders.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Order</h3>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/account/orders/${encodeURIComponent(orders[0].orderNumber)}`)}
                    className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 text-left hover:border-slate-400 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-950">{orders[0].orderNumber}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {new Date(orders[0].createdAt).toLocaleDateString()} · {orders[0].items.length} item(s)
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-950">{formatCurrency(orders[0].total)}</p>
                      <div className="mt-1">
                        <OrderStatusBadge status={orders[0].orderStatus} />
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            orderDetailNum ? (
              selectedOrder ? (
                <div className="space-y-6">
                  <button
                    type="button"
                    onClick={() => onNavigate('/account/orders')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Orders
                  </button>

                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-950">{selectedOrder.orderNumber}</h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Placed on {new Date(selectedOrder.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <OrderStatusBadge status={selectedOrder.orderStatus} />
                      <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 text-sm">
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-semibold text-slate-500 mb-1">Shipping To</p>
                      <p className="font-semibold text-slate-900">{selectedOrder.customerName}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{selectedOrder.customerPhone}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {selectedOrder.shippingAddress}, {selectedOrder.area ? `${selectedOrder.area}, ` : ''}{selectedOrder.city}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-semibold text-slate-500 mb-1">Payment Summary</p>
                      <p className="text-xs text-slate-600">Method: <span className="font-semibold text-slate-900">{selectedOrder.paymentMethod}</span></p>
                      <p className="text-xs text-slate-600 mt-1">Subtotal: {formatCurrency(selectedOrder.subtotal)}</p>
                      <p className="text-xs text-slate-600 mt-0.5">Shipping: {selectedOrder.shippingFee === 0 ? 'Free' : formatCurrency(selectedOrder.shippingFee)}</p>
                      <p className="text-sm font-bold text-slate-950 mt-2">Total: {formatCurrency(selectedOrder.total)}</p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {selectedOrder.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 p-3.5">
                        {item.productImage && (
                          <img src={item.productImage} alt={item.productName} className="h-12 w-12 rounded-md object-cover bg-slate-100" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{item.productName}</p>
                          <p className="text-xs text-slate-500">{item.quantity} × {formatCurrency(item.price)}</p>
                        </div>
                        <span className="text-sm font-semibold text-slate-900">{formatCurrency(item.subtotal)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/track-order?order=${encodeURIComponent(selectedOrder.orderNumber)}`)}
                      className="h-10 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Track Delivery Status
                    </button>
                    {selectedOrder.orderStatus === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(selectedOrder.id)}
                        className="h-10 rounded-lg border border-red-200 px-4 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center">
                  <p className="text-sm text-slate-500">Order not found.</p>
                </div>
              )
            ) : (
              <div>
                <h2 className="text-xl font-bold text-slate-950 mb-5">Order History</h2>
                {ordersLoading ? (
                  <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
                ) : orders.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 py-14 text-center">
                    <Package className="mx-auto h-9 w-9 text-slate-300" />
                    <p className="mt-3 text-sm font-semibold text-slate-900">No orders yet</p>
                    <button
                      type="button"
                      onClick={() => onNavigate('/products')}
                      className="mt-4 h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white"
                    >
                      Start Shopping
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map((order) => (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => onNavigate(`/account/orders/${encodeURIComponent(order.orderNumber)}`)}
                        className="flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 text-left hover:border-slate-400 transition-colors"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-950">{order.orderNumber}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {new Date(order.createdAt).toLocaleDateString()} · {order.items.length} item(s) · {order.paymentMethod}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-slate-950">{formatCurrency(order.total)}</p>
                          <div className="mt-1 flex items-center justify-end gap-1.5 flex-wrap">
                            <PaymentStatusBadge status={order.paymentStatus} />
                            <OrderStatusBadge status={order.orderStatus} />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {activeTab === 'addresses' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-slate-950">Saved Addresses</h2>
                <button
                  type="button"
                  onClick={() => {
                    if (showAddrForm) {
                      resetAddrForm();
                    } else {
                      setEditingAddrId(null);
                      setAddrForm({ fullName: '', phone: '', street: '', area: '', city: 'Dhaka', postalCode: '', isDefault: false });
                      setShowAddrForm(true);
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Address
                </button>
              </div>

              {showAddrForm && (
                <form onSubmit={handleSaveAddress} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      {editingAddrId ? 'Edit Shipping Address' : 'Add New Shipping Address'}
                    </h3>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      required
                      placeholder="Recipient full name"
                      value={addrForm.fullName}
                      onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      placeholder="Phone number"
                      value={addrForm.phone}
                      onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                  <input
                    required
                    placeholder="Street address"
                    value={addrForm.street}
                    onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      placeholder="Area / Thana"
                      value={addrForm.area}
                      onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      placeholder="City"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      placeholder="Postal code"
                      value={addrForm.postalCode}
                      onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={addrForm.isDefault}
                      onChange={(e) => setAddrForm({ ...addrForm, isDefault: e.target.checked })}
                    />
                    Set as default shipping address
                  </label>
                  <div className="flex gap-2">
                    <button type="submit" className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white">
                      {editingAddrId ? 'Update Address' : 'Save Address'}
                    </button>
                    <button
                      type="button"
                      onClick={resetAddrForm}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {addressesLoading ? (
                <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
              ) : addresses.length === 0 ? (
                <p className="text-sm text-slate-500">No shipping addresses saved yet.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div key={addr.id} className="rounded-xl border border-slate-200 p-4 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">{addr.fullName}</p>
                        {addr.isDefault && (
                          <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{addr.phone}</p>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        {addr.street}{addr.area ? `, ${addr.area}` : ''}, {addr.city} {addr.postalCode}
                      </p>
                      <div className="mt-auto pt-3 flex items-center gap-3">
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(addr.id)}
                            className="text-xs font-semibold text-blue-700 hover:underline"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditAddress(addr)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-950 hover:underline"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-8">
              {/* Avatar & Account Summary */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="relative h-20 w-20 shrink-0">
                  {customImage ? (
                    <img
                      src={customImage}
                      alt={user.fullName || 'Profile'}
                      className="h-20 w-20 rounded-2xl object-cover border border-slate-200 shadow-sm"
                    />
                  ) : (
                    <div
                      className={`flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${
                        selectedPreset || AVATAR_PRESETS[0]
                      } text-2xl font-extrabold text-white shadow-sm`}
                    >
                      {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingImage}
                    className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow hover:bg-slate-50"
                    title="Upload profile picture"
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-950 truncate">{user.fullName || user.name}</h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      <Shield className="h-3 w-3" />
                      {user.role || 'Customer'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setSelectedPreset(preset);
                          setCustomImage('');
                          setHasUnsavedAvatar(true);
                        }}
                        className={`h-6 w-6 rounded-full bg-gradient-to-br ${preset} flex items-center justify-center transition-transform hover:scale-110 ${
                          selectedPreset === preset && !customImage ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                        }`}
                        aria-label="Select avatar color"
                      >
                        {selectedPreset === preset && !customImage && <Check className="h-3 w-3 text-white" />}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingImage}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Upload className="h-3 w-3" />
                      {isUploadingImage ? 'Uploading...' : 'Upload Photo'}
                    </button>
                    {hasUnsavedAvatar && (
                      <button
                        type="button"
                        onClick={handleSaveAvatar}
                        disabled={savingProfile || isUploadingImage}
                        className="rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-blue-700"
                      >
                        Save Avatar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-lg">
                <h2 className="text-xl font-bold text-slate-950">Profile Details</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
                  <input
                    readOnly
                    value={user.email}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="h-10 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </form>

              <form onSubmit={handleChangePassword} className="space-y-4 max-w-lg border-t border-slate-100 pt-7">
                <h2 className="text-lg font-bold text-slate-950">Change Password</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Current Password</label>
                  <div className="relative">
                    <input
                      type={showCurPwd ? 'text' : 'password'}
                      required
                      value={curPwd}
                      onChange={(e) => setCurPwd(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 pr-10 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle current password visibility"
                    >
                      {showCurPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password</label>
                  <div className="relative">
                    <input
                      type={showNewPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 pr-10 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle new password visibility"
                    >
                      {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm New Password</label>
                  <div className="relative">
                    <input
                      type={showConfirmPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 pr-10 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle confirm password visibility"
                    >
                      {showConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="h-10 rounded-lg border border-slate-900 px-5 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                >
                  {savingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
