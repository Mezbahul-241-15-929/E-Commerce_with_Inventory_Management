import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  ChevronDown,
  Package,
  MapPin,
  LogOut,
  LayoutDashboard,
  Truck,
  ArrowRight,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { Product } from '../types';
import { apiRequest, formatCurrency } from '../lib/api';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentPath, onNavigate }) => {
  const { user, isAdmin, logout } = useAuth();
  const { categories, cartCount, wishlist, setCartDrawerOpen, shippingSettings } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const catRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileMenuOpen(false);
      if (catRef.current && !catRef.current.contains(e.target as Node)) setCategoriesOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced live search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiRequest<{ ok: boolean; products: Product[] }>(
          `/api/products?search=${encodeURIComponent(q)}&limit=5`
        );
        if (!cancelled) setSearchResults(res.products || []);
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    onNavigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    onNavigate('/');
  };

  const navLinkClass = (path: string) =>
    `text-[13px] font-medium whitespace-nowrap transition-colors ${
      currentPath === path ? 'text-slate-950 font-semibold' : 'text-slate-600 hover:text-slate-950'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200">
      {/* Subtle commercial announcement bar */}
      <div className="bg-slate-900 text-slate-200 text-[11px] sm:text-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-8">
          <p className="truncate font-medium">
            Delivery fee <span className="font-semibold text-white">{formatCurrency(shippingSettings.shippingFee)}</span> · Cash on Delivery available nationwide
          </p>
          <div className="hidden sm:flex items-center gap-4 shrink-0">
            <button
              onClick={() => onNavigate('/track-order')}
              className="flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
            >
              <Truck className="h-3.5 w-3.5" />
              <span>Track Order</span>
            </button>
            <span className="text-slate-600">|</span>
            <button
              onClick={() => onNavigate('/contact')}
              className="text-slate-300 hover:text-white transition-colors"
            >
              Support
            </button>
          </div>
        </div>
      </div>

      {/* Main header row */}
      <div className="mx-auto flex max-w-7xl items-center gap-3 sm:gap-5 px-4 sm:px-6 lg:px-8 h-16">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Brand logo */}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 shrink-0 text-left group"
          aria-label="ISMAIL TRADING Home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors group-hover:bg-blue-700">
            <Store className="h-4 w-4" />
          </span>
          <span className="leading-none">
            <span className="block text-[15px] font-bold tracking-tight text-slate-950">
              ISMAIL TRADING
            </span>
            <span className="hidden sm:block text-[10px] font-medium text-slate-500 mt-0.5 tracking-wide">
              Electronics &amp; Everyday Tech
            </span>
          </span>
        </button>

        {/* Search bar (desktop) */}
        <div ref={searchRef} className="relative hidden md:block flex-1 max-w-xl mx-auto">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search phones, headphones, chargers, brands..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 transition-all"
            />
          </form>

          {searchOpen && searchQuery.trim().length >= 2 && (
            <div className="absolute left-0 right-0 top-full mt-2 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden z-50">
              {searching ? (
                <div className="px-4 py-6 text-center text-xs text-slate-500">Searching products...</div>
              ) : searchResults.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-500">
                  No products found for "{searchQuery}".
                </div>
              ) : (
                <>
                  <div className="divide-y divide-slate-100">
                    {searchResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          onNavigate(`/products/${encodeURIComponent(p.slug || p.id)}`);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50 transition-colors"
                      >
                        <img
                          src={p.image}
                          alt={p.name}
                          className="h-11 w-11 rounded-md object-cover bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.category?.name}</p>
                        </div>
                        <span className="text-sm font-semibold text-slate-900 shrink-0">
                          {formatCurrency(p.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="flex w-full items-center justify-center gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-blue-700 hover:bg-slate-100 transition-colors"
                  >
                    <span>View all results for "{searchQuery}"</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right actions */}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/wishlist')}
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Wishlist"
          >
            <Heart className="h-5 w-5" />
            {wishlist.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white">
                {wishlist.length}
              </span>
            )}
          </button>

          {/* Cart button (square on mobile, pill on desktop) */}
          <button
            type="button"
            onClick={() => onNavigate('/cart')}
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 transition-colors sm:w-auto sm:gap-2 sm:px-3.5"
            aria-label="Open shopping cart"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white sm:static sm:bg-white sm:text-[11px] sm:text-slate-900">
              {cartCount}
            </span>
          </button>

          {/* User account / login (on the right side of Cart) */}
          {user ? (
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 hover:bg-slate-50 transition-colors"
                aria-label="Open profile menu"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white uppercase">
                  {(user.fullName || user.email || 'U').slice(0, 1)}
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate text-xs font-medium text-slate-800">
                  {(user.fullName || user.name || 'Account').split(' ')[0]}
                </span>
                <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl z-50">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <p className="truncate text-sm font-semibold text-slate-900">{user.fullName || user.name}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigate('/dashboard');
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Inventory &amp; Admin
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigate('/account');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <User className="h-4 w-4 text-slate-400" />
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigate('/account/orders');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Package className="h-4 w-4 text-slate-400" />
                    Order History
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigate('/account/addresses');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <MapPin className="h-4 w-4 text-slate-400" />
                    Saved Addresses
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors sm:w-auto sm:gap-1.5 sm:px-3.5"
              aria-label="Sign In"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile quick navigation bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden border-t border-slate-100 bg-white overflow-x-auto no-scrollbar"
      >
        <div className="flex items-center gap-1.5 px-4 py-2 whitespace-nowrap">
          {[
            { label: 'Home', path: '/' },
            { label: 'Shop All', path: '/products' },
            { label: 'Deals', path: '/products?onSale=true', accent: true },
            { label: 'Categories', path: '/categories' },
            { label: 'Track Order', path: '/track-order' },
            { label: 'About', path: '/about' },
            { label: 'Contact', path: '/contact' },
          ].map((item) => {
            const active = currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : item.accent
                    ? 'bg-red-50 text-red-600'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
            >
              Dashboard
            </button>
          )}
        </div>
      </nav>

      {/* Secondary nav bar (desktop) */}
      <nav className="hidden lg:block border-t border-slate-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-11">
          <div className="flex items-center gap-7">
            <div ref={catRef} className="relative">
              <button
                type="button"
                onClick={() => setCategoriesOpen((v) => !v)}
                className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900 hover:text-blue-700 transition-colors"
              >
                <Menu className="h-4 w-4" />
                <span>Categories</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${categoriesOpen ? 'rotate-180' : ''}`} />
              </button>
              {categoriesOpen && (
                <div className="absolute left-0 top-full mt-2.5 w-64 rounded-xl border border-slate-200 bg-white py-2 shadow-xl z-50">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoriesOpen(false);
                        onNavigate(`/categories/${encodeURIComponent(cat.slug || cat.id)}`);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950"
                    >
                      <span>{cat.name}</span>
                      <span className="text-[11px] text-slate-400">{cat.productCount ?? 0}</span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setCategoriesOpen(false);
                      onNavigate('/categories');
                    }}
                    className="flex w-full items-center justify-between px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <span>Browse All Categories</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button type="button" onClick={() => onNavigate('/')} className={navLinkClass('/')}>
              Home
            </button>
            <button type="button" onClick={() => onNavigate('/products')} className={navLinkClass('/products')}>
              Shop All
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/products?onSale=true')}
              className="text-[13px] font-medium text-red-600 hover:text-red-700 transition-colors"
            >
              Deals
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/products?bestSeller=true')}
              className={navLinkClass('/best-sellers')}
            >
              Best Sellers
            </button>
            <button type="button" onClick={() => onNavigate('/about')} className={navLinkClass('/about')}>
              About
            </button>
            <button type="button" onClick={() => onNavigate('/contact')} className={navLinkClass('/contact')}>
              Contact
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="flex items-center gap-1.5 rounded-md bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition-colors"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile slide-out drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
          onMouseDown={() => setMobileMenuOpen(false)}
        >
          <aside
            className="flex h-full w-[300px] max-w-[85vw] flex-col bg-white shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 h-16">
              <span className="text-sm font-bold text-slate-900">ISMAIL TRADING</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products..."
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>
            </form>

            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {[
                ['Home', '/'],
                ['Shop All Products', '/products'],
                ['Deals & Offers', '/products?onSale=true'],
                ['Categories', '/categories'],
                ['Wishlist', '/wishlist'],
                ['Track Order', '/track-order'],
                ['About Us', '/about'],
                ['Contact', '/contact'],
              ].map(([label, path]) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate(path);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <span>{label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </button>
              ))}

              <div className="pt-4 mt-3 border-t border-slate-100">
                <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Shop by Category
                </p>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate(`/categories/${encodeURIComponent(cat.slug || cat.id)}`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    <span>{cat.name}</span>
                    <span className="text-slate-400">{cat.productCount ?? 0}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 p-4 space-y-2">
              {user ? (
                <>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate('/admin');
                      }}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-xs font-semibold text-white"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Admin Dashboard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('/account');
                    }}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800"
                  >
                    <User className="h-4 w-4" />
                    My Account
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('/login');
                    }}
                    className="h-10 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('/register');
                    }}
                    className="h-10 rounded-lg bg-slate-900 text-xs font-semibold text-white"
                  >
                    Register
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
};
