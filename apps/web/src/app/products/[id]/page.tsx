'use client';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, taka, useData } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText, Thumb } from '@/components/ui';

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { data: p, error } = useData(`/products/${id}`);
  const { user } = useAuth();
  const router = useRouter();
  const [chosen, setChosen] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  if (!p) return error ? <ErrorText text={error} /> : <p>Loading…</p>;

  const variant = p.variants.find((v: any) => v.id === chosen) ?? p.variants[0];
  const available = variant ? variant.stock - variant.reserved : 0;

  async function add() {
    if (!user) return router.push('/login');
    try {
      await api('/cart', 'PUT', { variantId: variant.id, quantity });
      router.push('/cart');
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <Thumb src={p.imageUrl} name={p.name} />
      <div>
        <h1 className="title">{p.name}</h1>
        <p className="text-sm text-stone-500">Sold by {p.vendor.shopName}</p>
        {variant && <p className="my-3 text-2xl font-bold text-emerald-700">{taka(variant.price)}</p>}
        <p className="mb-4 whitespace-pre-line">{p.description}</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {p.variants.map((v: any) => (
            <button key={v.id} className={`btn-light ${v.id === variant.id ? 'border-emerald-700! bg-emerald-50!' : ''}`} onClick={() => { setChosen(v.id); setQuantity(1); }}>{v.name}</button>
          ))}
        </div>
        <p className="mb-3 text-sm">{available > 0 ? `${available} in stock` : 'Out of stock'}</p>
        <div className="flex gap-2">
          <input className="input w-24" aria-label="Quantity" type="number" min={1} max={Math.min(available, 100)} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
          <button className="btn" disabled={available < 1 || (!!user && user.role !== 'CUSTOMER')} onClick={add}>Add to cart</button>
        </div>
        <ErrorText text={message} />
      </div>
    </div>
  );
}
