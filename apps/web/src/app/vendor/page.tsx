'use client';
import { useState } from 'react';
import { Package, ShoppingBag, PlusCircle, Store, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api, day, taka, useData } from '@/lib/api';
import { Gate, useAuth } from '@/components/auth';
import { ErrorText, StatusBadge } from '@/components/ui';
import { PageTransition } from '@/components/motion';

const NEXT: Record<string, string> = { CONFIRMED: 'PACKED', PACKED: 'SHIPPED', SHIPPED: 'DELIVERED' };

function Dashboard() {
  const { user, refreshUser, toast } = useAuth();
  const [tab, setTab] = useState<'orders' | 'products' | 'add' | 'settings'>('orders');
  const analytics = useData('/vendor/analytics');
  const orders = useData<any[]>('/vendor/orders');
  const products = useData<any[]>('/vendor/products');
  const categories = useData<any[]>('/categories');
  const [message, setMessage] = useState('');
  const [variants, setVariants] = useState([0]);

  async function run(action: () => Promise<unknown>, successMsg?: string) {
    try {
      await action();
      setMessage('');
      if (successMsg) toast(successMsg);
      await Promise.all([orders.reload(), products.reload(), analytics.reload()]);
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  async function addProduct(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const text = (k: string) => String(f.get(k) ?? '').trim();
    const tagsRaw = text('tags');
    await run(async () => {
      await api('/vendor/products', 'POST', {
        name: text('name'),
        description: text('description'),
        imageUrl: text('imageUrl'),
        categoryId: text('categoryId') || undefined,
        tags: tagsRaw ? tagsRaw.split(',').map((t) => t.trim()).filter(Boolean) : [],
        featured: f.get('featured') === 'on',
        variants: variants.map((i) => ({
          sku: text(`sku${i}`),
          name: text(`vname${i}`),
          price: Number(f.get(`price${i}`)),
          compareAtPrice: f.get(`compare${i}`) ? Number(f.get(`compare${i}`)) : undefined,
          stock: Number(f.get(`stock${i}`)),
        })),
      });
      form.reset();
      setVariants([0]);
      setTab('products');
    }, 'Product published!');
  }

  async function saveShopProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await run(async () => {
      await api('/vendor/profile', 'PATCH', Object.fromEntries(f));
      await refreshUser();
    }, 'Shop storefront updated!');
  }

  function adjust(variantId: string) {
    const change = Number(prompt('Stock change (e.g. +10 or -2)'));
    if (!change) return;
    const reason = prompt('Reason for adjustment', 'Restock');
    if (reason) void run(() => api(`/vendor/variants/${variantId}/stock`, 'POST', { change, reason }), 'Stock updated');
  }

  function reprice(variantId: string, current: number) {
    const price = Number(prompt('New selling price (taka)', String(current)));
    if (price) void run(() => api(`/vendor/variants/${variantId}/price`, 'PATCH', { price }), 'Price updated');
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="title">{user?.vendor?.shopName} · Seller Studio</h1>
          <p className="text-sm text-stone-500">Manage incoming orders, inventory levels, and shop branding.</p>
        </div>
      </div>

      {/* KPI Cards */}
      {analytics.data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card">
            <p className="text-xs font-semibold text-stone-500">Delivered Revenue</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">{taka(analytics.data.revenue)}</p>
          </div>
          <div className="card">
            <p className="text-xs font-semibold text-stone-500">In-Progress Pipeline</p>
            <p className="mt-1 text-2xl font-extrabold text-stone-900">{taka(analytics.data.pendingRevenue)}</p>
          </div>
          <div className="card">
            <p className="text-xs font-semibold text-stone-500">Active / Total Orders</p>
            <p className="mt-1 text-2xl font-extrabold text-stone-900">{analytics.data.activeOrders} / {analytics.data.totalOrders}</p>
          </div>
          <div className="card">
            <p className="text-xs font-semibold text-stone-500">Low Stock Alerts</p>
            <p className={`mt-1 text-2xl font-extrabold ${analytics.data.lowStockVariants.length > 0 ? 'text-amber-600' : 'text-stone-900'}`}>
              {analytics.data.lowStockVariants.length}
            </p>
          </div>
        </div>
      )}

      {/* Low Stock Banner */}
      {analytics.data?.lowStockVariants?.length > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs sm:text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <b>Low stock alert:</b>{' '}
            {analytics.data.lowStockVariants.map((v: any) => `${v.productName} (${v.name}: ${v.stock - v.reserved} left)`).join(', ')}
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: 'orders', label: 'Orders', icon: Package },
          { id: 'products', label: 'Catalog & Stock', icon: ShoppingBag },
          { id: 'add', label: 'Add Product', icon: PlusCircle },
          { id: 'settings', label: 'Shop Settings', icon: Store },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} className={tab === t.id ? 'btn shrink-0' : 'btn-light shrink-0'} onClick={() => setTab(t.id as any)}>
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <ErrorText text={message || orders.error || products.error} />

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.data?.map((o) => (
            <div key={o.id} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">#{o.orderId.slice(0, 8).toUpperCase()}</span>
                  <span className="text-xs text-stone-400">· {day(o.createdAt)}</span>
                </div>
                <StatusBadge status={o.status} />
              </div>

              <div className="text-sm text-stone-600">
                <b>{o.delivery.name}</b> · {o.delivery.phone} · {o.delivery.address}, {o.delivery.city}
                {o.orderNote && <span className="block text-xs italic text-stone-500">Note: {o.orderNote}</span>}
              </div>

              <ul className="rounded-xl bg-stone-50 p-3 text-sm space-y-1">
                {o.items.map((i: any) => (
                  <li key={i.id} className="flex justify-between">
                    <span><code className="text-xs text-stone-500">{i.sku}</code> · {i.productName} ({i.variantName}) × <b>{i.quantity}</b></span>
                    <span className="font-medium">{taka(i.unitPrice * i.quantity)}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="mr-auto text-base font-extrabold text-emerald-700">Subtotal: {taka(o.subtotal)}</span>
                {NEXT[o.status] && (
                  <button className="btn" onClick={() => run(() => api(`/vendor/orders/${o.id}/status`, 'PATCH', { status: NEXT[o.status] }), `Marked ${NEXT[o.status]}`)}>
                    <CheckCircle2 className="h-4 w-4" /> Mark {NEXT[o.status]}
                  </button>
                )}
                {['CONFIRMED', 'PACKED'].includes(o.status) && (
                  <button className="btn-danger" onClick={() => confirm('Cancel this package?') && run(() => api(`/vendor/orders/${o.id}/status`, 'PATCH', { status: 'CANCELLED' }), 'Package cancelled')}>
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
          {orders.data && !orders.data.length && <div className="card py-12 text-center text-stone-500">No incoming orders yet.</div>}
        </div>
      )}

      {/* Products Tab */}
      {tab === 'products' && (
        <div className="space-y-3">
          {products.data?.map((p) => (
            <div key={p.id} className="card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-stone-900">
                    {p.name} {!p.active && <span className="badge bg-amber-100 text-amber-800">Hidden</span>}
                  </h3>
                  <p className="text-xs text-stone-500">{p.category?.name ?? 'Uncategorized'} · ★ {Number(p.ratingAvg || 0).toFixed(1)} ({p.reviewCount})</p>
                </div>
                <button className="btn-light" onClick={() => run(() => p.active ? api(`/vendor/products/${p.id}`, 'DELETE') : api(`/vendor/products/${p.id}/restore`, 'POST'), p.active ? 'Product hidden' : 'Product restored')}>
                  {p.active ? 'Hide' : 'Restore'}
                </button>
              </div>

              <div className="divide-y divide-stone-100 rounded-xl border border-stone-100 bg-stone-50/60 px-3">
                {p.variants.map((v: any) => (
                  <div key={v.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                    <span className="mr-auto">
                      <code className="rounded bg-white px-1.5 py-0.5 text-xs border border-stone-200">{v.sku}</code>{' '}
                      <b>{v.name}</b> · <span className="font-bold text-emerald-700">{taka(v.price)}</span> · Stock: <b>{v.stock}</b> <span className="text-xs text-stone-400">(reserved {v.reserved})</span>
                    </span>
                    <button className="btn-light py-1 text-xs" onClick={() => reprice(v.id, v.price)}>Edit Price</button>
                    <button className="btn-light py-1 text-xs" onClick={() => adjust(v.id)}>Adjust Stock</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Product Tab */}
      {tab === 'add' && (
        <form onSubmit={addProduct} className="card max-w-2xl space-y-4">
          <h2 className="text-lg font-bold">List a New Product</h2>
          <input className="input" name="name" placeholder="Product title" minLength={2} required />
          <textarea className="input" rows={3} name="description" placeholder="Detailed product description, material, warranty..." />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input" name="imageUrl" type="url" placeholder="Image URL (https://...)" />
            <select className="input" name="categoryId" aria-label="Category">
              <option value="">Select category</option>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 items-center">
            <input className="input" name="tags" placeholder="Tags (comma separated, e.g. cotton, summer)" />
            <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
              <input type="checkbox" name="featured" className="h-4 w-4 accent-emerald-700" /> Highlight as Featured
            </label>
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Product Variants (SKUs)</p>
            {variants.map((i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3 sm:grid-cols-5">
                <input className="input" name={`sku${i}`} placeholder="SKU" required />
                <input className="input" name={`vname${i}`} placeholder="Size / Color" required />
                <input className="input" name={`price${i}`} type="number" min={1} placeholder="Price (৳)" required />
                <input className="input" name={`compare${i}`} type="number" min={1} placeholder="Old Price" />
                <input className="input col-span-2 sm:col-span-1" name={`stock${i}`} type="number" min={0} placeholder="Stock" required />
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button type="button" className="btn-light" onClick={() => setVariants([...variants, variants.length])}>+ Add Variant</button>
            <button className="btn"><TrendingUp className="h-4 w-4" /> Publish Product</button>
          </div>
        </form>
      )}

      {/* Shop Settings Tab */}
      {tab === 'settings' && (
        <form onSubmit={saveShopProfile} className="card max-w-xl space-y-3">
          <h2 className="text-lg font-bold">Storefront Profile</h2>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Shop Name</label>
            <input className="input" name="shopName" defaultValue={user?.vendor?.shopName} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">About Your Shop</label>
            <textarea className="input" rows={3} name="description" defaultValue={user?.vendor?.description} placeholder="Tell shoppers what makes your store special..." />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">City / Hub</label>
              <input className="input" name="city" defaultValue={user?.vendor?.city} placeholder="e.g. Dhaka" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">Support Phone</label>
              <input className="input" name="phone" defaultValue={user?.vendor?.phone} placeholder="01XXXXXXXXX" />
            </div>
          </div>
          <button className="btn">Save Storefront</button>
        </form>
      )}
    </PageTransition>
  );
}

export default function VendorPage() {
  return <Gate role="VENDOR"><Dashboard /></Gate>;
}
