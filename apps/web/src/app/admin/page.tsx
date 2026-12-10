'use client';
import { useState } from 'react';
import { api, day, taka, useData } from '@/lib/api';
import { Gate } from '@/components/auth';
import { ErrorText } from '@/components/ui';

function Admin() {
  const stats = useData('/admin/stats');
  const vendors = useData<any[]>('/admin/vendors');
  const orders = useData<any[]>('/admin/orders');
  const refunds = useData<any[]>('/admin/refunds');
  const audit = useData<any[]>('/admin/audit');
  const [message, setMessage] = useState('');

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      setMessage('');
      await Promise.all([stats.reload(), vendors.reload(), refunds.reload(), audit.reload()]);
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="title">Admin</h1>
      <ErrorText text={message || stats.error} />
      {stats.data && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[['Users', stats.data.users], ['Shops', stats.data.vendors], ['Products', stats.data.products], ['Orders', stats.data.orders], ['Paid sales', taka(stats.data.paidSales)]].map(([label, value]) => (
            <div key={label} className="card"><p className="text-xs text-stone-500">{label}</p><p className="text-xl font-bold">{value}</p></div>
          ))}
        </div>
      )}

      <section className="space-y-2">
        <h2 className="font-bold">Shops</h2>
        {vendors.data?.map((v) => (
          <div key={v.id} className="card flex items-center gap-2">
            <span className="mr-auto">{v.shopName} <span className="badge">{v.status}</span></span>
            {v.status !== 'APPROVED' && <button className="btn" onClick={() => run(() => api(`/admin/vendors/${v.id}`, 'PATCH', { status: 'APPROVED' }))}>Approve</button>}
            {v.status !== 'SUSPENDED' && <button className="btn-light text-red-700" onClick={() => run(() => api(`/admin/vendors/${v.id}`, 'PATCH', { status: 'SUSPENDED' }))}>Suspend</button>}
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 font-bold">Add category</h2>
        <form className="flex max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; void run(async () => { await api('/admin/categories', 'POST', { name: new FormData(form).get('name') }); form.reset(); }); }}>
          <input className="input" name="name" placeholder="Category name" minLength={2} required />
          <button className="btn">Add</button>
        </form>
      </section>

      <section className="space-y-2">
        <h2 className="font-bold">Return requests</h2>
        {refunds.data && !refunds.data.length && <p className="text-sm">None.</p>}
        {refunds.data?.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-auto">{taka(r.amount)} · {r.reason} <span className="badge">{r.status}</span></span>
            {r.status === 'REQUESTED' && (
              <>
                <button className="btn" onClick={() => run(() => api(`/admin/refunds/${r.id}`, 'PATCH', { approve: true, restock: confirm('Put the items back into stock? OK = yes') }))}>Approve</button>
                <button className="btn-light" onClick={() => run(() => api(`/admin/refunds/${r.id}`, 'PATCH', { approve: false, restock: false }))}>Reject</button>
              </>
            )}
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 font-bold">Recent orders</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th>Total</th></tr></thead>
            <tbody>{orders.data?.map((o) => <tr key={o.id} className="border-t border-stone-100"><td className="py-1">#{o.id.slice(0, 8)}</td><td>{day(o.createdAt)}</td><td>{o.status}</td><td>{o.paymentStatus}</td><td>{taka(o.total)}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Audit log</h2>
        <ul className="card text-xs">{audit.data?.map((a) => <li key={a.id}>{day(a.createdAt)} · {a.action} · {a.target.slice(0, 8)}</li>)}</ul>
      </section>
    </div>
  );
}

export default function AdminPage() {
  return <Gate role="ADMIN"><Admin /></Gate>;
}
