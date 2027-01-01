import React, { useEffect, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  X,
  Grid2X2,
  List,
  ShoppingBag,
  Heart,
  Star,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatCurrency } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton, ProductListSkeleton } from '../components/ProductSkeleton';
import { CartQuantityControl } from '../components/CartQuantityControl';

interface ProductsPageProps {
  onNavigate: (path: string) => void;
  initialCategory?: string;
  queryString?: string;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  onNavigate,
  initialCategory,
  queryString = '',
}) => {
  const { categories, brands, toggleWishlist, isInWishlist } = useStore();
  const params = new URLSearchParams(queryString);

  const [search, setSearch] = useState(params.get('search') || '');
  const [category, setCategory] = useState(initialCategory || params.get('category') || 'all');
  const [brand, setBrand] = useState(params.get('brand') || 'all');
  const [minPrice, setMinPrice] = useState(params.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') || '');
  const [onSale, setOnSale] = useState(params.get('onSale') === 'true');
  const [bestSeller, setBestSeller] = useState(params.get('bestSeller') === 'true');
  const [inStock, setInStock] = useState(params.get('inStock') === 'true');
  const [sort, setSort] = useState(params.get('sort') || 'popular');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Sync when route query string or category changes
  useEffect(() => {
    const p = new URLSearchParams(queryString);
    if (initialCategory) setCategory(initialCategory);
    else if (p.get('category')) setCategory(p.get('category') || 'all');
    else setCategory('all');

    setSearch(p.get('search') || '');
    setBrand(p.get('brand') || 'all');
    setOnSale(p.get('onSale') === 'true');
    setBestSeller(p.get('bestSeller') === 'true');
    if (p.get('sort')) setSort(p.get('sort')!);
    setPage(1);
  }, [initialCategory, queryString]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const timer = window.setTimeout(async () => {
      try {
        const qs = new URLSearchParams();
        if (search.trim()) qs.set('search', search.trim());
        if (category && category !== 'all') qs.set('category', category);
        if (brand && brand !== 'all') qs.set('brand', brand);
        if (minPrice.trim()) qs.set('minPrice', minPrice.trim());
        if (maxPrice.trim()) qs.set('maxPrice', maxPrice.trim());
        if (onSale) qs.set('onSale', 'true');
        if (bestSeller) qs.set('bestSeller', 'true');
        if (inStock) qs.set('inStock', 'true');
        qs.set('sort', sort);
        qs.set('page', String(page));
        qs.set('limit', '12');

        const res = await apiRequest<{
          ok: boolean;
          products: Product[];
          pagination: { total: number; totalPages: number };
        }>(`/api/products?${qs.toString()}`);
        if (!cancelled) {
          setProducts(res.products || []);
          setTotal(res.pagination?.total ?? 0);
          setTotalPages(res.pagination?.totalPages ?? 1);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Could not load products.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search, category, brand, minPrice, maxPrice, onSale, bestSeller, inStock, sort, page]);

  const activeCategoryObj = categories.find(
    (c) => c.id === category || c.slug === category
  );

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setBrand('all');
    setMinPrice('');
    setMaxPrice('');
    setOnSale(false);
    setBestSeller(false);
    setInStock(false);
    setSort('popular');
    setPage(1);
    onNavigate('/products');
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    category !== 'all' ||
    brand !== 'all' ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    onSale ||
    bestSeller ||
    inStock;

  const filtersContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-slate-500" />
          Filters
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-blue-700 hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Search */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-2">Search</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Keyword or SKU..."
            className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* Categories */}
      <div>
        <p className="text-xs font-semibold text-slate-700 mb-2">Category</p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setPage(1);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
              category === 'all'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>All Categories</span>
          </button>
          {categories.map((cat) => {
            const active = category === cat.id || category === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.slug || cat.id);
                  setPage(1);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  active
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span className={active ? 'text-slate-300' : 'text-slate-400'}>
                  {cat.productCount ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Brands */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-2">Brand</label>
        <select
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value);
            setPage(1);
          }}
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        >
          <option value="all">All Brands</option>
          {brands.map((br) => (
            <option key={br.id} value={br.slug || br.id}>
              {br.name} ({br.productCount ?? 0})
            </option>
          ))}
        </select>
      </div>

      {/* Price range */}
      <div>
        <p className="text-xs font-semibold text-slate-700 mb-2">Price Range (৳)</p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Min"
            className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs focus:border-slate-900 focus:outline-none"
          />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            placeholder="Max"
            className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* Quick toggles */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        {[
          { label: 'On Sale Only', checked: onSale, set: setOnSale },
          { label: 'Best Sellers', checked: bestSeller, set: setBestSeller },
          { label: 'In Stock Only', checked: inStock, set: setInStock },
        ].map((item) => (
          <label key={item.label} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => {
                item.set(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-9 animate-fade-in">
      {/* Breadcrumb & title */}
      <div className="mb-6">
        <nav className="flex items-center gap-2 text-xs text-slate-500">
          <button type="button" onClick={() => onNavigate('/')} className="hover:text-slate-900">
            Home
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => onNavigate('/products')}
            className={activeCategoryObj ? 'hover:text-slate-900' : 'text-slate-900 font-medium'}
          >
            Products
          </button>
          {activeCategoryObj && (
            <>
              <span>/</span>
              <span className="text-slate-900 font-medium">{activeCategoryObj.name}</span>
            </>
          )}
        </nav>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
          {activeCategoryObj
            ? activeCategoryObj.name
            : onSale
            ? 'Deals & Offers'
            : bestSeller
            ? 'Best Sellers'
            : search
            ? `Results for "${search}"`
            : 'All Products'}
        </h1>
        {activeCategoryObj?.description && (
          <p className="mt-1 text-sm text-slate-500 max-w-2xl">{activeCategoryObj.description}</p>
        )}
      </div>

      <div className="grid lg:grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block sticky top-32 rounded-xl border border-slate-200 bg-white p-5">
          {filtersContent}
        </aside>

        {/* Results */}
        <div className="min-w-0">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 mb-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
              </button>
              <p className="text-xs sm:text-sm text-slate-600">
                <span className="font-semibold text-slate-950">{total}</span> products
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                aria-label="Sort products"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
              >
                <option value="popular">Most Popular</option>
                <option value="newest">Newest</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
                <option value="name">Name: A–Z</option>
              </select>

              <div className="hidden sm:flex rounded-lg border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`flex h-9 w-9 items-center justify-center ${
                    viewMode === 'grid' ? 'bg-slate-900 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                  aria-label="Grid view"
                >
                  <Grid2X2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`flex h-9 w-9 items-center justify-center ${
                    viewMode === 'list' ? 'bg-slate-900 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                  aria-label="List view"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            viewMode === 'grid' ? <ProductGridSkeleton count={8} /> : <ProductListSkeleton count={6} />
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white py-20 px-4 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">No matching products</h3>
              <p className="mt-1 text-sm text-slate-500">
                Try adjusting your search query or clearing a few filters.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 h-10 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 gap-3.5 sm:gap-5">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
              ))}
            </div>
          ) : (
            <div className="space-y-3.5">
              {products.map((product) => {
                const saved = isInWishlist(product.id);
                const detailUrl = `/products/${encodeURIComponent(product.slug || product.id)}`;
                return (
                  <article
                    key={product.id}
                    className="flex flex-col sm:flex-row gap-4 rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(detailUrl)}
                      className="h-44 sm:h-32 sm:w-40 shrink-0 rounded-lg bg-slate-100 overflow-hidden"
                    >
                      <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
                    </button>
                    <div className="flex flex-1 flex-col min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{product.brand?.name || product.category?.name}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Star className="h-3 w-3 text-amber-500" fill="currentColor" />
                          {product.rating.toFixed(1)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(detailUrl)}
                        className="mt-1 text-left text-base font-semibold text-slate-900 hover:text-blue-700"
                      >
                        {product.name}
                      </button>
                      <p className="mt-1 text-sm text-slate-500 line-clamp-2">{product.description}</p>
                      <div className="mt-auto pt-3 flex items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-bold text-slate-950">
                            {formatCurrency(product.price)}
                          </span>
                          {product.compareAtPrice && product.compareAtPrice > product.price && (
                            <span className="text-xs text-slate-400 line-through">
                              {formatCurrency(product.compareAtPrice)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleWishlist(product)}
                            className={`flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 ${
                              saved ? 'text-red-500' : 'text-slate-500 hover:text-red-500'
                            }`}
                            aria-label="Wishlist"
                          >
                            <Heart className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                          </button>
                          <CartQuantityControl product={product} openDrawerOnAdd className="w-36 shrink-0" />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <span className="px-3 text-xs font-medium text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 lg:hidden flex justify-end"
          onMouseDown={() => setMobileFiltersOpen(false)}
        >
          <aside
            className="animate-drawer-in h-full w-full max-w-xs bg-white p-5 overflow-y-auto shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100">
              <span className="text-sm font-bold text-slate-900">Filter Products</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200"
                aria-label="Close filters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {filtersContent}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 h-10 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white"
            >
              Show {total} Products
            </button>
          </aside>
        </div>
      )}
    </div>
  );
};
