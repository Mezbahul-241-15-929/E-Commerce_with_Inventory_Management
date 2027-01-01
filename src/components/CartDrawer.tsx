import React from 'react';
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/api';

interface CartDrawerProps {
  onNavigate: (path: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ onNavigate }) => {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQuantity,
    removeFromCart,
    shippingSettings,
  } = useStore();

  if (!cartDrawerOpen) return null;

  const go = (path: string) => {
    setCartDrawerOpen(false);
    onNavigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onMouseDown={() => setCartDrawerOpen(false)}
    >
      <aside
        className="animate-drawer-in flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        aria-label="Shopping cart"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 h-16 shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-slate-900" />
            <h2 className="text-base font-bold text-slate-900">Your Cart ({cartCount})</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Close cart"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {cart.length > 0 && (
          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-700">
            <Truck className="h-4 w-4 shrink-0 text-slate-500" />
            <span>Delivery fee: <span className="font-semibold text-slate-900">{formatCurrency(shippingSettings.shippingFee)}</span></span>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <ShoppingBag className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-slate-900">Your cart is empty</h3>
              <p className="mt-1 text-sm text-slate-500 max-w-xs">
                Explore our latest collection and add items to get started.
              </p>
              <button
                type="button"
                onClick={() => go('/products')}
                className="mt-6 h-10 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Browse Products
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {cart.map((item) => (
                <li key={item.productId} className="flex gap-3.5 py-4 first:pt-0">
                  <button
                    type="button"
                    onClick={() => go(`/products/${encodeURIComponent(item.product.slug || item.product.id)}`)}
                    className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden"
                  >
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <div className="flex flex-1 flex-col min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => go(`/products/${encodeURIComponent(item.product.slug || item.product.id)}`)}
                        className="text-left text-sm font-medium text-slate-900 line-clamp-2 hover:text-blue-700"
                      >
                        {item.product.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                        aria-label={`Remove ${item.product.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{formatCurrency(item.product.price)} each</p>
                    <div className="mt-auto pt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border border-slate-200 bg-white">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                          className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-50"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.product.stock}
                          onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                          className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-slate-950">
                        {formatCurrency(item.product.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Subtotal</span>
              <span className="text-lg font-bold text-slate-950">{formatCurrency(cartSubtotal)}</span>
            </div>
            <p className="text-xs text-slate-500">Shipping calculated at checkout.</p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => go('/cart')}
                className="h-11 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => go('/checkout')}
                className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                <span>Checkout</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
