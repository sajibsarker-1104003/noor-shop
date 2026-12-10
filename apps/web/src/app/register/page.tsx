'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText } from '@/components/ui';

export default function Register() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [seller, setSeller] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const res = await api('/auth/register', 'POST', Object.fromEntries(new FormData(e.currentTarget)));
      signIn(res.accessToken, res.user);
      router.push(seller ? '/vendor' : '/');
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-sm space-y-3">
      <h1 className="title">Create account</h1>
      <input className="input" name="name" placeholder="Your name" minLength={2} required />
      <input className="input" name="email" type="email" placeholder="Email" required />
      <input className="input" name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={seller} onChange={(e) => setSeller(e.target.checked)} /> I want to sell on NoorShop
      </label>
      {seller && <input className="input" name="shopName" placeholder="Shop name" minLength={2} required />}
      <ErrorText text={error} />
      <button className="btn w-full">Sign up</button>
    </form>
  );
}
