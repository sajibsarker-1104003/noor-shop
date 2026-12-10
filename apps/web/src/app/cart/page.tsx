'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, taka, useData } from '@/lib/api';
import { Gate } from '@/components/auth';
import { ErrorText } from '@/components/ui';

function Cart() {
  const { data, error, reload } = useData('/cart');
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [city, setCity] = useState('Dhaka');
  if (!data) return error ? <ErrorText text={error} /> : <p>Loading…</p>;
  if (!data.items.length) return <p>Your cart is empty. <Link className="text-emerald-700 underline" href="/">Browse products</Link></p>;
  const fee = city.trim().toLowerCase() === 'dhaka' ? 60 : 120;

  async function change(variantId: string, quantity: number) {
    try {
      if (quantity < 1) await api(`/cart/${variantId}`, 'DELETE');
      else await api('/cart', 'PUT', { variantId, quantity });
      setMessage('');
    } catch (e: any) {
      setMessage(e.message);
    }
    await reload();
  }

  async function checkout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const order = await api('/orders/checkout', 'POST', Object.fromEntries(new FormData(e.currentTarget)));
      router.push(`/orders/${order.id}`);
    } catch (err: any) {
      setMessage(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_22rem]">
      <div className="space-y-3">
        <h1 className="title">Cart</h1>
        {data.items.map((i: any) => (
          <div key={i.id} className="card flex flex-wrap items-center gap-3">
            <div className="mr-auto">
              <p className="font-semibold">{i.variant.product.name}</p>
              <p className="text-sm text-stone-500">{i.variant.name} · {taka(i.variant.price)}</p>
            </div>
            <button className="btn-light" aria-label="Decrease" onClick={() => change(i.variantId, i.quantity - 1)}>−</button>
            {i.quantity}
            <button className="btn-light" aria-label="Increase" onClick={() => change(i.variantId, i.quantity + 1)}>+</button>
            <button className="btn-light text-red-700" onClick={() => change(i.variantId, 0)}>Remove</button>
          </div>
        ))}
      </div>
      <form onSubmit={checkout} className="card h-fit space-y-3">
        <h2 className="font-bold">Delivery details</h2>
        <input className="input" name="recipientName" placeholder="Recipient name" minLength={2} required />
        <input className="input" name="phone" placeholder="Mobile (01XXXXXXXXX)" pattern="01[3-9][0-9]{8}" required />
        <input className="input" name="city" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} required />
        <textarea className="input" name="address" placeholder="Full address" minLength={8} required />
        <p className="text-sm">Items: {taka(data.total)}<br />Delivery: {taka(fee)}</p>
        <p className="text-lg font-bold">Total: {taka(data.total + fee)}</p>
        <ErrorText text={message} />
        <button className="btn w-full" disabled={busy}>{busy ? 'Placing order…' : 'Place order (cash on delivery)'}</button>
      </form>
    </div>
  );
}

export default function CartPage() {
  return <Gate role="CUSTOMER"><Cart /></Gate>;
}
