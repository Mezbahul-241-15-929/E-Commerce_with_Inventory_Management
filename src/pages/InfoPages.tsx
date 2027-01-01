import React, { useState } from 'react';
import { Clock, Headphones, Loader2, Mail, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiRequest } from '../lib/api';

export const AboutPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => (
  <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-10 animate-fade-in">
    <section className="rounded-2xl bg-slate-950 text-white px-7 py-12 sm:px-12 sm:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">About ISMAIL TRADING</p>
      <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight max-w-2xl leading-tight">
        Authentic electronics and everyday tech, backed by honest service.
      </h1>
      <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
        We curate reliable smartphones, laptops, audio devices, and desk accessories from leading brands—making online shopping straightforward with transparent pricing, fast delivery, and dependable local warranty support.
      </p>
      <button
        type="button"
        onClick={() => onNavigate('/products')}
        className="mt-7 h-11 rounded-lg bg-white px-6 text-sm font-semibold text-slate-950 hover:bg-slate-100"
      >
        Explore Our Store
      </button>
    </section>

    <section className="grid sm:grid-cols-3 gap-5">
      {[
        { icon: ShieldCheck, title: 'Genuine Products', desc: 'Every device is sourced from trusted distributors and checked before dispatch.' },
        { icon: Truck, title: 'Nationwide Delivery', desc: 'Fast shipping inside Dhaka and reliable courier coverage across Bangladesh.' },
        { icon: Headphones, title: 'Responsive Support', desc: 'Real people ready to help with product advice, orders, and warranty claims.' },
      ].map((item) => (
        <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-900">
            <item.icon className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-base font-bold text-slate-950">{item.title}</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
        </div>
      ))}
    </section>
  </div>
);

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSent(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
      toast.success('Message sent! Our team will get back to you soon.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-16 animate-fade-in">
      <div className="text-center max-w-xl mx-auto mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Contact Us</h1>
        <p className="mt-2 text-sm text-slate-500">
          Have a question about an order, product compatibility, or warranty? Reach out to our team.
        </p>
      </div>

      <div className="grid lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
        <aside className="rounded-2xl bg-slate-950 text-white p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold">Store Information</h2>
            <p className="mt-1 text-sm text-slate-400">We reply to most inquiries within a few hours.</p>
          </div>
          <div className="space-y-4 text-sm text-slate-300">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
              <span>House 24, Road 11, Banani, Dhaka 1213, Bangladesh</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-slate-400 shrink-0" />
              <a href="tel:+8801700000000" className="hover:text-white">+880 1700-000000</a>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-slate-400 shrink-0" />
              <a href="mailto:support@ismailtrading.com" className="hover:text-white">support@ismailtrading.com</a>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="h-4 w-4 text-slate-400 shrink-0" />
              <span>Daily, 9:00 AM – 9:00 PM</span>
            </div>
          </div>
        </aside>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-bold text-slate-950">Send a Message</h2>

          {sent && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Thanks for contacting us. Your message has been saved and our team will respond shortly.
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your name"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
              <input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="Order inquiry, warranty, etc."
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message *</label>
            <textarea
              required
              rows={4}
              minLength={10}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="How can we help you?"
              className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Send Message
          </button>
        </form>
      </div>
    </div>
  );
};
