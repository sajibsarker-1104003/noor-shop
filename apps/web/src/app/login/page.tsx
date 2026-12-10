'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText } from '@/components/ui';
import { PageTransition } from '@/components/motion';

export default function Login() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api('/auth/login', 'POST', { email, password });
      signIn(res.accessToken, res.user);
      router.push(res.user.role === 'ADMIN' ? '/admin' : res.user.role === 'VENDOR' ? '/vendor' : '/');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <PageTransition className="mx-auto max-w-md py-6">
      <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-stone-900">Welcome back</h1>
          <p className="mt-1 text-sm text-stone-500">Sign in to your NoorShop account</p>
        </div>

        <div className="space-y-3">
          <input className="input" name="email" type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" name="password" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>

        <ErrorText text={error} />
        <button className="btn w-full py-3" disabled={busy}>
          {busy ? 'Signing in…' : 'Log in'} <ArrowRight className="h-4 w-4" />
        </button>

        {/* Quick Demo Accounts */}
        <div className="border-t border-stone-100 pt-3">
          <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-stone-400">Quick Demo Fill</p>
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            {[
              ['Customer', 'customer@noorshop.test'],
              ['Seller', 'vendor1@noorshop.test'],
              ['Admin', 'admin@noorshop.test'],
            ].map(([label, demoEmail]) => (
              <button
                key={label}
                type="button"
                onClick={() => { setEmail(demoEmail); setPassword('Password123!'); }}
                className="btn-light py-1.5 text-xs"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-stone-500">
          Don&apos;t have an account? <Link href="/register" className="font-semibold text-emerald-700 hover:underline">Create one</Link>
        </p>
      </form>
    </PageTransition>
  );
}
