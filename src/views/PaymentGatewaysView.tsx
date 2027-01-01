import React, { useEffect, useState } from 'react';
import {
  Edit2,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PaymentGateway, ShippingSettings } from '../types';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';

interface GatewayFormState {
  code: string;
  name: string;
  agentNumber: string;
  description: string;
  sortOrder: number;
  enabled: boolean;
}

const EMPTY_FORM: GatewayFormState = {
  code: '',
  name: '',
  agentNumber: '',
  description: '',
  sortOrder: 0,
  enabled: true,
};

const PRESETS: { label: string; code: string; name: string; description: string }[] = [
  { label: 'Cash on Delivery', code: 'COD', name: 'Cash on Delivery', description: 'Pay in cash when your order arrives' },
  { label: 'bKash', code: 'bKash', name: 'bKash', description: 'Send money to our bKash Agent number and enter your payment info' },
  { label: 'Nagad', code: 'Nagad', name: 'Nagad', description: 'Send money to our Nagad Agent number and enter your payment info' },
  { label: 'Rocket', code: 'Rocket', name: 'Rocket', description: 'Send money to our Rocket Agent number and enter your payment info' },
];

const shippingSettingsErrorMessage = (error: any) =>
  error?.status === 404
    ? 'Shipping settings API is unavailable. Restart the API server or deploy the updated backend.'
    : error?.message || 'Failed to save shipping settings.';

