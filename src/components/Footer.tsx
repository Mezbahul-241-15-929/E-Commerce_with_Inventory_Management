import React from 'react';
import { Store, Mail, Phone, MapPin, Clock } from 'lucide-react';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="bg-slate-950 text-slate-300 mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand column */}
          <div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-950">
                <Store className="h-4 w-4" />
              </span>
              <span className="text-[15px] font-bold tracking-tight text-white">ISMAIL TRADING</span>
            </button>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Your trusted destination for genuine smartphones, audio gear, laptops, and everyday tech accessories delivered across Bangladesh.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              <span>Open Daily: 9:00 AM – 9:00 PM</span>
            </div>
          </div>

          {/* Shop links */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">Shop</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                ['All Products', '/products'],
                ['Categories', '/categories'],
                ['Featured Deals', '/products?onSale=true'],
                ['Best Sellers', '/products?bestSeller=true'],
                ['Wishlist', '/wishlist'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(path)}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer service */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">Customer Care</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                ['My Account', '/account'],
                ['Order History', '/account/orders'],
                ['Track Your Order', '/track-order'],
                ['About Us', '/about'],
                ['Contact Support', '/contact'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(path)}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact info */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">Contact</h4>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
                <span>House 24, Road 11, Banani, Dhaka 1213, Bangladesh</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-slate-500 shrink-0" />
                <a href="tel:+8801700000000" className="hover:text-white transition-colors">
                  +880 1700-000000
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-slate-500 shrink-0" />
                <a href="mailto:support@ismailtrading.com" className="hover:text-white transition-colors">
                  support@ismailtrading.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} ISMAIL TRADING. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <span className="rounded border border-slate-800 px-2.5 py-1 text-slate-400">Cash on Delivery</span>
            <span className="rounded border border-slate-800 px-2.5 py-1 text-slate-400">bKash</span>
            <span className="rounded border border-slate-800 px-2.5 py-1 text-slate-400">Nagad</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
