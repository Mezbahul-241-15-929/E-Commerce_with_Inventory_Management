import React from 'react';
import { Heart, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

interface WishlistPageProps {
  onNavigate: (path: string) => void;
}

export const WishlistPage: React.FC<WishlistPageProps> = ({ onNavigate }) => {
  const { wishlist } = useStore();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fade-in">
      <div className="mb-7">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">My Wishlist</h1>
        <p className="mt-1 text-sm text-slate-500">
          {wishlist.length} saved {wishlist.length === 1 ? 'item' : 'items'}
        </p>
      </div>

      {wishlist.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-20 px-4 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <Heart className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-slate-900">Your wishlist is empty</h2>
          <p className="mt-1 text-sm text-slate-500">
            Save products you love by clicking the heart icon while browsing.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/products')}
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Explore Products
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {wishlist.map((product) => (
            <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  );
};
