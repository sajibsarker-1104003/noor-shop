'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ShoppingBag, Store, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText } from '@/components/ui';
import { PageTransition } from '@/components/motion';

export default function Register() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [seller, setSeller] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api('/auth/register', 'POST', Object.fromEntries(new FormData(e.currentTarget)));
      signIn(res.accessToken, res.user);
      router.push(seller ? '/vendor' : '/');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <PageTransition className="mx-auto max-w-md py-6">
      <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-stone-900">Create your account</h1>
          <p className="mt-1 text-sm text-stone-500">Join NoorShop as a shopper or open your own storefront</p>
        </div>

        {/* Account Type Selector */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSeller(false)}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
              !seller ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-stone-200 bg-white text-stone-600'
            }`}
          >
            <ShoppingBag className="h-4 w-4" /> Shopper
          </button>
          <button
            type="button"
            onClick={() => setSeller(true)}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
              seller ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-stone-200 bg-white text-stone-600'
            }`}
          >
            <Store className="h-4 w-4" /> Seller
          </button>
        </div>

        <div className="space-y-3">
          <input className="input" name="name" placeholder="Your full name" minLength={2} required />
          <input className="input" name="email" type="email" placeholder="Email address" required />
          <input className="input" name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required />
          {seller && <input className="input" name="shopName" placeholder="Your Shop Name (e.g. Dhaka Crafts)" minLength={2} required />}
        </div>

        <ErrorText text={error} />
        <button className="btn w-full py-3" disabled={busy}>
          {busy ? 'Creating account…' : seller ? 'Open Seller Account' : 'Create Shopper Account'} <ArrowRight className="h-4 w-4" />
        </button>

        <p className="text-center text-xs text-stone-500">
          Already registered? <Link href="/login" className="font-semibold text-emerald-700 hover:underline">Log in</Link>
        </p>
      </form>
    </PageTransition>
  );
}
