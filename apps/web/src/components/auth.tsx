'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '@/lib/api';

export type User = { id: string; name: string; email: string; role: 'CUSTOMER' | 'VENDOR' | 'ADMIN'; vendor: { shopName: string; status: string } | null };
type Ctx = { user: User | null; ready: boolean; signIn: (token: string, user: User) => void; signOut: () => void };

const AuthContext = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) return setReady(true);
    api<User>('/auth/me').then(setUser).catch(() => setToken(null)).finally(() => setReady(true));
  }, []);

  const signIn = (token: string, u: User) => { setToken(token); setUser(u); };
  const signOut = () => { setToken(null); setUser(null); };
  return <AuthContext.Provider value={{ user, ready, signIn, signOut }}>{children}</AuthContext.Provider>;
}

/** UI-only gate. The API enforces the real permissions. */
export function Gate({ role, children }: { role: User['role']; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <p>Loading…</p>;
  if (!user) return <p>Please <Link className="text-emerald-700 underline" href="/login">log in</Link> first.</p>;
  if (user.role !== role) return <p>This page is for {role.toLowerCase()} accounts.</p>;
  if (role === 'VENDOR' && user.vendor?.status !== 'APPROVED') {
    return <div className="card">Your shop “{user.vendor?.shopName}” is {user.vendor?.status.toLowerCase()}. An admin has to approve it before you can sell.</div>;
  }
  return <>{children}</>;
}

export function Header() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3 text-sm">
        <Link href="/" className="mr-auto text-xl font-bold text-emerald-800">NoorShop</Link>
        <Link href="/">Shop</Link>
        {user?.role === 'CUSTOMER' && <><Link href="/cart">Cart</Link><Link href="/orders">My orders</Link></>}
        {user?.role === 'VENDOR' && <Link href="/vendor">Seller dashboard</Link>}
        {user?.role === 'ADMIN' && <Link href="/admin">Admin</Link>}
        {user ? (
          <>
            <Link href="/account">{user.name}</Link>
            <button className="btn-light" onClick={() => { signOut(); router.push('/'); }}>Log out</button>
          </>
        ) : (
          <><Link href="/login">Log in</Link><Link href="/register" className="btn">Sign up</Link></>
        )}
      </nav>
    </header>
  );
}
