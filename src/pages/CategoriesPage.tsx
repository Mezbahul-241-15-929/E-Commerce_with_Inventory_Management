import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface CategoriesPageProps {
  onNavigate: (path: string) => void;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({ onNavigate }) => {
  const { categories, catalogLoading } = useStore();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fade-in">
      <div className="mb-5 sm:mb-8">
        <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-950">
          All Categories
        </h1>
        <p className="mt-1 text-xs sm:mt-1.5 sm:text-sm text-slate-500">
          Explore our curated departments to find exactly what you need.
        </p>
      </div>

      {catalogLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 sm:h-64 rounded-xl sm:rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate(`/categories/${encodeURIComponent(cat.slug || cat.id)}`)}
              className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-all hover:border-slate-300 hover:shadow-md sm:rounded-2xl"
            >
              <div className="aspect-4/3 bg-slate-100 overflow-hidden sm:aspect-16/10">
                {cat.image && (
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
              </div>
              <div className="flex flex-1 flex-col p-3 sm:p-5">
                <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                  <h2 className="line-clamp-1 text-sm font-bold text-slate-950 group-hover:text-blue-700 sm:text-lg">
                    {cat.name}
                  </h2>
                  <span className="text-[10px] font-medium text-slate-500 sm:text-xs">
                    {cat.productCount ?? 0} items
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 sm:mt-1.5 sm:text-sm">{cat.description}</p>
                <span className="mt-auto inline-flex items-center gap-1 pt-2 text-[10px] font-semibold text-slate-900 group-hover:text-blue-700 sm:pt-4 sm:text-xs">
                  Shop category <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
