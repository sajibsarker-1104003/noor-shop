'use client';
import Link from 'next/link';
import { useState } from 'react';
import { taka, useData } from '@/lib/api';
import { ErrorText, Thumb } from '@/components/ui';

export default function Home() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ search: '', categoryId: '', page: 1 });
  const params = new URLSearchParams({ page: String(query.page) });
  if (query.search) params.set('search', query.search);
  if (query.categoryId) params.set('categoryId', query.categoryId);
  const { data, error } = useData(`/products?${params}`);
  const categories = useData<any[]>('/categories');

  return (
    <>
      <section className="mb-6 rounded-2xl bg-emerald-800 px-6 py-10 text-white">
        <h1 className="text-3xl font-bold">Many shops, one cart.</h1>
        <p className="mt-2 text-emerald-100">Order from different sellers and pay cash on delivery.</p>
      </section>
      <form className="mb-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setQuery({ ...query, search, page: 1 }); }}>
        <input className="input max-w-xs" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input max-w-48" aria-label="Category" value={query.categoryId} onChange={(e) => setQuery({ ...query, categoryId: e.target.value, page: 1 })}>
          <option value="">All categories</option>
          {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="btn">Search</button>
      </form>
      <ErrorText text={error} />
      {data && !data.data.length && <p>No products found.</p>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {data?.data.map((p: any) => (
          <Link key={p.id} href={`/products/${p.id}`} className="card hover:shadow-md">
            <Thumb src={p.imageUrl} name={p.name} />
            <h2 className="mt-3 font-semibold">{p.name}</h2>
            <p className="text-xs text-stone-500">{p.vendor.shopName}</p>
            {p.variants.length > 0 && <p className="mt-1 font-bold text-emerald-700">{taka(Math.min(...p.variants.map((v: any) => v.price)))}</p>}
          </Link>
        ))}
      </div>
      {data && data.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm">
          <button className="btn-light" disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button>
          {query.page} / {data.totalPages}
          <button className="btn-light" disabled={query.page >= data.totalPages} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button>
        </div>
      )}
    </>
  );
}
