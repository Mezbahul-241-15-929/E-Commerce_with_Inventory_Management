import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Truck,
  ShieldCheck,
  RotateCcw,
  Headphones,
} from 'lucide-react';
import { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatCurrency } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/ProductSkeleton';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

const HERO_SLIDES = [
  {
    kicker: 'New Season Collection',
    title: 'Everyday tech, built to last.',
    description:
      'Shop genuine smartphones, laptops, and audio gear backed by official warranty and fast nationwide delivery.',
    ctaLabel: 'Shop Collection',
    ctaPath: '/products',
    secondaryLabel: 'Browse Categories',
    secondaryPath: '/categories',
    image:
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1400&q=85',
  },
  {
    kicker: 'Audio Essentials',
    title: 'Pure sound. Zero distraction.',
    description:
      'Discover noise-cancelling headphones, AirPods, and portable speakers from Sony, Apple, and JBL.',
    ctaLabel: 'Explore Audio',
    ctaPath: '/categories/audio-headphones',
    secondaryLabel: 'View Best Sellers',
    secondaryPath: '/products?bestSeller=true',
    image:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1400&q=85',
  },
  {
    kicker: 'Desk & Accessories',
    title: 'Upgrade how you work.',
    description:
      'Ergonomic mice, wireless keyboards, GaN fast chargers, and compact USB-C hubs ready to ship today.',
    ctaLabel: 'Shop Accessories',
    ctaPath: '/categories/accessories',
    secondaryLabel: 'Shop Deals',
    secondaryPath: '/products?onSale=true',
    image:
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1400&q=85',
  },
];

