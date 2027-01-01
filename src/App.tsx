import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import {
  LayoutDashboard,
  Boxes,
  MonitorCheck,
  ShoppingBag,
  User,
  ChevronUp,
} from 'lucide-react';

// Contexts
import { AuthProvider, useAuth } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { InventoryProvider, useInventory } from './context/InventoryContext';

// E-Commerce Storefront Components & Pages
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { WishlistPage } from './pages/WishlistPage';
import { AccountPage } from './pages/AccountPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { AboutPage, ContactPage } from './pages/InfoPages';

// Original Inventory Management System Components & Views + E-Commerce Admin Views
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardView } from './views/DashboardView';
import { SuperAdminView } from './views/SuperAdminView';
import { ProductsView } from './views/ProductsView';
import { CreateProductView } from './views/CreateProductView';
import { ProductDetailView } from './views/ProductDetailView';
import { CategoryView, BrandView, SupplierView } from './views/CategorySupplierBrandView';
import { POSView } from './views/POSView';
import { InvoiceView, ReturnView } from './views/InvoiceSalesReturnView';
import { ReportsView } from './views/ReportsView';
import { ManageStockView } from './views/ManageStockView';
import { BulkStockManagementView } from './views/BulkStockManagementView';
import { StockAdjustmentView } from './views/StockAdjustmentView';
import { ProfileView } from './views/ProfileView';
import {
  EcommerceCustomersMessagesView,
  EcommerceOrdersView,
  EcommerceProductsView,
} from './views/EcommerceViews';
import { PaymentGatewaysView } from './views/PaymentGatewaysView';
import { CreateOrderView } from './views/CreateOrderView';

const VIEW_BY_PATH: Record<string, string> = {
  '/dashboard': 'dashboard',
  '/admin': 'dashboard',
  '/admin-console': 'super-admin',
  '/orders': 'ecommerce-orders',
  '/admin/orders': 'ecommerce-orders',
  '/create-order': 'ecommerce-create-order',
  '/admin/create-order': 'ecommerce-create-order',
  '/customers': 'ecommerce-customers',
  '/admin/customers': 'ecommerce-customers',
  '/messages': 'ecommerce-messages',
  '/admin/messages': 'ecommerce-messages',
  '/store-products': 'ecommerce-products',
  '/admin/products': 'ecommerce-products',
  '/payment-gateways': 'ecommerce-payments',
  '/admin/payment-gateways': 'ecommerce-payments',
  '/pos': 'pos',
  '/productlist': 'products',
  '/create-product': 'create-product',
  '/view-product': 'view-product',
  '/category': 'category',
  '/admin/categories': 'category',
  '/supplier': 'supplier',
  '/brand': 'brand',
  '/manage-stock': 'manage-stock',
  '/bulk-stock': 'bulk-stock',
  '/stock-adjustment': 'stock-adjustment',
  '/invoice': 'invoice',
  '/sales': 'sales',
  '/return': 'return',
  '/profile': 'profile',
};

const isStorefrontPath = (pathname: string): boolean => {
  if (
    pathname === '/' ||
    pathname === '/home' ||
    pathname === '/products' ||
    pathname.startsWith('/products/') ||
    pathname === '/categories' ||
    pathname.startsWith('/categories/') ||
    pathname === '/search' ||
    pathname === '/cart' ||
    pathname === '/checkout' ||
    pathname.startsWith('/order-confirmation/') ||
    pathname === '/track-order' ||
    pathname === '/wishlist' ||
    pathname === '/about' ||
    pathname === '/contact' ||
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/register' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password'
  ) {
    return true;
  }
  return false;
};

const getLocationState = () => ({
  pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
  search: typeof window !== 'undefined' ? window.location.search : '',
});

const RedirectTo: React.FC<{ to: string; onNavigate: (to: string) => void }> = ({ to, onNavigate }) => {
  useEffect(() => {
    onNavigate(to);
  }, [to, onNavigate]);
  return null;
};

