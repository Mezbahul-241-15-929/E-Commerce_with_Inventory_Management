import React from 'react';
import { Grid, Home, ShoppingBag, Store, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

interface MobileBottomNavProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ currentPath, onNavigate }) => {
  const { user } = useAuth();
  const { cartCount } = useStore();

  const items = [
    { label: 'Home', path: '/', icon: Home, match: (p: string) => p === '/' || p === '/home' },
    { label: 'Shop', path: '/products', icon: Store, match: (p: string) => p === '/products' || p.startsWith('/products/') },
    { label: 'Categories', path: '/categories', icon: Grid, match: (p: string) => p === '/categories' || p.startsWith('/categories/') },
    { label: 'Cart', path: '/cart', icon: ShoppingBag, badge: cartCount, match: (p: string) => p === '/cart' || p === '/checkout' },
    {
      label: user ? 'Account' : 'Sign In',
      path: user ? '/account' : '/login',
      icon: User,
      match: (p: string) => p === '/account' || p.startsWith('/account/') || p === '/login',
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const active = item.match(currentPath);
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
