import React from 'react';

export const ProductGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
      >
        <div className="relative aspect-4/3 animate-pulse bg-slate-200">
          <div className="absolute left-2.5 top-2.5 h-5 w-12 rounded-md bg-slate-300" />
          <div className="absolute right-2.5 top-2.5 h-8 w-8 rounded-full bg-slate-300" />
        </div>
        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-10 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="mt-2 space-y-1.5">
            <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="mt-auto space-y-2.5 pt-3">
            <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
            <div className="h-9 w-full animate-pulse rounded-lg bg-slate-300" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const ProductListSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="space-y-3.5" aria-label="Loading products" aria-busy="true">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row">
        <div className="h-44 animate-pulse rounded-lg bg-slate-200 sm:h-32 sm:w-40 sm:shrink-0" />
        <div className="flex flex-1 flex-col gap-3 py-1">
          <div className="h-3 w-32 animate-pulse rounded bg-slate-200" />
          <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
          <div className="space-y-2">
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="mt-auto flex items-center justify-between gap-3 pt-2">
            <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
            <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-200" />
          </div>
        </div>
      </div>
    ))}
  </div>
);
