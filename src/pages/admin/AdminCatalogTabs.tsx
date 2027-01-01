import React, { useEffect, useState } from 'react';
import {
  Edit2,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Brand, Category, Product } from '../../types';
import { apiRequest, formatCurrency } from '../../lib/api';
import { ImageUploader } from '../../components/ImageUploader';

interface AdminProductsTabProps {
  categories: Category[];
  brands: Brand[];
  onCatalogChanged: () => void;
}

const emptyProductForm = {
  name: '',
  sku: '',
  categoryId: '',
  brandId: '',
  price: '',
  compareAtPrice: '',
  stock: '0',
  minStockAlert: '5',
  description: '',
  status: 'active' as 'active' | 'inactive',
  featured: false,
  bestSeller: false,
  images: [] as string[],
};

export const AdminProductsTab: React.FC<AdminProductsTabProps> = ({
  categories,
  brands,
  onCatalogChanged,
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyProductForm);
  const [saving, setSaving] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; products: Product[] }>('/api/admin/products');
      setProducts(res.products || []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyProductForm, categoryId: categories[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      categoryId: p.categoryId,
      brandId: p.brandId || '',
      price: String(p.price),
      compareAtPrice: p.compareAtPrice != null ? String(p.compareAtPrice) : '',
      stock: String(p.stock),
      minStockAlert: String(p.minStockAlert ?? 5),
      description: p.description || '',
      status: p.status === 'inactive' ? 'inactive' : 'active',
      featured: Boolean(p.featured),
      bestSeller: Boolean(p.bestSeller),
      images: p.images?.length ? p.images : p.image ? [p.image] : [],
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        stock: Number(form.stock),
        minStockAlert: Number(form.minStockAlert || 5),
        brandId: form.brandId || null,
        image: form.images[0] || '',
      };
      if (editing) {
        await apiRequest(`/api/admin/products/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Product updated');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Product created');
      }
      setModalOpen(false);
      await loadProducts();
      onCatalogChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const toggleFeatured = async (p: Product) => {
    try {
      await apiRequest(`/api/admin/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ featured: !p.featured }),
      });
      setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, featured: !x.featured } : x)));
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update featured flag');
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await apiRequest(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((x) => x.id !== p.id));
      toast.success('Product deleted');
      onCatalogChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete product');
    }
  };

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.sku} ${p.category?.name || ''} ${p.brand?.name || ''}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950">Products</h2>
          <p className="text-xs text-slate-500 mt-0.5">{products.length} total items in catalog</p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs focus:border-slate-900 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    Loading products...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No products found.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <img
                          src={p.image || 'https://placehold.co/80x80?text=No+Img'}
                          alt={p.name}
                          className="h-10 w-10 rounded-md object-cover bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate max-w-[220px]">{p.name}</p>
                          <p className="text-[11px] text-slate-400">SKU: {p.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.category?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-900">{formatCurrency(p.price)}</span>
                      {p.compareAtPrice && (
                        <span className="block text-[10px] text-slate-400 line-through">
                          {formatCurrency(p.compareAtPrice)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          p.stock === 0
                            ? 'text-red-600'
                            : p.stock <= p.minStockAlert
                            ? 'text-amber-600'
                            : 'text-slate-700'
                        }`}
                      >
                        {p.stock}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleFeatured(p)}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                          p.featured
                            ? 'border-amber-200 bg-amber-50 text-amber-500'
                            : 'border-slate-200 text-slate-300 hover:text-amber-500'
                        }`}
                        title="Toggle featured"
                      >
                        <Star className="h-3.5 w-3.5" fill={p.featured ? 'currentColor' : 'none'} />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          p.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
                          aria-label="Edit product"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-red-100 text-red-600 hover:bg-red-50"
                          aria-label="Delete product"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
          onMouseDown={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <h3 className="text-lg font-bold text-slate-950">
                {editing ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <select
                    value={form.brandId}
                    onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">None</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Price (৳) *</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Compare Price</label>
                  <input
                    type="number"
                    min="0"
                    value={form.compareAtPrice}
                    onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stock *</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Product Images</label>
                <ImageUploader
                  images={form.images}
                  onChange={(images) => setForm({ ...form, images })}
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  />
                  Featured on Homepage
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.bestSeller}
                    onChange={(e) => setForm({ ...form, bestSeller: e.target.checked })}
                  />
                  Mark as Best Seller
                </label>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

interface AdminCategoriesTabProps {
  categories: Category[];
  brands: Brand[];
  onRefresh: () => void;
}

export const AdminCategoriesTab: React.FC<AdminCategoriesTabProps> = ({
  categories,
  brands,
  onRefresh,
}) => {
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImg, setCatImg] = useState('');
  const [brandName, setBrandName] = useState('');
  const [brandDesc, setBrandDesc] = useState('');

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, code: catCode || undefined, description: catDesc, image: catImg || null, featured: true }),
      });
      setCatName('');
      setCatCode('');
      setCatDesc('');
      setCatImg('');
      toast.success('Category added');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add category');
    }
  };

  const deleteCategory = async (c: Category) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    try {
      await apiRequest(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
      toast.success('Category deleted');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete category');
    }
  };

  const addBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/brands', {
        method: 'POST',
        body: JSON.stringify({ name: brandName, description: brandDesc }),
      });
      setBrandName('');
      setBrandDesc('');
      toast.success('Brand added');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add brand');
    }
  };

  const deleteBrand = async (b: Brand) => {
    if (!window.confirm(`Delete brand "${b.name}"?`)) return;
    try {
      await apiRequest(`/api/admin/brands/${b.id}`, { method: 'DELETE' });
      toast.success('Brand deleted');
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete brand');
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      {/* Categories */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-950">Categories ({categories.length})</h2>
        <form onSubmit={addCategory} className="space-y-2.5 border-b border-slate-100 pb-4">
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              placeholder="Category name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="col-span-2 h-9 rounded-lg border border-slate-300 px-3 text-xs"
            />
            <input
              placeholder="Code (opt)"
              value={catCode}
              onChange={(e) => setCatCode(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 px-3 text-xs uppercase"
            />
          </div>
          <input
            placeholder="Short description"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
          />
          <input
            placeholder="Image URL (optional)"
            value={catImg}
            onChange={(e) => setCatImg(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
          />
          <button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-blue-700">
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between py-2.5 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {c.image && <img src={c.image} alt={c.name} className="h-9 w-9 rounded-md object-cover bg-slate-100" />}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{c.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {c.code} · {c.productCount ?? 0} product(s)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => deleteCategory(c)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-red-500 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Brands */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-950">Brands ({brands.length})</h2>
        <form onSubmit={addBrand} className="space-y-2.5 border-b border-slate-100 pb-4">
          <input
            required
            placeholder="Brand name"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
          />
          <input
            placeholder="Short description"
            value={brandDesc}
            onChange={(e) => setBrandDesc(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs"
          />
          <button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-blue-700">
            <Plus className="h-3.5 w-3.5" />
            Add Brand
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {brands.map((b) => (
            <div key={b.id} className="flex items-center justify-between py-2.5 gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{b.name}</p>
                <p className="text-[11px] text-slate-400">{b.productCount ?? 0} product(s)</p>
              </div>
              <button
                type="button"
                onClick={() => deleteBrand(b)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-red-500 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
