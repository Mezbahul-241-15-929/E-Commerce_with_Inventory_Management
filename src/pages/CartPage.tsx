import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateShippingFee, formatCurrency } from '../lib/api';

interface CartPageProps {
  onNavigate: (path: string) => void;
}

export const CartPage: React.FC<CartPageProps> = ({ onNavigate }) => {
  const { cart, cartCount, cartSubtotal, updateCartQuantity, removeFromCart, clearCart, shippingSettings } = useStore();
  const estimatedShipping = calculateShippingFee(cartSubtotal, shippingSettings);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-fade-in">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Shopping Cart</h1>
          <p className="mt-1 text-sm text-slate-500">
            {cartCount} {cartCount === 1 ? 'item' : 'items'} in your cart
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-medium text-slate-500 hover:text-red-600 transition-colors"
          >
            Clear cart
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-20 px-4 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <ShoppingBag className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-slate-900">Your cart is empty</h2>
          <p className="mt-1 text-sm text-slate-500">Looks like you haven't added any items yet.</p>
          <button
            type="button"
            onClick={() => onNavigate('/products')}
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Start Shopping
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
          {/* Items table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center gap-2 bg-slate-50 border-b border-slate-200 px-5 py-3 text-xs text-slate-700">
              <Truck className="h-4 w-4 text-slate-500 shrink-0" />
              <span>Delivery fee: <span className="font-semibold text-slate-950">{formatCurrency(shippingSettings.shippingFee)}</span></span>
            </div>

            <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_130px_110px_40px] items-center border-b border-slate-100 px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Product</span>
              <span className="text-center">Quantity</span>
              <span className="text-right">Total</span>
              <span />
            </div>

            <div className="divide-y divide-slate-100">
              {cart.map((item) => (
                <div
                  key={item.productId}
                  className="grid gap-4 p-4 sm:p-5 sm:grid-cols-[minmax(0,1fr)_130px_110px_40px] sm:items-center"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/products/${encodeURIComponent(item.product.slug || item.product.id)}`)
                      }
                      className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden"
                    >
                      <img src={item.product.image} alt={item.product.name} className="h-full w-full object-cover" />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(`/products/${encodeURIComponent(item.product.slug || item.product.id)}`)
                        }
                        className="text-left text-sm font-semibold text-slate-900 line-clamp-2 hover:text-blue-700"
                      >
                        {item.product.name}
                      </button>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatCurrency(item.product.price)} · SKU {item.product.sku}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-center">
                    <div className="flex h-9 items-center rounded-lg border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                        className="flex h-full w-8 items-center justify-center text-slate-600 hover:bg-slate-50"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.product.stock}
                        onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                        className="flex h-full w-8 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="sm:hidden text-sm font-bold text-slate-950">
                      {formatCurrency(item.product.price * item.quantity)}
                    </span>
                  </div>

                  <span className="hidden sm:block text-right text-sm font-bold text-slate-950">
                    {formatCurrency(item.product.price * item.quantity)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 justify-self-end"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={() => onNavigate('/products')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950"
              >
                <ArrowLeft className="h-4 w-4" />
                Continue Shopping
              </button>
            </div>
          </div>

          {/* Order Summary */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-32">
            <h2 className="text-lg font-bold text-slate-950">Order Summary</h2>
            <div className="mt-5 space-y-3 text-sm border-b border-slate-100 pb-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-semibold text-slate-900">{formatCurrency(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span className="font-semibold text-slate-900">
                  {estimatedShipping === 0 ? 'Free' : formatCurrency(estimatedShipping)}
                </span>
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-slate-900">Estimated Total</span>
              <span className="text-2xl font-extrabold text-slate-950">
                {formatCurrency(cartSubtotal + estimatedShipping)}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Flat delivery fee applies to each order.</p>
            <button
              type="button"
              onClick={() => onNavigate('/checkout')}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Secure checkout · Pay on delivery available</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