export const PaymentGatewaysView: React.FC = () => {
  const { refreshPaymentGateways, refreshShippingSettings } = useStore();
  const [gateways, setGateways] = useState<PaymentGateway[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>({
    id: 'default',
    shippingFee: 80,
  });
  const [shippingSaving, setShippingSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGateway, setEditingGateway] = useState<PaymentGateway | null>(null);
  const [form, setForm] = useState<GatewayFormState>(EMPTY_FORM);

  const loadGateways = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; gateways: PaymentGateway[] }>('/api/admin/payment-gateways');
      setGateways(res.gateways || []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load payment gateways.');
    } finally {
      setLoading(false);
    }
  };

  const loadShippingSettings = async () => {
    try {
      const res = await apiRequest<{ ok: boolean; settings: ShippingSettings }>('/api/admin/shipping-settings');
      setShippingSettings(res.settings);
    } catch (err) {
      console.error('Failed to load shipping settings:', err);
    }
  };

  useEffect(() => {
    void loadGateways();
    void loadShippingSettings();
  }, []);

  const handleSaveShippingSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    setShippingSaving(true);
    try {
      const res = await apiRequest<{ ok: boolean; settings: ShippingSettings }>('/api/admin/shipping-settings', {
        method: 'PUT',
        body: JSON.stringify({
          shippingFee: Number(shippingSettings.shippingFee),
        }),
      });
      setShippingSettings(res.settings);
      await refreshShippingSettings();
      toast.success('Shipping settings saved');
    } catch (err: any) {
      toast.error(shippingSettingsErrorMessage(err));
    } finally {
      setShippingSaving(false);
    }
  };

  const openCreateModal = () => {
    setEditingGateway(null);
    setForm({ ...EMPTY_FORM, sortOrder: gateways.length + 1 });
    setModalOpen(true);
  };

  const openEditModal = (gw: PaymentGateway) => {
    setEditingGateway(gw);
    setForm({
      code: gw.code,
      name: gw.name,
      agentNumber: gw.agentNumber || '',
      description: gw.description || '',
      sortOrder: gw.sortOrder ?? 0,
      enabled: gw.enabled,
    });
    setModalOpen(true);
  };

  const handleToggleEnabled = async (gw: PaymentGateway) => {
    try {
      const res = await apiRequest<{ ok: boolean; gateway: PaymentGateway }>(`/api/admin/payment-gateways/${gw.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !gw.enabled }),
      });
      setGateways((prev) => prev.map((g) => (g.id === gw.id ? res.gateway : g)));
      void refreshPaymentGateways();
      toast.success(`${res.gateway.name} ${res.gateway.enabled ? 'enabled' : 'disabled'}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update status');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      toast.error('Gateway code and name are required.');
      return;
    }
    setSaving(true);
    try {
      if (editingGateway) {
        const res = await apiRequest<{ ok: boolean; gateway: PaymentGateway }>(
          `/api/admin/payment-gateways/${editingGateway.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              code: form.code.trim(),
              name: form.name.trim(),
              agentNumber: form.agentNumber.trim(),
              description: form.description.trim(),
              sortOrder: Number(form.sortOrder) || 0,
              enabled: form.enabled,
            }),
          }
        );
        setGateways((prev) => prev.map((g) => (g.id === editingGateway.id ? res.gateway : g)));
        toast.success('Payment gateway updated');
      } else {
        const res = await apiRequest<{ ok: boolean; gateway: PaymentGateway }>('/api/admin/payment-gateways', {
          method: 'POST',
          body: JSON.stringify({
            code: form.code.trim(),
            name: form.name.trim(),
            agentNumber: form.agentNumber.trim(),
            description: form.description.trim(),
            sortOrder: Number(form.sortOrder) || 0,
            enabled: form.enabled,
          }),
        });
        setGateways((prev) => [...prev, res.gateway].sort((a, b) => a.sortOrder - b.sortOrder));
        toast.success('Payment gateway added');
      }
      setModalOpen(false);
      void refreshPaymentGateways();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save payment gateway');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (gw: PaymentGateway) => {
    if (!window.confirm(`Delete "${gw.name}" payment option?`)) return;
    try {
      await apiRequest(`/api/admin/payment-gateways/${gw.id}`, { method: 'DELETE' });
      setGateways((prev) => prev.filter((g) => g.id !== gw.id));
      void refreshPaymentGateways();
      toast.success('Payment gateway deleted');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete payment gateway');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={loadGateways}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Gateway
        </button>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-slate-100 bg-white" />
          ))}
        </div>
      ) : gateways.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
          No payment gateways configured yet. Click "Add Gateway" to create one.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {gateways.map((gw) => {
            const isCod = gw.code.toUpperCase() === 'COD';
            const IconComp = isCod ? Truck : Smartphone;
            return (
              <div
                key={gw.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition-all ${
                  gw.enabled ? 'border-slate-200' : 'border-slate-200/70 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        gw.enabled ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <IconComp className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{gw.name}</h4>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {gw.code}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{gw.description || 'No description'}</p>
                    </div>
                  </div>

                  {/* On/Off Toggle */}
                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(gw)}
                    role="switch"
                    aria-checked={gw.enabled}
                    aria-label={`Toggle ${gw.name}`}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      gw.enabled ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        gw.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs">
                  <div>
                    {!isCod ? (
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400 font-medium">Agent Number:</span>
                        <span className="font-mono font-bold text-slate-800">
                          {gw.agentNumber || 'Not set'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium">Offline cash payment on delivery</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        gw.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {gw.enabled ? 'ON' : 'OFF'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditModal(gw)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit2 className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(gw)}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Delete ${gw.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <h3 className="text-sm font-bold text-slate-900">Shipping Cost Settings</h3>
          <p className="mt-1 text-xs text-slate-500">
            This flat delivery fee is shown in the cart and checkout and applied when orders are placed.
          </p>
        </div>
        <form onSubmit={handleSaveShippingSettings} className="space-y-4">
          <label className="block max-w-sm text-xs font-semibold text-slate-700">
            Shipping fee (৳)
            <input
              type="number"
              min={0}
              max={1000000}
              required
              value={shippingSettings.shippingFee}
              onChange={(event) => setShippingSettings((current) => ({ ...current, shippingFee: Number(event.target.value) }))}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </label>
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={shippingSaving}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {shippingSaving ? 'Saving...' : 'Save Shipping Settings'}
            </button>
          </div>
        </form>
      </section>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">
                {editingGateway ? `Edit ${editingGateway.name}` : 'Add Payment Gateway'}
              </h4>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!editingGateway && (
              <div>
                <p className="text-[11px] font-semibold text-slate-500 mb-2">Quick Fill Preset</p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          code: p.code,
                          name: p.name,
                          description: p.description,
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Display Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. bKash"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gateway Code *</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="e.g. bKash / COD"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Agent / Merchant Number <span className="font-normal text-slate-400">(for bKash / Nagad / Rocket)</span>
                </label>
                <input
                  value={form.agentNumber}
                  onChange={(e) => setForm({ ...form, agentNumber: e.target.value })}
                  placeholder="e.g. 017XXXXXXXX"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short instruction shown at checkout"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 items-center pt-1">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sort Order</label>
                  <input
                    type="number"
                    min={0}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <label className="flex items-center gap-2.5 pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.enabled}
                    onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span className="font-semibold text-slate-700">Enabled (Show on Checkout)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingGateway ? 'Save Changes' : 'Add Gateway'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