const FAQS = [
  {
    q: 'What payment methods do you accept?',
    a: 'We accept Cash on Delivery nationwide, as well as bKash, Nagad, and card payments (manual confirmation) during checkout.',
  },
  {
    q: 'How long does delivery take and what are the charges?',
    a: 'Orders inside Dhaka are delivered within 1–2 business days (৳80). Outside Dhaka takes 2–4 business days (৳130). Delivery is free on orders over ৳5,000.',
  },
  {
    q: 'Are all products genuine and covered by warranty?',
    a: 'Yes. Every product is sourced through authorized channels and checked before dispatch. Official warranty details are listed on each product page.',
  },
  {
    q: 'How can I track my order?',
    a: 'Use the Track Order page and enter the order number shown on your confirmation receipt (for example, ORD-2026-1001).',
  },
  {
    q: 'What is your return policy?',
    a: 'Unopened items in original packaging may be returned or exchanged within 7 days of delivery. Contact our support team with your order number to start a return.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { categories, brands, shippingSettings } = useStore();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [featRes, bestRes] = await Promise.all([
          apiRequest<{ ok: boolean; products: Product[] }>('/api/products?featured=true&limit=8'),
          apiRequest<{ ok: boolean; products: Product[] }>('/api/products?bestSeller=true&limit=8'),
        ]);
        if (active) {
          setFeatured(featRes.products || []);
          setBestSellers(bestRes.products || []);
        }
      } catch (err) {
        console.error('Home load error:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];

  return (
    <div className="animate-fade-in">
      {/* Hero section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-8 sm:pt-7">
        <div className="relative overflow-hidden rounded-2xl bg-slate-100 border border-slate-200">
          <div className="grid lg:grid-cols-12 min-h-[380px] sm:min-h-[430px] lg:min-h-[470px]">
            <div className="lg:col-span-6 flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-14 bg-white">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700">
                {currentSlide.kicker}
              </p>
              <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-950 leading-[1.08]">
                {currentSlide.title}
              </h1>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 max-w-md">
                {currentSlide.description}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(currentSlide.ctaPath)}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
                >
                  <span>{currentSlide.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(currentSlide.secondaryPath)}
                  className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  {currentSlide.secondaryLabel}
                </button>
              </div>
            </div>

            <div className="relative lg:col-span-6 min-h-[240px] lg:min-h-full bg-slate-200 overflow-hidden">
              <img
                key={currentSlide.image}
                src={currentSlide.image}
                alt={currentSlide.title}
                className="h-full w-full object-cover transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/20 via-transparent to-transparent lg:bg-gradient-to-r lg:from-white/10 lg:to-transparent" />
            </div>
          </div>

          {/* Slide controls */}
          <button
            type="button"
            onClick={() => setSlideIdx((slideIdx - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
            className="absolute left-3 top-1/2 -translate-y-1/2 hidden sm:flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 border border-slate-200 shadow-sm hover:bg-white"
            aria-label="Previous slide"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx((slideIdx + 1) % HERO_SLIDES.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-800 border border-slate-200 shadow-sm hover:bg-white"
            aria-label="Next slide"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  slideIdx === idx ? 'w-6 bg-slate-900' : 'w-2 bg-slate-400/70 hover:bg-slate-600'
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Value propositions */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { icon: Truck, title: 'Fast Delivery', desc: '1–2 days in Dhaka, nationwide shipping' },
            { icon: ShieldCheck, title: 'Genuine Warranty', desc: '100% authentic sealed products' },
            { icon: RotateCcw, title: '7-Day Returns', desc: 'Simple exchange and return policy' },
            { icon: Headphones, title: 'Customer Support', desc: 'Daily assistance 9 AM – 9 PM' },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-900">
                <item.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 leading-snug">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Shop by Category */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
              Shop by Category
            </h2>
            <p className="mt-1 text-sm text-slate-500">Find the right gear for work, travel, and home.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/categories')}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-900 hover:text-blue-700"
          >
            <span>All categories</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {categories.slice(0, 6).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate(`/categories/${encodeURIComponent(cat.slug || cat.id)}`)}
              className="group rounded-xl border border-slate-200 bg-white overflow-hidden text-left transition-all hover:border-slate-300 hover:shadow-md"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                {cat.image ? (
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full bg-slate-100" />
                )}
              </div>
              <div className="p-3">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate group-hover:text-blue-700">
                  {cat.name}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">{cat.productCount ?? 0} items</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
              Featured Products
            </h2>
            <p className="mt-1 text-sm text-slate-500">Hand-picked highlights from our current lineup.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/products')}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-900 hover:text-blue-700"
          >
            <span>View all</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <ProductGridSkeleton count={8} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </section>

      {/* Editorial split banners */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-14">
        <div className="grid md:grid-cols-2 gap-4 sm:gap-5">
          <div className="relative rounded-2xl overflow-hidden bg-slate-900 text-white min-h-[240px] flex items-end">
            <img
              src="https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=1000&q=85"
              alt="Headphones collection"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div className="relative p-7 sm:p-8">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-200">
                Sound Collection
              </p>
              <h3 className="mt-1.5 text-2xl font-bold">Up to 15% off audio gear</h3>
              <p className="mt-1.5 text-sm text-slate-200 max-w-xs">
                Headphones, earbuds, and speakers built for clarity and comfort.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/categories/audio-headphones')}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-slate-100"
              >
                Shop Audio <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="relative rounded-2xl overflow-hidden bg-slate-900 text-white min-h-[240px] flex items-end">
            <img
              src="https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=1000&q=85"
              alt="Workspace setup"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div className="relative p-7 sm:p-8">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-200">
                Desk Essentials
              </p>
              <h3 className="mt-1.5 text-2xl font-bold">Clean, focused workspaces</h3>
              <p className="mt-1.5 text-sm text-slate-200 max-w-xs">
                Ergonomic peripherals, lighting bars, and fast USB-C docking hubs.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/categories/desk-gaming')}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-slate-100"
              >
                Shop Workspace <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Best Sellers */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">Best Sellers</h2>
            <p className="mt-1 text-sm text-slate-500">Customer favorites ordered most often.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/products?sort=popular')}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-900 hover:text-blue-700"
          >
            <span>See all</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <ProductGridSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </section>

      {/* Brands strip */}
      {brands.length > 0 && (
        <section className="border-y border-slate-200 bg-white py-10 mb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-400 mb-6">
              Trusted Brands We Carry
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
              {brands.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => onNavigate(`/products?brand=${encodeURIComponent(brand.slug || brand.id)}`)}
                  className="text-lg font-bold tracking-tight text-slate-400 hover:text-slate-900 transition-colors"
                >
                  {brand.name}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 pb-16">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Quick answers about shipping, warranty, and returns.
          </p>
        </div>

        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {FAQS.map((item, idx) => {
            const answer = idx === 1
              ? `Orders inside Dhaka are delivered within 1–2 business days. Outside Dhaka takes 2–4 business days. The delivery fee is ${formatCurrency(shippingSettings.shippingFee)} per order.`
              : item.a;
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50 transition-colors"
                >
                  <span className="text-sm font-semibold text-slate-900">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-slate-900' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-sm leading-relaxed text-slate-600">{answer}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
