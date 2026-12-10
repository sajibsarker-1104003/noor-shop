'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Trash2, Tag, ShoppingBag, CreditCard, Banknote, Smartphone, Store, CheckCircle2 } from 'lucide-react';
import { api, taka, useData } from '@/lib/api';
import { Gate, useAuth } from '@/components/auth';
import { ErrorText, Thumb } from '@/components/ui';
import { PageTransition } from '@/components/motion';

function Cart() {
  const { data, error, reload } = useData('/cart');
  const { user, refreshBadges, toast } = useAuth();
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [address, setAddress] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  useEffect(() => {
    if (user) {
      if (!recipientName && user.name) setRecipientName(user.name);
      if (!phone && user.phone) setPhone(user.phone);
      if (user.defaultCity) setCity(user.defaultCity);
      if (!address && user.defaultAddress) setAddress(user.defaultAddress);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!data) return error ? <ErrorText text={error} /> : <div className="h-64 animate-pulse rounded-3xl bg-stone-200/70" />;
  if (!data.items.length) {
    return (
      <div className="card mx-auto max-w-md py-16 text-center">
        <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-stone-300" />
        <h1 className="text-xl font-bold text-stone-900">Your cart is empty</h1>
        <p className="mt-1 text-sm text-stone-500">Add items from one or multiple shops to checkout together.</p>
        <Link className="btn mt-5" href="/">Browse Products</Link>
      </div>
    );
  }

  const fee = city.trim().toLowerCase() === 'dhaka' ? 60 : 120;
  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, data.total) : 0;
  const grandTotal = Math.max(0, data.total - discount + fee);

  async function change(variantId: string, quantity: number) {
    try {
      if (quantity < 1) await api(`/cart/${variantId}`, 'DELETE');
      else await api('/cart', 'PUT', { variantId, quantity });
      setMessage('');
      setAppliedCoupon(null);
      await Promise.all([reload(), refreshBadges()]);
    } catch (e: any) {
      setMessage(e.message);
    }
  }

  async function applyCoupon() {
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      const res = await api<{ code: string; discount: number }>('/coupons/validate', 'POST', {
        code: couponInput.trim(),
        subtotal: data.total,
      });
      setAppliedCoupon({ code: res.code, discount: res.discount });
      toast(`Coupon ${res.code} applied (-${taka(res.discount)})`);
    } catch (e: any) {
      setAppliedCoupon(null);
      toast(e.message, 'error');
    } finally {
      setCouponLoading(false);
    }
  }

  async function checkout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const order = await api('/orders/checkout', 'POST', {
        recipientName,
        phone,
        city,
        address,
        orderNote,
        paymentMethod,
        ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
      });
      await refreshBadges();
      toast('Order placed successfully!');
      router.push(`/orders/${order.id}`);
    } catch (err: any) {
      setMessage(err.message);
      setBusy(false);
    }
  }

  return (
    <PageTransition className="grid gap-8 lg:grid-cols-[1fr_26rem]">
      {/* Cart Items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="title">Shopping Cart</h1>
          <span className="badge">{data.items.length} item(s)</span>
        </div>

        <div className="space-y-3">
          {data.items.map((i: any) => (
            <div key={i.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-stone-100">
                <Thumb src={i.variant.product.imageUrl} name={i.variant.product.name} />
              </div>

              <div className="mr-auto min-w-0">
                <Link href={`/products/${i.variant.product.id}`} className="font-bold text-stone-900 hover:text-emerald-700">
                  {i.variant.product.name}
                </Link>
                <p className="text-xs text-stone-500">Option: {i.variant.name} · SKU {i.variant.sku}</p>
                <p className="mt-1 font-bold text-emerald-700">{taka(i.variant.price)} each</p>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50">
                  <button className="px-3 py-1.5 font-bold hover:text-emerald-700" aria-label="Decrease" onClick={() => change(i.variantId, i.quantity - 1)}>−</button>
                  <span className="w-8 text-center text-sm font-bold">{i.quantity}</span>
                  <button className="px-3 py-1.5 font-bold hover:text-emerald-700" aria-label="Increase" onClick={() => change(i.variantId, i.quantity + 1)}>+</button>
                </div>
                <button className="btn-danger px-2.5" aria-label="Remove item" onClick={() => change(i.variantId, 0)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Checkout Panel */}
      <form onSubmit={checkout} className="card h-fit space-y-4">
        <h2 className="text-lg font-bold text-stone-900">Checkout & Delivery</h2>

        {/* Promo Code Box */}
        <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-600">
            <Tag className="h-3.5 w-3.5 text-emerald-700" /> Have a promo code?
          </label>
          <div className="flex gap-2">
            <input
              className="input uppercase"
              placeholder="e.g. NOOR10"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
            />
            <button type="button" onClick={applyCoupon} disabled={couponLoading} className="btn-light shrink-0">
              {couponLoading ? '...' : 'Apply'}
            </button>
          </div>
          {appliedCoupon && (
            <p className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> {appliedCoupon.code} applied (−{taka(discount)})
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          <input className="input" placeholder="Recipient full name" minLength={2} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} required />
          <input className="input" placeholder="Mobile (01XXXXXXXXX)" pattern="01[3-9][0-9]{8}" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          <input className="input" placeholder="City (Dhaka = ৳60 delivery)" value={city} onChange={(e) => setCity(e.target.value)} required />
          <textarea className="input" rows={2} placeholder="House, road, area, full address" minLength={8} value={address} onChange={(e) => setAddress(e.target.value)} required />
          <input className="input" placeholder="Delivery note (optional)" value={orderNote} onChange={(e) => setOrderNote(e.target.value)} />
        </div>

        {/* Payment Method Selector */}
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-stone-600">Payment Method</span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'COD', label: 'Cash (COD)', icon: Banknote },
              { id: 'BKASH', label: 'bKash', icon: Smartphone },
              { id: 'CARD', label: 'Card', icon: CreditCard },
            ].map((pm) => {
              const Icon = pm.icon;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition ${
                    paymentMethod === pm.id ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-stone-200 bg-white text-stone-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{pm.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary Breakdown */}
        <div className="space-y-1.5 border-t border-stone-200 pt-3 text-sm">
          <div className="flex justify-between text-stone-600"><span>Items Subtotal</span><span>{taka(data.total)}</span></div>
          {discount > 0 && (
            <div className="flex justify-between font-medium text-emerald-700"><span>Promo Discount</span><span>−{taka(discount)}</span></div>
          )}
          <div className="flex justify-between text-stone-600"><span>Delivery Fee ({city || 'Standard'})</span><span>{taka(fee)}</span></div>
          <div className="flex justify-between border-t border-stone-100 pt-2 text-lg font-extrabold text-stone-900">
            <span>Total Payable</span>
            <span className="text-emerald-700">{taka(grandTotal)}</span>
          </div>
        </div>

        <ErrorText text={message} />
        <button className="btn w-full py-3 text-base" disabled={busy}>
          <Store className="h-4 w-4" />
          {busy ? 'Placing Order…' : `Confirm Order · ${taka(grandTotal)}`}
        </button>
      </form>
    </PageTransition>
  );
}

export default function CartPage() {
  return <Gate role="CUSTOMER"><Cart /></Gate>;
}
