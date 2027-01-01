import React from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/api';
import { CartQuantityControl } from './CartQuantityControl';

interface ProductCardProps {
  product: Product;
  onNavigate: (path: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onNavigate }) => {
  const { toggleWishlist, isInWishlist } = useStore();
  const saved = isInWishlist(product.id);
  const outOfStock = product.stock <= 0;
  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > product.price);
  const discountPct = hasDiscount
    ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
    : 0;

  const detailUrl = `/products/${encodeURIComponent(product.slug || product.id)}`;

  return (
    <article className="group flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden transition-all duration-200 hover:border-slate-300 hover:shadow-md">
      <div className="relative aspect-4/3 bg-slate-100 overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigate(detailUrl)}
          className="block h-full w-full"
          aria-label={`View ${product.name}`}
        >
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-300">
              <ShoppingBag className="h-10 w-10" />
            </div>
          )}
        </button>

        {/* Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1">
          {outOfStock ? (
            <span className="rounded-md bg-slate-900/85 px-2 py-0.5 text-[10px] font-semibold text-white">
              Out of Stock
            </span>
          ) : hasDiscount ? (
            <span className="rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white">
              -{discountPct}%
            </span>
          ) : product.bestSeller ? (
            <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
              Best Seller
            </span>
          ) : null}
        </div>

        {/* Wishlist button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition-colors ${
            saved ? 'text-red-500' : 'text-slate-500 hover:text-red-500'
          }`}
        >
          <Heart className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="truncate font-medium">{product.brand?.name || product.category?.name || 'Tech'}</span>
          {product.rating > 0 && (
            <span className="flex items-center gap-1 shrink-0 font-medium text-slate-600">
              <Star className="h-3 w-3 text-amber-500" fill="currentColor" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate(detailUrl)}
          className="mt-1.5 text-left text-sm font-semibold leading-snug text-slate-900 line-clamp-2 min-h-10 hover:text-blue-700 transition-colors"
        >
          {product.name}
        </button>

        <div className="mt-auto pt-3 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-[15px] sm:text-base font-bold text-slate-950">
                {formatCurrency(product.price)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-slate-400 line-through">
                  {formatCurrency(product.compareAtPrice!)}
                </span>
              )}
            </div>
            {!outOfStock && product.stock <= product.minStockAlert && (
              <span className="text-[11px] font-medium text-amber-600 shrink-0">Only {product.stock} left</span>
            )}
          </div>

          <CartQuantityControl product={product} />
        </div>
      </div>
    </article>
  );
};
