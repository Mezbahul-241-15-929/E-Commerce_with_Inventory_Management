import React, { useEffect, useState } from 'react';
import {
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Truck,
  ShieldCheck,
  RotateCcw,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Product, ProductReview } from '../types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatCurrency } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import { CartQuantityControl } from '../components/CartQuantityControl';

interface ProductDetailsPageProps {
  idOrSlug: string;
  onNavigate: (path: string) => void;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({ idOrSlug, onNavigate }) => {
  const { user } = useAuth();
  const { cart, addToCart, toggleWishlist, isInWishlist } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'description' | 'specs' | 'reviews'>('description');

  // Review form
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setReviewAuthor(user?.fullName || '');
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setQuantity(1);
    setActiveTab('description');

    (async () => {
      try {
        const res = await apiRequest<{ ok: boolean; product: Product; related: Product[] }>(
          `/api/products/${encodeURIComponent(idOrSlug)}`
        );
        if (!cancelled) {
          setProduct(res.product);
          setRelated(res.related || []);
          const allImgs = res.product.images?.length ? res.product.images : res.product.image ? [res.product.image] : [];
          setSelectedImage(allImgs[0] || '');
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Product not found.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [idOrSlug]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ ok: boolean; review: ProductReview }>(
        `/api/products/${product.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            authorName: reviewAuthor.trim(),
            rating: reviewRating,
            comment: reviewComment.trim(),
          }),
        }
      );
      setProduct((prev) =>
        prev
          ? {
              ...prev,
              reviewCount: (prev.reviewCount || 0) + 1,
              reviews: [res.review, ...(prev.reviews || [])],
            }
          : prev
      );
      setReviewComment('');
      setReviewRating(5);
      toast.success('Thank you for your review!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6 h-4 w-56 animate-pulse rounded bg-slate-200" />
        <div className="grid animate-pulse gap-10 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="aspect-square rounded-2xl bg-slate-200" />
            <div className="flex gap-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-16 w-16 rounded-lg bg-slate-200" />
              ))}
            </div>
          </div>
          <div className="space-y-5 py-2">
            <div className="h-4 w-32 rounded bg-slate-200" />
            <div className="h-8 w-3/4 rounded bg-slate-200" />
            <div className="h-4 w-48 rounded bg-slate-200" />
            <div className="h-9 w-44 rounded bg-slate-200" />
            <div className="space-y-2">
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-2/3 rounded bg-slate-100" />
            </div>
            <div className="h-5 w-40 rounded bg-slate-200" />
            <div className="flex gap-3">
              <div className="h-11 w-32 rounded-lg bg-slate-200" />
              <div className="h-11 flex-1 rounded-lg bg-slate-200" />
            </div>
            <div className="h-11 w-full rounded-lg bg-slate-200" />
          </div>
        </div>
        <div className="mt-12 h-12 animate-pulse rounded-lg bg-slate-100" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Product not found</h1>
        <p className="mt-2 text-sm text-slate-500">{error || 'This item may have been removed.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/products')}
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </button>
      </div>
    );
  }

  const gallery = Array.from(
    new Set([product.image, ...(product.images || [])].filter(Boolean))
  );
  const saved = isInWishlist(product.id);
  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > product.price);
  const discountPct = hasDiscount
    ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
    : 0;
  const specEntries = product.specs && typeof product.specs === 'object' ? Object.entries(product.specs) : [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-9 animate-fade-in">
      {/* Breadcrumb */}
      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <button type="button" onClick={() => onNavigate('/')} className="hover:text-slate-900">
          Home
        </button>
        <span>/</span>
        <button type="button" onClick={() => onNavigate('/products')} className="hover:text-slate-900">
          Products
        </button>
        {product.category && (
          <>
            <span>/</span>
            <button
              type="button"
              onClick={() =>
                onNavigate(`/categories/${encodeURIComponent(product.category!.slug || product.category!.id)}`)
              }
              className="hover:text-slate-900"
            >
              {product.category.name}
            </button>
          </>
        )}
        <span>/</span>
        <span className="text-slate-900 font-medium truncate max-w-65">{product.name}</span>
      </nav>

      {/* Main product block */}
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="relative aspect-4/3 sm:aspect-square rounded-xl border border-slate-100 bg-slate-50 overflow-hidden">
            {selectedImage ? (
              <img
                src={selectedImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-300">
                <ShoppingBag className="h-14 w-14" />
              </div>
            )}
            {hasDiscount && (
              <span className="absolute left-3 top-3 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white">
                Save {discountPct}%
              </span>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((imgUrl) => (
                <button
                  key={imgUrl}
                  type="button"
                  onClick={() => setSelectedImage(imgUrl)}
                  className={`h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-lg border overflow-hidden transition-all ${
                    selectedImage === imgUrl
                      ? 'border-slate-900 ring-2 ring-slate-900/15'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <img src={imgUrl} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="lg:col-span-6 flex flex-col">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            {product.brand && <span>{product.brand.name}</span>}
            {product.brand && product.category && <span className="text-slate-300">·</span>}
            {product.category && <span className="text-slate-500 font-medium">{product.category.name}</span>}
          </div>

          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 leading-tight">
            {product.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-1">
              <div className="flex text-amber-500">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className="h-3.5 w-3.5"
                    fill={n <= Math.round(product.rating || 5) ? 'currentColor' : 'none'}
                  />
                ))}
              </div>
              <span className="font-semibold text-slate-900 ml-1">{(product.rating || 5).toFixed(1)}</span>
              <span className="text-slate-400">({product.reviewCount || 0} reviews)</span>
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-500">SKU: {product.sku}</span>
          </div>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-950">
              {formatCurrency(product.price)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-lg text-slate-400 line-through">
                  {formatCurrency(product.compareAtPrice!)}
                </span>
                <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                  -{discountPct}%
                </span>
              </>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.description}</p>

          {/* Availability */}
          <div className="mt-5 flex items-center gap-2 text-sm">
            {product.stock > 0 ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span className="font-medium text-emerald-700">
                  In Stock ({product.stock} available)
                </span>
              </>
            ) : (
              <span className="font-medium text-red-600">Currently Out of Stock</span>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {cart.some((item) => item.productId === product.id) ? (
              <CartQuantityControl product={product} className="h-11 flex-1 min-w-50 text-sm" />
            ) : (
              <>
                <div className="flex h-11 items-center rounded-lg border border-slate-300 bg-white">
                  <button
                    type="button"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-full w-10 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold text-slate-900">{quantity}</span>
                  <button
                    type="button"
                    disabled={quantity >= product.stock}
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    className="flex h-full w-10 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => addToCart(product, quantity, true)}
                  className="flex h-11 flex-1 min-w-40 items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add to Cart
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              className={`flex h-11 w-11 items-center justify-center rounded-lg border transition-colors ${
                saved
                  ? 'border-red-200 bg-red-50 text-red-600'
                  : 'border-slate-300 text-slate-600 hover:border-slate-400 hover:text-red-500'
              }`}
              aria-label="Save to wishlist"
            >
              <Heart className="h-5 w-5" fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={async () => {
              await addToCart(product, quantity, false);
              onNavigate('/checkout');
            }}
            className="mt-3 h-11 w-full rounded-lg border border-slate-900 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            Buy Now
          </button>

          {/* Service guarantees */}
          <div className="mt-7 grid grid-cols-3 gap-3 border-t border-slate-100 pt-5 text-center">
            <div className="rounded-lg bg-slate-50 p-3">
              <Truck className="mx-auto h-4 w-4 text-slate-700" />
              <p className="mt-1.5 text-[11px] font-semibold text-slate-800">Fast Delivery</p>
              <p className="text-[10px] text-slate-500">1–4 business days</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <ShieldCheck className="mx-auto h-4 w-4 text-slate-700" />
              <p className="mt-1.5 text-[11px] font-semibold text-slate-800">100% Authentic</p>
              <p className="text-[10px] text-slate-500">Official warranty</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <RotateCcw className="mx-auto h-4 w-4 text-slate-700" />
              <p className="mt-1.5 text-[11px] font-semibold text-slate-800">7-Day Returns</p>
              <p className="text-[10px] text-slate-500">Hassle-free support</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs: Description, Specifications, Reviews */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex border-b border-slate-200 overflow-x-auto">
          {[
            { id: 'description', label: 'Description' },
            { id: 'specs', label: `Specifications (${specEntries.length})` },
            { id: 'reviews', label: `Reviews (${product.reviews?.length || 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-6 py-4 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-slate-900 text-slate-950'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8">
          {activeTab === 'description' && (
            <div className="max-w-3xl space-y-3 text-sm leading-7 text-slate-600">
              <p>{product.description || 'High quality product available at ISMAIL TRADING.'}</p>
              {product.tags?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-3">
                  {product.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'specs' && (
            specEntries.length === 0 ? (
              <p className="text-sm text-slate-500">No detailed specifications listed for this product.</p>
            ) : (
              <div className="max-w-2xl divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {specEntries.map(([key, value]) => (
                  <div key={key} className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
                    <span className="font-medium text-slate-500">{key}</span>
                    <span className="col-span-2 font-medium text-slate-900">{String(value)}</span>
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'reviews' && (
            <div className="grid lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                {(product.reviews || []).length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No customer reviews yet. Be the first to share your experience.
                  </p>
                ) : (
                  (product.reviews || []).map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{rev.authorName}</p>
                        <span className="text-xs text-slate-400">
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="mt-1 flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className="h-3.5 w-3.5"
                            fill={n <= rev.rating ? 'currentColor' : 'none'}
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={submitReview}
                className="lg:col-span-5 h-fit rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4"
              >
                <h3 className="text-sm font-bold text-slate-900">Write a Review</h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Your Name</label>
                  <input
                    required
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="Full name"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Rating</label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setReviewRating(n)}
                        className="p-1 text-amber-500"
                        aria-label={`Rate ${n} stars`}
                      >
                        <Star className="h-5 w-5" fill={n <= reviewRating ? 'currentColor' : 'none'} />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Your Review</label>
                  <textarea
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share what you liked or disliked..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="h-10 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* Related products */}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-slate-950 mb-5">You Might Also Like</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
