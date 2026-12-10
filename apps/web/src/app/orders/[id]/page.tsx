'use client';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { api, day, taka, useData } from '@/lib/api';
import { Gate } from '@/components/auth';
import { ErrorText } from '@/components/ui';

function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: o, error, reload } = useData(`/orders/${id}`);
  const [message, setMessage] = useState('');
  if (!o) return error ? <ErrorText text={error} /> : <p>Loading…</p>;
  const cancellable = o.status !== 'CANCELLED' && o.vendorOrders.every((p: any) => !['SHIPPED', 'DELIVERED'].includes(p.status));

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      setMessage(success);
      await reload();
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Order #{o.id.slice(0, 8)} <span className="badge align-middle">{o.status}</span></h1>
      <p className="text-sm">{day(o.createdAt)} · {o.recipientName}, {o.phone} · {o.address}, {o.city}</p>
      {message && <p className="card text-sm">{message}</p>}
      {o.vendorOrders.map((p: any) => (
        <section key={p.id} className="card">
          <div className="flex justify-between"><h2 className="font-semibold">{p.vendor.shopName}</h2><span className="badge">{p.status}</span></div>
          <ul className="my-2 text-sm">
            {p.items.map((i: any) => <li key={i.id}>{i.productName} ({i.variantName}) × {i.quantity} — {taka(i.unitPrice * i.quantity)}</li>)}
          </ul>
          <p className="text-xs text-stone-500">
            {[...p.events].sort((a: any, b: any) => a.createdAt.localeCompare(b.createdAt)).map((e: any) => e.status).join(' → ')}
          </p>
          {p.status === 'DELIVERED' && (
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const reason = new FormData(e.currentTarget).get('reason'); void run(() => api('/refunds', 'POST', { vendorOrderId: p.id, reason }), 'Return request sent'); }}>
              <input className="input" name="reason" placeholder="Reason for return" minLength={5} required />
              <button className="btn-light whitespace-nowrap">Request return</button>
            </form>
          )}
        </section>
      ))}
      <p>Items {taka(o.itemsTotal)} · Delivery {taka(o.total - o.itemsTotal)} · <b>Total {taka(o.total)}</b> · Payment: {o.paymentStatus}</p>
      {cancellable && (
        <button className="btn-light text-red-700" onClick={() => confirm('Cancel this order?') && run(() => api(`/orders/${id}/cancel`, 'POST'), 'Order cancelled')}>Cancel order</button>
      )}
    </div>
  );
}

export default function OrderPage() {
  return <Gate role="CUSTOMER"><OrderDetail /></Gate>;
}