const MainRouter: React.FC = () => {
  const {
    activeView,
    setActiveView,
    currentUser,
    isAuthLoading,
    setEditingProduct,
    setViewingProduct,
  } = useInventory();
  const { user: authUser, isAdmin } = useAuth();

  const [loc, setLoc] = useState(getLocationState);
  const mainRef = useRef<HTMLElement>(null);
  const dashboardAnimationPlayed = useRef(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const navigate = useCallback(
    (to: string) => {
      const url = new URL(to, window.location.origin);
      window.history.pushState({}, '', `${url.pathname}${url.search}`);
      setLoc({ pathname: url.pathname, search: url.search });
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

      const mapped = url.pathname.startsWith('/rep-')
        ? url.pathname.slice(1)
        : VIEW_BY_PATH[url.pathname];
      if (mapped) setActiveView(mapped);
    },
    [setActiveView]
  );

  useEffect(() => {
    const onPopState = () => setLoc(getLocationState());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const view = loc.pathname.startsWith('/rep-')
      ? loc.pathname.slice(1)
      : VIEW_BY_PATH[loc.pathname];
    if (view) setActiveView(view);
  }, [loc.pathname, setActiveView]);

  useEffect(() => {
    if (activeView === 'dashboard') {
      dashboardAnimationPlayed.current = true;
    }
  }, [activeView]);

  useEffect(() => {
    try {
      mainRef.current?.scrollTo?.(0, 0);
    } catch {
      // ignore
    }
  }, [activeView, loc.pathname]);

  const handleScroll = (e: React.UIEvent<HTMLElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    setShowScrollTop(scrollTop > 100);
    const maxScroll = scrollHeight - clientHeight;
    setScrollProgress(maxScroll > 0 ? (scrollTop / maxScroll) * 100 : 0);
  };

  const { pathname, search } = loc;

  // ── 1. Public E-Commerce Storefront Routes ───────────────────────────────
  if (isStorefrontPath(pathname)) {
    const renderStorePage = () => {
      if (pathname === '/' || pathname === '/home') return <HomePage onNavigate={navigate} />;
      if (pathname === '/products' || pathname === '/search') {
        return <ProductsPage onNavigate={navigate} queryString={search} />;
      }
      if (pathname.startsWith('/products/')) {
        return <ProductDetailsPage idOrSlug={pathname.slice('/products/'.length)} onNavigate={navigate} />;
      }
      if (pathname === '/categories') return <CategoriesPage onNavigate={navigate} />;
      if (pathname.startsWith('/categories/')) {
        const catSlug = decodeURIComponent(pathname.slice('/categories/'.length));
        return <ProductsPage onNavigate={navigate} initialCategory={catSlug} queryString={search} />;
      }
      if (pathname === '/cart') return <CartPage onNavigate={navigate} />;
      if (pathname === '/checkout') return <CheckoutPage onNavigate={navigate} />;
      if (pathname.startsWith('/order-confirmation/')) {
        const orderNum = decodeURIComponent(pathname.slice('/order-confirmation/'.length));
        return <OrderConfirmationPage orderNumber={orderNum} onNavigate={navigate} />;
      }
      if (pathname === '/track-order') return <TrackOrderPage queryString={search} />;
      if (pathname === '/wishlist') return <WishlistPage onNavigate={navigate} />;
      if (pathname === '/account' || pathname.startsWith('/account/')) {
        return <AccountPage path={pathname} onNavigate={navigate} />;
      }
      if (pathname === '/register') return <RegisterPage onNavigate={navigate} />;
      if (pathname === '/forgot-password' || pathname === '/reset-password') {
        return <ForgotPasswordPage onNavigate={navigate} />;
      }
      if (pathname === '/about') return <AboutPage onNavigate={navigate} />;
      if (pathname === '/contact') return <ContactPage />;
      return <HomePage onNavigate={navigate} />;
    };

    return (
      <div className="flex min-h-screen flex-col bg-[#f8f9fa]">
        <Toaster position="top-center" toastOptions={{ duration: 3000, style: { fontSize: '13px', borderRadius: '10px' } }} />
        <Navbar currentPath={pathname} onNavigate={navigate} />
        <main className="flex-1 w-full pb-16 lg:pb-0">{renderStorePage()}</main>
        <Footer onNavigate={navigate} />
        <MobileBottomNav currentPath={pathname} onNavigate={navigate} />
        <CartDrawer onNavigate={navigate} />
      </div>
    );
  }

  // ── 2. Shared Login Page ─────────────────────────────────────────────────
  if (pathname === '/login') {
    const redirectParam = new URLSearchParams(search).get('redirect');
    if (authUser && isAdmin) {
      return <RedirectTo to={redirectParam && redirectParam.startsWith('/') ? redirectParam : '/dashboard'} onNavigate={navigate} />;
    }
    if (authUser && !isAdmin && !redirectParam) {
      return <RedirectTo to="/account" onNavigate={navigate} />;
    }
    return (
      <div className="flex min-h-screen flex-col bg-[#f8f9fa]">
        <Toaster position="top-center" toastOptions={{ duration: 3000 }} />
        <Navbar currentPath={pathname} onNavigate={navigate} />
        <main className="flex-1 w-full pb-16 lg:pb-0">
          <LoginPage onNavigate={navigate} queryString={search} />
        </main>
        <Footer onNavigate={navigate} />
        <MobileBottomNav currentPath={pathname} onNavigate={navigate} />
        <CartDrawer onNavigate={navigate} />
      </div>
    );
  }

  // ── 3. Inventory Management + E-Commerce Admin Workspace ─────────────────
  if (isAuthLoading) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-slate-700 border-t-blue-500 animate-spin" aria-label="Loading" />
      </div>
    );
  }

  if ((!currentUser && !isAdmin) || (currentUser?.role === 'User' && !isAdmin)) {
    const target = `/login?redirect=${encodeURIComponent(`${pathname}${search}`)}`;
    return <RedirectTo to={target} onNavigate={navigate} />;
  }

  const renderWorkspaceView = () => {
    if (activeView.startsWith('rep-')) return <ReportsView />;

    switch (activeView) {
      case 'dashboard':
        return <DashboardView animateValues={!dashboardAnimationPlayed.current} />;
      case 'super-admin':
        return <SuperAdminView />;
      case 'ecommerce-orders':
        return <EcommerceOrdersView />;
      case 'ecommerce-create-order':
        return <CreateOrderView />;
      case 'ecommerce-customers':
        return <EcommerceCustomersMessagesView initialTab="customers" />;
      case 'ecommerce-messages':
        return <EcommerceCustomersMessagesView initialTab="messages" />;
      case 'ecommerce-products':
        return <EcommerceProductsView />;
      case 'ecommerce-payments':
        return <PaymentGatewaysView />;
      case 'products':
        return <ProductsView />;
      case 'create-product':
        return <CreateProductView />;
      case 'view-product':
        return <ProductDetailView />;
      case 'manage-stock':
        return <ManageStockView />;
      case 'bulk-stock':
        return <BulkStockManagementView />;
      case 'stock-adjustment':
        return <StockAdjustmentView />;
      case 'category':
        return <CategoryView />;
      case 'brand':
        return <BrandView />;
      case 'supplier':
        return <SupplierView />;
      case 'invoice':
      case 'sales':
        return <InvoiceView />;
      case 'return':
        return <ReturnView />;
      case 'pos':
        return <POSView />;
      case 'profile':
        return <ProfileView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <>
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 4000,
          className: 'rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xl',
        }}
      />
      <div className="flex h-[100dvh] bg-[#f4f7fb] font-sans text-[#334155] overflow-hidden">
        <Sidebar onNavigate={navigate} />

        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <Header />

          <main
            ref={mainRef}
            onScroll={handleScroll}
            className={`flex-1 ${
              activeView === 'pos'
                ? 'lg:h-[calc(100dvh-96px)] lg:max-h-[calc(100dvh-96px)] overflow-y-auto lg:overflow-hidden lg:flex lg:flex-col lg:min-h-0 p-4 md:p-6'
                : 'overflow-y-auto p-4 md:p-8'
            }`}
          >
            <div
              className={`max-w-7xl mx-auto w-full ${
                activeView === 'pos'
                  ? 'lg:flex-1 lg:flex lg:flex-col lg:min-h-0 lg:h-full pb-16 lg:pb-0'
                  : 'pb-16 md:pb-0'
              }`}
            >
              {renderWorkspaceView()}
            </div>
          </main>

          {/* Mobile Bottom Navigation */}
          <nav className="md:hidden border-t border-slate-200 bg-white flex items-center justify-around py-1.5 px-2 z-30 shadow-[0_-2px_10px_rgba(0,0,0,0.03)] sticky bottom-0 w-full shrink-0 select-none">
            <button
              onClick={() => { setEditingProduct(null); setViewingProduct(null); navigate('/dashboard'); }}
              className={`flex flex-col items-center space-y-0.5 py-1 px-2.5 rounded-lg ${activeView === 'dashboard' ? 'text-blue-600 font-semibold' : 'text-slate-500'}`}
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="text-[9px]">Dashboard</span>
            </button>
            <button
              onClick={() => { setEditingProduct(null); setViewingProduct(null); navigate('/orders'); }}
              className={`flex flex-col items-center space-y-0.5 py-1 px-2.5 rounded-lg ${activeView === 'ecommerce-orders' ? 'text-blue-600 font-semibold' : 'text-slate-500'}`}
            >
              <ShoppingBag className="w-5 h-5" />
              <span className="text-[9px]">Orders</span>
            </button>
            <button
              onClick={() => { setEditingProduct(null); setViewingProduct(null); navigate('/productlist'); }}
              className={`flex flex-col items-center space-y-0.5 py-1 px-2.5 rounded-lg ${activeView === 'products' ? 'text-blue-600 font-semibold' : 'text-slate-500'}`}
            >
              <Boxes className="w-5 h-5" />
              <span className="text-[9px]">Products</span>
            </button>
            <button
              onClick={() => { setEditingProduct(null); setViewingProduct(null); navigate('/pos'); }}
              className={`flex flex-col items-center space-y-0.5 py-1 px-2.5 rounded-lg ${activeView === 'pos' ? 'text-blue-600 font-semibold' : 'text-slate-500'}`}
            >
              <MonitorCheck className="w-5 h-5" />
              <span className="text-[9px]">POS</span>
            </button>
            <button
              onClick={() => { setEditingProduct(null); setViewingProduct(null); navigate('/profile'); }}
              className={`flex flex-col items-center space-y-0.5 py-1 px-2.5 rounded-lg ${activeView === 'profile' ? 'text-blue-600 font-semibold' : 'text-slate-500'}`}
            >
              <User className="w-5 h-5" />
              <span className="text-[9px]">Profile</span>
            </button>
          </nav>
        </div>

        <button
          onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className={`fixed z-50 flex items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition-all duration-300 md:bottom-8 md:right-8 bottom-20 right-4 w-12 h-12 ${
            showScrollTop ? 'translate-y-0 opacity-100' : 'translate-y-16 opacity-0 pointer-events-none'
          }`}
          aria-label="Scroll to top"
        >
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />
            <circle
              cx="24"
              cy="24"
              r="22"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="3"
              strokeDasharray={138.23}
              strokeDashoffset={138.23 - (scrollProgress / 100) * 138.23}
              strokeLinecap="round"
            />
          </svg>
          <ChevronUp className="w-5 h-5 relative z-10" strokeWidth={3} />
        </button>
      </div>
    </>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <InventoryProvider>
          <MainRouter />
        </InventoryProvider>
      </StoreProvider>
    </AuthProvider>
  );
}
