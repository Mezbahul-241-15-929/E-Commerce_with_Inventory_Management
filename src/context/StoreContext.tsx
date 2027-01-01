import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { Brand, CartItem, Category, PaymentGateway, Product, ShippingAddress, ShippingSettings } from '../types';
import { apiRequest } from '../lib/api';
import { useAuth } from './AuthContext';

const GUEST_CART_KEY = 'it_guest_cart_v1';
const GUEST_WISHLIST_KEY = 'it_guest_wishlist_v1';

interface StoreContextValue {
  categories: Category[];
  brands: Brand[];
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number, openDrawer?: boolean) => Promise<void>;
  updateCartQuantity: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;

  wishlist: Product[];
  wishlistIds: Set<string>;
  isInWishlist: (productId: string) => boolean;
  toggleWishlist: (product: Product) => Promise<void>;

  addresses: ShippingAddress[];
  addressesLoading: boolean;
  refreshAddresses: () => Promise<void>;

  paymentGateways: PaymentGateway[];
  paymentGatewaysLoading: boolean;
  refreshPaymentGateways: () => Promise<void>;
  shippingSettings: ShippingSettings;
  refreshShippingSettings: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const readGuestCart = (): CartItem[] => {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeGuestCart = (items: CartItem[]) => {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
};

const readGuestWishlist = (): Product[] => {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeGuestWishlist = (items: Product[]) => {
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
};

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading: authLoading } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>(() => readGuestCart());
  const [wishlist, setWishlist] = useState<Product[]>(() => readGuestWishlist());
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [addresses, setAddresses] = useState<ShippingAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [paymentGateways, setPaymentGateways] = useState<PaymentGateway[]>([]);
  const [paymentGatewaysLoading, setPaymentGatewaysLoading] = useState(true);
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>({
    id: 'default',
    shippingFee: 80,
  });
  const prevUserId = useRef<string | null>(null);
  const cartVersion = useRef(0);
  const cartRequestQueue = useRef<Promise<void>>(Promise.resolve());

  const enqueueCartRequest = (version: number, request: () => Promise<{ items: CartItem[] }>) => {
    cartRequestQueue.current = cartRequestQueue.current
      .then(async () => {
        const res = await request();
        if (cartVersion.current === version) setCart(res.items || []);
      })
      .catch(async (err: any) => {
        toast.error(err?.message || 'Could not sync cart. Please try again.');
        try {
          const res = await apiRequest<{ items: CartItem[] }>('/api/cart');
          if (cartVersion.current === version) setCart(res.items || []);
        } catch {
          // Keep the optimistic cart visible if a recovery request also fails.
        }
      });
  };

  const refreshPaymentGateways = useCallback(async () => {
    try {
      const res = await apiRequest<{ ok: boolean; gateways: PaymentGateway[] }>('/api/payment-gateways');
      setPaymentGateways(res.gateways || []);
    } catch (error) {
      console.error('Failed to load payment gateways:', error);
    } finally {
      setPaymentGatewaysLoading(false);
    }
  }, []);

  const refreshShippingSettings = useCallback(async () => {
    try {
      const res = await apiRequest<{ ok: boolean; settings: ShippingSettings }>('/api/shipping-settings');
      if (res.settings) setShippingSettings(res.settings);
    } catch (error) {
      console.error('Failed to load shipping settings:', error);
    }
  }, []);

  const refreshAddresses = useCallback(async () => {
    if (!user) {
      setAddresses([]);
      return;
    }
    setAddressesLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; addresses: ShippingAddress[] }>('/api/addresses');
      setAddresses(res.addresses || []);
    } catch (error) {
      console.error('Failed to load addresses:', error);
    } finally {
      setAddressesLoading(false);
    }
  }, [user]);

  const refreshCatalog = useCallback(async () => {
    try {
      const [catRes, brandRes] = await Promise.all([
        apiRequest<{ ok: boolean; categories: Category[] }>('/api/categories'),
        apiRequest<{ ok: boolean; brands: Brand[] }>('/api/brands'),
      ]);
      setCategories(catRes.categories || []);
      setBrands(brandRes.brands || []);
    } catch (error) {
      console.error('Failed to load catalog meta:', error);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
    void refreshPaymentGateways();
    void refreshShippingSettings();
  }, [refreshCatalog, refreshPaymentGateways, refreshShippingSettings]);

  // Sync cart & wishlist with backend when user authenticates
  useEffect(() => {
    if (authLoading) return;
    const currentId = user?.id || null;
    if (currentId === prevUserId.current) return;
    prevUserId.current = currentId;

    if (user) {
      const guestCart = readGuestCart();
      (async () => {
        try {
          if (guestCart.length > 0) {
            const merged = await apiRequest<{ ok: boolean; items: CartItem[] }>('/api/cart/merge', {
              method: 'POST',
              body: JSON.stringify({
                items: guestCart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
              }),
            });
            setCart(merged.items || []);
            writeGuestCart([]);
          } else {
            const res = await apiRequest<{ ok: boolean; items: CartItem[] }>('/api/cart');
            setCart(res.items || []);
          }
          const [wishRes, addrRes] = await Promise.all([
            apiRequest<{ ok: boolean; items: Product[] }>('/api/wishlist'),
            apiRequest<{ ok: boolean; addresses: ShippingAddress[] }>('/api/addresses'),
          ]);
          setWishlist(wishRes.items || []);
          setAddresses(addrRes.addresses || []);
        } catch (err) {
          console.error('Failed to sync user cart/wishlist:', err);
        }
      })();
    } else {
      setCart(readGuestCart());
      setWishlist(readGuestWishlist());
      setAddresses([]);
    }
  }, [user, authLoading]);

  const addToCart = async (product: Product, quantity = 1, openDrawer = true) => {
    if (product.stock <= 0) {
      toast.error('This product is currently out of stock.');
      return;
    }
    const qty = Math.max(1, Math.min(product.stock, Math.floor(quantity)));

    if (user) {
      const version = ++cartVersion.current;
      setCart((prev) => {
        const existing = prev.find((item) => item.productId === product.id);
        if (existing) {
          return prev.map((item) => item.productId === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + qty), product }
            : item);
        }
        return [...prev, { productId: product.id, quantity: qty, product }];
      });
      toast.success('Added to cart');
      enqueueCartRequest(version, async () => {
        const res = await apiRequest<{ ok: boolean; items: CartItem[] }>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({ productId: product.id, quantity: qty }),
        });
        return res;
      });
      if (openDrawer) setCartDrawerOpen(true);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      let next: CartItem[];
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + qty);
        next = prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty, product } : i));
      } else {
        next = [...prev, { productId: product.id, quantity: qty, product }];
      }
      writeGuestCart(next);
      return next;
    });
    toast.success('Added to cart');
    if (openDrawer) setCartDrawerOpen(true);
  };

  const updateCartQuantity = async (productId: string, quantity: number) => {
    const qty = Math.floor(quantity);
    if (user) {
      const version = ++cartVersion.current;
      setCart((prev) => {
        const next = qty <= 0
          ? prev.filter((item) => item.productId !== productId)
          : prev.map((item) => item.productId === productId
            ? { ...item, quantity: Math.min(item.product.stock, Math.max(1, qty)) }
            : item);
        return next;
      });
      enqueueCartRequest(version, async () => {
        const res = await apiRequest<{ ok: boolean; items: CartItem[] }>(`/api/cart/items/${encodeURIComponent(productId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity: qty }),
        });
        return res;
      });
      return;
    }

    setCart((prev) => {
      const next =
        qty <= 0
          ? prev.filter((i) => i.productId !== productId)
          : prev.map((i) =>
              i.productId === productId
                ? { ...i, quantity: Math.min(i.product.stock, Math.max(1, qty)) }
                : i
            );
      writeGuestCart(next);
      return next;
    });
  };

  const removeFromCart = async (productId: string) => {
    if (user) {
      const version = ++cartVersion.current;
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      toast.success('Removed from cart');
      enqueueCartRequest(version, async () => {
        const res = await apiRequest<{ ok: boolean; items: CartItem[] }>(`/api/cart/items/${encodeURIComponent(productId)}`, {
          method: 'DELETE',
        });
        return res;
      });
      return;
    }
    setCart((prev) => {
      const next = prev.filter((i) => i.productId !== productId);
      writeGuestCart(next);
      return next;
    });
    toast.success('Removed from cart');
  };

  const clearCart = async () => {
    if (user) {
      try {
        await apiRequest('/api/cart', { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
    setCart([]);
    writeGuestCart([]);
  };

  const wishlistIds = new Set(wishlist.map((p) => p.id));

  const isInWishlist = (productId: string) => wishlistIds.has(productId);

  const toggleWishlist = async (product: Product) => {
    if (user) {
      try {
        const res = await apiRequest<{ ok: boolean; saved: boolean }>('/api/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId: product.id }),
        });
        setWishlist((prev) =>
          res.saved
            ? [product, ...prev.filter((p) => p.id !== product.id)]
            : prev.filter((p) => p.id !== product.id)
        );
        toast.success(res.saved ? 'Saved to wishlist' : 'Removed from wishlist');
      } catch (err: any) {
        toast.error(err?.message || 'Could not update wishlist');
      }
      return;
    }

    setWishlist((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      const next = exists ? prev.filter((p) => p.id !== product.id) : [product, ...prev];
      writeGuestWishlist(next);
      toast.success(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      return next;
    });
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + Number(item.product.price || 0) * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        categories,
        brands,
        catalogLoading,
        refreshCatalog,
        cart,
        cartCount,
        cartSubtotal,
        cartDrawerOpen,
        setCartDrawerOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        wishlist,
        wishlistIds,
        isInWishlist,
        toggleWishlist,
        addresses,
        addressesLoading,
        refreshAddresses,
        paymentGateways,
        paymentGatewaysLoading,
        refreshPaymentGateways,
        shippingSettings,
        refreshShippingSettings,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = (): StoreContextValue => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};
