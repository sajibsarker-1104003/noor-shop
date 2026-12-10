'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, MapPin, Phone, Store, CheckCircle2, RotateCw, PackageCheck } from 'lucide-react';
import { api, dateTime, day, taka, useData } from '@/lib/api';
import { Gate, useAuth } from '@/components/auth';
import { ErrorText, StatusBadge } from '@/components/ui';
import { PageTransition } from '@/components/motion';

const STEPS = ['CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'];

function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: o, error, reload } = useData(`/orders/${id}`);
  const { refreshBadges, toast } = useAuth();
  const router = useRouter();
  const [message, setMessage] = useState('');

  if (!o) return error ? <ErrorText text={error} /> : <div className="h-72 animate-pulse rounded-3xl bg-stone-200/70" />;
  const cancellable = o.status !== 'CANCELLED' && o.vendorOrders.every((p: any) => !['SHIPPED', 'DELIVERED'].includes(p.status));

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      setMessage('');
      toast(success);
      await reload();
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  async function handleReorder() {
    try {
      const res = await api<{ added: number }>(`/orders/${id}/reorder`, 'POST');
      await refreshBadges();
      toast(`${res.added} item(s) added to cart`);
      router.push('/cart');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/orders" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-emerald-700">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Orders
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="title font-mono">#{o.id.slice(0, 8).toUpperCase()}</h1>
            <StatusBadge status={o.status} />
          </div>
          <p className="mt-1 text-xs text-stone-500">Placed on {day(o.createdAt)}</p>
        </div>
        <button type="button" onClick={handleReorder} className="btn-light">
          <RotateCw className="h-4 w-4" /> Buy Again
        </button>
      </div>

      <ErrorText text={message} />

      {/* Delivery Address Card */}
      <div className="card grid gap-4 sm:grid-cols-2 bg-stone-50/70">
        <div className="space-y-1 text-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-stone-400">Delivery Recipient</p>
          <p className="font-bold text-stone-900">{o.recipientName}</p>
          <p className="flex items-center gap-1.5 text-stone-600"><Phone className="h-3.5 w-3.5" /> {o.phone}</p>
          <p className="flex items-center gap-1.5 text-stone-600"><MapPin className="h-3.5 w-3.5" /> {o.address}, {o.city}</p>
          {o.orderNote && <p className="text-xs italic text-stone-500">Note: “{o.orderNote}”</p>}
        </div>
        <div className="space-y-1 text-sm sm:text-right">
          <p className="text-xs font-bold uppercase tracking-wider text-stone-400">Payment Summary</p>
          <p className="text-stone-600">Items: {taka(o.itemsTotal)}</p>
          {o.discountAmount > 0 && <p className="text-emerald-700 font-medium">Coupon ({o.couponCode}): −{taka(o.discountAmount)}</p>}
          <p className="text-stone-600">Delivery: {taka(o.deliveryFee)}</p>
          <p className="text-lg font-extrabold text-stone-900">Total: {taka(o.total)}</p>
          <p className="text-xs text-stone-500">{o.paymentMethod} · {o.paymentStatus}</p>
        </div>
      </div>

      {/* Vendor Packages */}
      <div className="space-y-4">
        {o.vendorOrders.map((p: any) => {
          const activeStep = STEPS.indexOf(p.status);
          return (
            <section key={p.id} className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                <Link href={`/shops/${p.vendor.id}`} className="flex items-center gap-2 font-bold text-stone-900 hover:text-emerald-700">
                  <Store className="h-4 w-4 text-emerald-700" />
                  <span>{p.vendor.shopName}</span>
                </Link>
                <StatusBadge status={p.status} />
              </div>

              {/* Visual Progress Stepper */}
              {p.status !== 'CANCELLED' && (
                <div className="grid grid-cols-4 gap-2 py-1">
                  {STEPS.map((step, idx) => {
                    const done = idx <= activeStep;
                    return (
                      <div key={step} className="space-y-1.5">
                        <div className={`h-1.5 rounded-full transition-colors ${done ? 'bg-emerald-600' : 'bg-stone-200'}`} />
                        <p className={`text-[10px] sm:text-xs font-semibold ${done ? 'text-emerald-800' : 'text-stone-400'}`}>{step}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              <ul className="divide-y divide-stone-100 text-sm">
                {p.items.map((i: any) => (
                  <li key={i.id} className="flex items-center justify-between py-2">
                    <div>
                      <span className="font-semibold text-stone-800">{i.productName}</span>
                      <span className="ml-2 text-xs text-stone-500">({i.variantName} × {i.quantity})</span>
                    </div>
                    <span className="font-semibold">{taka(i.unitPrice * i.quantity)}</span>
                  </li>
                ))}
              </ul>

              {/* Shipment Event Log */}
              <div className="flex flex-wrap gap-2 text-xs text-stone-500">
                {[...p.events].sort((a: any, b: any) => a.createdAt.localeCompare(b.createdAt)).map((e: any) => (
                  <span key={e.id} className="inline-flex items-center gap-1 rounded-lg bg-stone-50 px-2 py-1">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" /> {e.status} ({dateTime(e.createdAt)})
                  </span>
                ))}
              </div>

              {p.status === 'DELIVERED' && (
                <form
                  className="flex flex-col gap-2 border-t border-stone-100 pt-3 sm:flex-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const reason = new FormData(e.currentTarget).get('reason');
                    void run(() => api('/refunds', 'POST', { vendorOrderId: p.id, reason }), 'Return request submitted');
                  }}
                >
                  <input className="input" name="reason" placeholder="Need a return? Describe the issue (min 5 chars)..." minLength={5} required />
                  <button className="btn-light whitespace-nowrap"><PackageCheck className="h-4 w-4" /> Request Return</button>
                </form>
              )}
            </section>
          );
        })}
      </div>

      {cancellable && (
        <button
          className="btn-danger"
          onClick={() => confirm('Cancel this entire order?') && run(() => api(`/orders/${id}/cancel`, 'POST'), 'Order cancelled')}
        >
          Cancel Order
        </button>
      )}
    </PageTransition>
  );
}

export default function OrderPage() {
  return <Gate role="CUSTOMER"><OrderDetail /></Gate>;
}
