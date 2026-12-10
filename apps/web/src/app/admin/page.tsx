'use client';
import { useState } from 'react';
import { ShieldCheck, Store, Tag, RotateCcw, ShoppingBag, Activity } from 'lucide-react';
import { api, day, taka, useData } from '@/lib/api';
import { Gate, useAuth } from '@/components/auth';
import { ErrorText, StatusBadge } from '@/components/ui';
import { PageTransition } from '@/components/motion';

function Admin() {
  const { toast } = useAuth();
  const stats = useData('/admin/stats');
  const vendors = useData<any[]>('/admin/vendors');
  const orders = useData<any[]>('/admin/orders');
  const refunds = useData<any[]>('/admin/refunds');
  const coupons = useData<any[]>('/admin/coupons');
  const categories = useData<any[]>('/categories');
  const audit = useData<any[]>('/admin/audit');
  const [message, setMessage] = useState('');

  async function run(action: () => Promise<unknown>, successMsg?: string) {
    try {
      await action();
      setMessage('');
      if (successMsg) toast(successMsg);
      await Promise.all([stats.reload(), vendors.reload(), refunds.reload(), coupons.reload(), categories.reload(), audit.reload()]);
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  return (
    <PageTransition className="space-y-8">
      <div>
        <h1 className="title flex items-center gap-2"><ShieldCheck className="h-7 w-7 text-emerald-700" /> Admin Command Center</h1>
        <p className="text-sm text-stone-500">Platform governance, merchant approvals, promo codes, and financial audit trail.</p>
      </div>

      <ErrorText text={message || stats.error} />

      {/* Stats Grid */}
      {stats.data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Total Users', stats.data.users],
            ['Shops', `${stats.data.vendors} (${stats.data.pendingVendors} pending)`],
            ['Products', stats.data.products],
            ['Orders', stats.data.orders],
            ['Collected GMV', taka(stats.data.paidSales)],
            ['Pending GMV', taka(stats.data.pendingSales)],
          ].map(([label, value]) => (
            <div key={String(label)} className="card">
              <p className="text-xs font-medium text-stone-500">{label}</p>
              <p className="mt-1 text-lg sm:text-xl font-extrabold text-stone-900">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Merchant Management */}
        <section className="card space-y-3">
          <h2 className="flex items-center gap-2 font-bold text-stone-900"><Store className="h-4 w-4 text-emerald-700" /> Merchant Approvals</h2>
          <div className="space-y-2">
            {vendors.data?.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-100 bg-stone-50/70 p-3">
                <div className="mr-auto">
                  <p className="font-semibold text-stone-900">{v.shopName}</p>
                  <p className="text-xs text-stone-400">Joined {day(v.createdAt)}</p>
                </div>
                <StatusBadge status={v.status} />
                {v.status !== 'APPROVED' && (
                  <button className="btn py-1.5 text-xs" onClick={() => run(() => api(`/admin/vendors/${v.id}`, 'PATCH', { status: 'APPROVED' }), 'Shop approved')}>
                    Approve
                  </button>
                )}
                {v.status !== 'SUSPENDED' && (
                  <button className="btn-danger py-1.5 text-xs" onClick={() => run(() => api(`/admin/vendors/${v.id}`, 'PATCH', { status: 'SUSPENDED' }), 'Shop suspended')}>
                    Suspend
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Promo Coupons Manager */}
        <section className="card space-y-3">
          <h2 className="flex items-center gap-2 font-bold text-stone-900"><Tag className="h-4 w-4 text-emerald-700" /> Promo Codes & Coupons</h2>
          <form
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              void run(async () => {
                await api('/admin/coupons', 'POST', {
                  code: f.get('code'),
                  discountType: f.get('discountType'),
                  value: Number(f.get('value')),
                  minOrderAmount: Number(f.get('minOrderAmount') || 0),
                });
                form.reset();
              }, 'Promo code created');
            }}
          >
            <input className="input uppercase" name="code" placeholder="Code (SAVE20)" required />
            <select className="input" name="discountType">
              <option value="PERCENTAGE">% Off</option>
              <option value="FIXED">৳ Flat</option>
            </select>
            <input className="input" name="value" type="number" min={1} placeholder="Value" required />
            <button className="btn">Create</button>
          </form>

          <div className="space-y-2">
            {coupons.data?.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2 text-xs">
                <div>
                  <span className="font-mono font-bold text-stone-900">{c.code}</span>{' '}
                  <span className="text-emerald-700 font-semibold">
                    ({c.discountType === 'PERCENTAGE' ? `${c.value}%` : taka(c.value)} off)
                  </span>
                  <span className="ml-2 text-stone-400">Used {c.usedCount}/{c.usageLimit}</span>
                </div>
                <button
                  className="btn-light py-1 text-xs"
                  onClick={() => run(() => api(`/admin/coupons/${c.id}/toggle`, 'PATCH'), 'Coupon toggled')}
                >
                  {c.active ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Categories & Return Requests */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-bold text-stone-900">Marketplace Categories</h2>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              void run(async () => {
                await api('/admin/categories', 'POST', { name: f.get('name'), icon: f.get('icon') });
                form.reset();
              }, 'Category added');
            }}
          >
            <input className="input w-16 text-center" name="icon" defaultValue="🛍️" maxLength={4} />
            <input className="input" name="name" placeholder="Category name" minLength={2} required />
            <button className="btn">Add</button>
          </form>
          <div className="flex flex-wrap gap-2">
            {categories.data?.map((cat) => (
              <span key={cat.id} className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-semibold">
                <span>{cat.icon} {cat.name}</span>
                <button
                  type="button"
                  onClick={() => confirm(`Delete ${cat.name}?`) && run(() => api(`/admin/categories/${cat.id}`, 'DELETE'), 'Category removed')}
                  className="ml-1 text-stone-400 hover:text-red-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>

        <section className="card space-y-3">
          <h2 className="flex items-center gap-2 font-bold text-stone-900"><RotateCcw className="h-4 w-4 text-emerald-700" /> Return & Refund Queue</h2>
          {refunds.data && !refunds.data.length && <p className="text-sm text-stone-500">No return requests.</p>}
          {refunds.data?.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-100 bg-stone-50/70 p-3 text-sm">
              <div className="mr-auto">
                <p className="font-bold">{taka(r.amount)} · <span className="font-normal text-stone-600">{r.reason}</span></p>
                <StatusBadge status={r.status} />
              </div>
              {r.status === 'REQUESTED' && (
                <>
                  <button className="btn py-1.5 text-xs" onClick={() => run(() => api(`/admin/refunds/${r.id}`, 'PATCH', { approve: true, restock: confirm('Return items back into sellable stock? OK = Yes') }), 'Refund approved')}>
                    Approve
                  </button>
                  <button className="btn-light py-1.5 text-xs" onClick={() => run(() => api(`/admin/refunds/${r.id}`, 'PATCH', { approve: false, restock: false }), 'Refund rejected')}>
                    Reject
                  </button>
                </>
              )}
            </div>
          ))}
        </section>
      </div>

      {/* Recent Orders Table */}
      <section className="card space-y-3">
        <h2 className="flex items-center gap-2 font-bold text-stone-900"><ShoppingBag className="h-4 w-4 text-emerald-700" /> Recent Platform Orders</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-400">
                <th className="py-2">Order</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Status</th>
                <th>Payment</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.data?.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 font-mono font-semibold">#{o.id.slice(0, 8).toUpperCase()}</td>
                  <td>{o.recipientName} ({o.city})</td>
                  <td className="text-stone-500">{day(o.createdAt)}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td><StatusBadge status={o.paymentStatus} /></td>
                  <td className="text-right font-bold">{taka(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Log */}
      <section className="card space-y-2">
        <h2 className="flex items-center gap-2 font-bold text-stone-900"><Activity className="h-4 w-4 text-emerald-700" /> Security & Admin Audit Trail</h2>
        <ul className="divide-y divide-stone-100 text-xs text-stone-600">
          {audit.data?.map((a) => (
            <li key={a.id} className="flex justify-between py-2">
              <span><b>{a.action}</b> · Target <code className="text-stone-400">{a.target.slice(0, 8)}</code></span>
              <span className="text-stone-400">{day(a.createdAt)}</span>
            </li>
          ))}
        </ul>
      </section>
    </PageTransition>
  );
}

export default function AdminPage() {
  return <Gate role="ADMIN"><Admin /></Gate>;
}
