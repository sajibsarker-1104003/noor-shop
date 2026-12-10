'use client';
import { useState } from 'react';
import { api, day, taka, useData } from '@/lib/api';
import { Gate } from '@/components/auth';
import { ErrorText } from '@/components/ui';

const NEXT: Record<string, string> = { CONFIRMED: 'PACKED', PACKED: 'SHIPPED', SHIPPED: 'DELIVERED' };

function Dashboard() {
  const [tab, setTab] = useState<'orders' | 'products' | 'add'>('orders');
  const orders = useData<any[]>('/vendor/orders');
  const products = useData<any[]>('/vendor/products');
  const categories = useData<any[]>('/categories');
  const [message, setMessage] = useState('');
  const [variants, setVariants] = useState([0]);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      setMessage('');
      await Promise.all([orders.reload(), products.reload()]);
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  async function addProduct(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const text = (k: string) => String(f.get(k) ?? '').trim();
    await run(async () => {
      await api('/vendor/products', 'POST', {
        name: text('name'), description: text('description'), imageUrl: text('imageUrl'),
        categoryId: text('categoryId') || undefined,
        variants: variants.map((i) => ({ sku: text(`sku${i}`), name: text(`vname${i}`), price: Number(f.get(`price${i}`)), stock: Number(f.get(`stock${i}`)) })),
      });
      form.reset();
      setVariants([0]);
      setTab('products');
    });
  }

  function adjust(variantId: string) {
    const change = Number(prompt('Stock change (e.g. 10 or -2)'));
    if (!change) return;
    const reason = prompt('Reason', 'Restock');
    if (reason) void run(() => api(`/vendor/variants/${variantId}/stock`, 'POST', { change, reason }));
  }

  function reprice(variantId: string, current: number) {
    const price = Number(prompt('New price (taka)', String(current)));
    if (price) void run(() => api(`/vendor/variants/${variantId}/price`, 'PATCH', { price }));
  }

  return (
    <div className="space-y-3">
      <h1 className="title">Seller dashboard</h1>
      <div className="flex gap-2">
        {(['orders', 'products', 'add'] as const).map((t) => (
          <button key={t} className={tab === t ? 'btn' : 'btn-light'} onClick={() => setTab(t)}>{t === 'add' ? 'Add product' : t === 'orders' ? 'Orders' : 'Products'}</button>
        ))}
      </div>
      <ErrorText text={message || orders.error || products.error} />

      {tab === 'orders' && orders.data?.map((o) => (
        <div key={o.id} className="card">
          <div className="flex justify-between"><b>#{o.orderId.slice(0, 8)} · {day(o.createdAt)}</b><span className="badge">{o.status}</span></div>
          <p className="text-sm">{o.delivery.name}, {o.delivery.phone}, {o.delivery.address}, {o.delivery.city}</p>
          <ul className="my-2 text-sm">{o.items.map((i: any) => <li key={i.id}>{i.sku} · {i.productName} × {i.quantity}</li>)}</ul>
          <div className="flex items-center gap-2">
            <span className="mr-auto font-semibold">{taka(o.subtotal)}</span>
            {NEXT[o.status] && <button className="btn" onClick={() => run(() => api(`/vendor/orders/${o.id}/status`, 'PATCH', { status: NEXT[o.status] }))}>Mark {NEXT[o.status].toLowerCase()}</button>}
            {['CONFIRMED', 'PACKED'].includes(o.status) && <button className="btn-light text-red-700" onClick={() => confirm('Cancel this package?') && run(() => api(`/vendor/orders/${o.id}/status`, 'PATCH', { status: 'CANCELLED' }))}>Cancel</button>}
          </div>
        </div>
      ))}
      {tab === 'orders' && orders.data && !orders.data.length && <p>No orders yet.</p>}

      {tab === 'products' && products.data?.map((p) => (
        <div key={p.id} className="card">
          <div className="flex justify-between">
            <b>{p.name} {!p.active && <span className="badge">hidden</span>}</b>
            <button className="btn-light" onClick={() => run(() => p.active ? api(`/vendor/products/${p.id}`, 'DELETE') : api(`/vendor/products/${p.id}/restore`, 'POST'))}>{p.active ? 'Hide' : 'Show'}</button>
          </div>
          {p.variants.map((v: any) => (
            <div key={v.id} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="mr-auto">{v.sku} · {v.name} · {taka(v.price)} · stock {v.stock} (reserved {v.reserved})</span>
              <button className="btn-light" onClick={() => reprice(v.id, v.price)}>Price</button>
              <button className="btn-light" onClick={() => adjust(v.id)}>Stock</button>
            </div>
          ))}
        </div>
      ))}

      {tab === 'add' && (
        <form onSubmit={addProduct} className="card max-w-2xl space-y-3">
          <input className="input" name="name" placeholder="Product name" minLength={2} required />
          <textarea className="input" name="description" placeholder="Description" />
          <input className="input" name="imageUrl" type="url" placeholder="Image URL (optional)" />
          <select className="input" name="categoryId" aria-label="Category">
            <option value="">No category</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {variants.map((i) => (
            <div key={i} className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <input className="input" name={`sku${i}`} placeholder="SKU" required />
              <input className="input" name={`vname${i}`} placeholder="Variant (size/colour)" required />
              <input className="input" name={`price${i}`} type="number" min={1} placeholder="Price" required />
              <input className="input" name={`stock${i}`} type="number" min={0} placeholder="Stock" required />
            </div>
          ))}
          <button type="button" className="btn-light" onClick={() => setVariants([...variants, variants.length])}>+ Variant</button>
          <button className="btn ml-2">Save product</button>
        </form>
      )}
    </div>
  );
}

export default function VendorPage() {
  return <Gate role="VENDOR"><Dashboard /></Gate>;
}
