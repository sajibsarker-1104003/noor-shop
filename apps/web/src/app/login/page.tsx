'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText } from '@/components/ui';

export default function Login() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const res = await api('/auth/login', 'POST', Object.fromEntries(new FormData(e.currentTarget)));
      signIn(res.accessToken, res.user);
      router.push(res.user.role === 'ADMIN' ? '/admin' : res.user.role === 'VENDOR' ? '/vendor' : '/');
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-sm space-y-3">
      <h1 className="title">Log in</h1>
      <input className="input" name="email" type="email" placeholder="Email" required />
      <input className="input" name="password" type="password" placeholder="Password" required />
      <ErrorText text={error} />
      <button className="btn w-full">Log in</button>
    </form>
  );
}
