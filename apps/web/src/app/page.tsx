'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Search, SlidersHorizontal, Sparkles, Truck, ShieldCheck, RotateCcw, ArrowRight, X } from 'lucide-react';
import { useData } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText, ProductCard, ProductSkeleton } from '@/components/ui';
import { FadeIn, PageTransition, StaggerGrid, StaggerItem } from '@/components/motion';

export default function Home() {
  const { wishlistIds, toggleWishlist } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const [query, setQuery] = useState({
    search: '',
    categoryId: '',
    sort: 'new',
    minPrice: '',
    maxPrice: '',
    featured: false,
    page: 1,
  });

  const params = new URLSearchParams({ page: String(query.page), sort: query.sort });
  if (query.search) params.set('search', query.search);
  if (query.categoryId) params.set('categoryId', query.categoryId);
  if (query.minPrice) params.set('minPrice', query.minPrice);
  if (query.maxPrice) params.set('maxPrice', query.maxPrice);
  if (query.featured) params.set('featured', 'true');

  const { data, loading, error } = useData(`/products?${params}`);
  const categories = useData<any[]>('/categories');

  const activeFiltersCount = [query.categoryId, query.minPrice, query.maxPrice, query.featured].filter(Boolean).length;

  function resetAll() {
    setSearchInput('');
    setMinPrice('');
    setMaxPrice('');
    setQuery({ search: '', categoryId: '', sort: 'new', minPrice: '', maxPrice: '', featured: false, page: 1 });
  }

  return (
    <PageTransition className="space-y-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative z-10 max-w-2xl">
          <FadeIn>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-800/60 px-3.5 py-1 text-xs font-semibold text-emerald-200 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Use code <b className="text-white">NOOR10</b> for 10% off your first order
            </span>
          </FadeIn>
          <FadeIn delay={0.08}>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl sm:leading-[1.12]">
              Many trusted shops, <span className="text-emerald-300">one effortless cart.</span>
            </h1>
          </FadeIn>
          <FadeIn delay={0.14}>
            <p className="mt-3 text-sm sm:text-base text-emerald-100/90 leading-relaxed">
              Discover authentic fashion, smart gadgets, and artisan homeware from verified sellers across Bangladesh. Pay Cash on Delivery or mobile wallet.
            </p>
          </FadeIn>
          <FadeIn delay={0.2} className="mt-6 flex flex-wrap items-center gap-3">
            <a href="#catalog" className="btn bg-white text-emerald-950 hover:bg-emerald-50 shadow-lg">
              Shop Now <ArrowRight className="h-4 w-4" />
            </a>
            <Link href="/shops" className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-800/40 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-emerald-800/70">
              Browse Verified Shops
            </Link>
          </FadeIn>
        </div>

        {/* Trust Badges Strip */}
        <div className="relative z-10 mt-8 grid grid-cols-1 gap-3 border-t border-white/10 pt-6 text-xs text-emerald-100 sm:grid-cols-3">
          <div className="flex items-center gap-2.5">
            <Truck className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>৳60 Dhaka · ৳120 Nationwide Delivery</span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>100% Admin-Verified Local Sellers</span>
          </div>
          <div className="flex items-center gap-2.5">
            <RotateCcw className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>7-Day Hassle-Free Return Policy</span>
          </div>
        </div>
      </section>

      {/* Category Pills */}
      {categories.data && categories.data.length > 0 && (
        <section aria-label="Categories" className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setQuery({ ...query, categoryId: '', page: 1 })}
            className={`shrink-0 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition ${
              !query.categoryId ? 'bg-emerald-700 text-white shadow-sm' : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            All Items
          </button>
          {categories.data.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setQuery({ ...query, categoryId: query.categoryId === c.id ? '' : c.id, page: 1 })}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                query.categoryId === c.id ? 'bg-emerald-700 text-white shadow-sm' : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              <span>{c.icon || '🛍️'}</span>
              <span>{c.name}</span>
            </button>
          ))}
        </section>
      )}

      {/* Search, Sort & Filter Toolbar */}
      <section id="catalog" className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <form
            className="relative flex flex-1 gap-2"
            onSubmit={(e) => { e.preventDefault(); setQuery({ ...query, search: searchInput, page: 1 }); }}
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                className="input pl-10"
                placeholder="Search products, tags, or descriptions..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <button className="btn shrink-0">Search</button>
          </form>

          <div className="flex items-center gap-2">
            <select
              aria-label="Sort products"
              className="input w-full sm:w-44"
              value={query.sort}
              onChange={(e) => setQuery({ ...query, sort: e.target.value, page: 1 })}
            >
              <option value="new">Featured & Newest</option>
              <option value="rating">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`btn-light shrink-0 ${showFilters || activeFiltersCount > 0 ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : ''}`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="rounded-full bg-emerald-700 px-1.5 text-[11px] font-bold text-white">{activeFiltersCount}</span>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Filter Drawer */}
        {showFilters && (
          <div className="card grid grid-cols-1 gap-4 bg-stone-50/70 sm:grid-cols-4 items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">Min Price (৳)</label>
              <input type="number" min={0} className="input" placeholder="e.g. 500" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">Max Price (৳)</label>
              <input type="number" min={0} className="input" placeholder="e.g. 5000" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
            </div>
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={query.featured}
                onChange={(e) => setQuery({ ...query, featured: e.target.checked, page: 1 })}
                className="h-4 w-4 accent-emerald-700"
              />
              Featured items only
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn flex-1"
                onClick={() => setQuery({ ...query, minPrice, maxPrice, page: 1 })}
              >
                Apply
              </button>
              <button type="button" className="btn-light" onClick={resetAll} title="Clear all filters">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      <ErrorText text={error} />

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <ProductSkeleton key={i} />)}
        </div>
      ) : data && !data.data.length ? (
        <div className="card py-16 text-center">
          <p className="text-lg font-semibold text-stone-800">No matching products found</p>
          <p className="mt-1 text-sm text-stone-500">Try clearing your search terms or adjusting the price range.</p>
          <button type="button" onClick={resetAll} className="btn-light mt-4">Reset Filters</button>
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {data?.data.map((p: any) => (
            <StaggerItem key={p.id}>
              <ProductCard p={p} isSaved={wishlistIds.has(p.id)} onToggleSave={toggleWishlist} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4 text-sm">
          <button
            className="btn-light"
            disabled={query.page <= 1}
            onClick={() => setQuery({ ...query, page: query.page - 1 })}
          >
            Previous
          </button>
          <span className="rounded-xl bg-white px-4 py-2 font-semibold text-stone-700 border border-stone-200">
            Page {query.page} of {data.totalPages}
          </span>
          <button
            className="btn-light"
            disabled={query.page >= data.totalPages}
            onClick={() => setQuery({ ...query, page: query.page + 1 })}
          >
            Next
          </button>
        </div>
      )}
    </PageTransition>
  );
}
