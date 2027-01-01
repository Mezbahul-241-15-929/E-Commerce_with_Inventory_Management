import React from 'react';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import { Product } from '../types';
import { useStore } from '../context/StoreContext';

interface CartQuantityControlProps {
  product: Product;
  className?: string;
  openDrawerOnAdd?: boolean;
}

export const CartQuantityControl: React.FC<CartQuantityControlProps> = ({
  product,
  className = '',
  openDrawerOnAdd = false,
}) => {
  const { cart, addToCart, updateCartQuantity, removeFromCart } = useStore();
  const quantity = cart.find((item) => item.productId === product.id)?.quantity || 0;
  const outOfStock = product.stock <= 0;

  const changeQuantity = (nextQuantity: number) => {
    if (nextQuantity <= 0) {
      void removeFromCart(product.id);
    } else if (quantity === 0) {
      void addToCart(product, nextQuantity, openDrawerOnAdd);
    } else {
      void updateCartQuantity(product.id, Math.min(product.stock, nextQuantity));
    }
  };

  if (outOfStock) {
    return (
      <button
        type="button"
        disabled
        className={`flex h-9 w-full items-center justify-center rounded-lg bg-slate-200 px-3 text-xs font-semibold text-slate-500 ${className}`}
      >
        Out of Stock
      </button>
    );
  }

  if (quantity === 0) {
    return (
      <button
        type="button"
        onClick={() => changeQuantity(1)}
        className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 ${className}`}
        aria-label={`Add ${product.name} to cart`}
      >
        <ShoppingCart className="h-3.5 w-3.5" />
        <span>Add to Cart</span>
      </button>
    );
  }

  return (
    <div
      className={`flex h-9 w-full items-center justify-between overflow-hidden rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 ${className}`}
      aria-label={`${quantity} ${product.name} in cart`}
    >
      <button
        type="button"
        onClick={() => changeQuantity(quantity - 1)}
        className="flex h-full w-10 items-center justify-center transition-colors hover:bg-emerald-100"
        aria-label={quantity === 1 ? `Remove ${product.name} from cart` : `Decrease ${product.name} quantity`}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-0 flex-1 text-center text-xs font-bold">
        {`In Cart · ${quantity}`}
      </span>
      <button
        type="button"
        disabled={quantity >= product.stock}
        onClick={() => changeQuantity(quantity + 1)}
        className="flex h-full w-10 items-center justify-center transition-colors hover:bg-emerald-100 disabled:opacity-50"
        aria-label={`Increase ${product.name} quantity`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
