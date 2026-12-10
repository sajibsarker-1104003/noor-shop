'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ShoppingBag, Heart, Package, User as UserIcon, Store, ShieldCheck,
  Bell, LogOut, Menu, X, Home, Sparkles, CheckCircle2, AlertCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from '@/components/motion';
import { api, getToken, setToken } from '@/lib/api';

export type User = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  defaultAddress?: string;
  defaultCity?: string;
  role: 'CUSTOMER' | 'VENDOR' | 'ADMIN';
  vendor: { id: string; shopName: string; status: string; description?: string; city?: string; phone?: string } | null;
};

type Toast = { id: number; text: string; type: 'success' | 'error' };

type Ctx = {
  user: User | null;
  ready: boolean;
  cartCount: number;
  wishlistIds: Set<string>;
  unreadNotifs: number;
  signIn: (token: string, user: User) => void;
  signOut: () => void;
  refreshUser: () => Promise<void>;
  refreshBadges: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  toast: (text: string, type?: 'success' | 'error') => void;
};

const AuthContext = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const router = useRouter();

  const toast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  const refreshBadges = useCallback(async () => {
    if (!getToken()) {
      setCartCount(0);
      setWishlistIds(new Set());
      setUnreadNotifs(0);
      return;
    }
    try {
      const notifs = await api<any[]>('/notifications');
      setUnreadNotifs(notifs.filter((n) => !n.read).length);
    } catch {}
    try {
      const cart = await api<any>('/cart');
      setCartCount(cart.items?.reduce((s: number, i: any) => s + i.quantity, 0) ?? 0);
    } catch {}
    try {
      const wish = await api<any[]>('/wishlist');
      setWishlistIds(new Set(wish.map((w) => w.productId)));
    } catch {}
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return;
    const me = await api<User>('/auth/me');
    setUser(me);
  }, []);

  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    api<User>('/auth/me')
      .then((u) => {
        setUser(u);
        void refreshBadges();
      })
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, [refreshBadges]);

  const signIn = (token: string, u: User) => {
    setToken(token);
    setUser(u);
    void refreshBadges();
    toast(`Welcome back, ${u.name}!`);
  };

  const signOut = () => {
    setToken(null);
    setUser(null);
    setCartCount(0);
    setWishlistIds(new Set());
    setUnreadNotifs(0);
    toast('Signed out');
  };

  const toggleWishlist = async (productId: string) => {
    if (!user) {
      toast('Please log in to save items', 'error');
      router.push('/login');
      return;
    }
    if (user.role !== 'CUSTOMER') {
      toast('Wishlist is available for customer accounts', 'error');
      return;
    }
    try {
      const res = await api<{ saved: boolean }>(`/wishlist/${productId}`, 'POST');
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (res.saved) next.add(productId);
        else next.delete(productId);
        return next;
      });
      toast(res.saved ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, ready, cartCount, wishlistIds, unreadNotifs, signIn, signOut, refreshUser, refreshBadges, toggleWishlist, toast }}
    >
      {children}
      {/* Floating Toast Container */}
      <div className="pointer-events-none fixed right-4 bottom-20 sm:bottom-6 z-50 flex flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${
                t.type === 'error' ? 'bg-red-600' : 'bg-stone-900'
              }`}
            >
              {t.type === 'error' ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
              <span>{t.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AuthContext.Provider>
  );
}

/** UI-only gate. The API enforces the real permissions. */
export function Gate({ role, children }: { role: User['role']; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700" />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="card mx-auto max-w-md py-10 text-center">
        <p className="mb-4 text-stone-600">Please log in to access this page.</p>
        <Link className="btn" href="/login">Go to login</Link>
      </div>
    );
  }
  if (user.role !== role) {
    return (
      <div className="card mx-auto max-w-md py-10 text-center text-stone-600">
        This workspace is restricted to {role.toLowerCase()} accounts.
      </div>
    );
  }
  if (role === 'VENDOR' && user.vendor?.status !== 'APPROVED') {
    return (
      <div className="card mx-auto max-w-lg border-amber-200 bg-amber-50/60 p-6 text-center">
        <Store className="mx-auto mb-3 h-10 w-10 text-amber-600" />
        <h2 className="text-lg font-bold text-stone-900">Shop Approval {user.vendor?.status}</h2>
        <p className="mt-1 text-sm text-stone-600">
          Your shop “<b>{user.vendor?.shopName}</b>” is currently <b>{user.vendor?.status.toLowerCase()}</b>. An admin will review and approve it before you can list products.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export function Header() {
  const { user, signOut, cartCount, wishlistIds, unreadNotifs } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => pathname === href;

  const navLinkClass = (href: string) =>
    `relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
      isActive(href) ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-teal-900 text-white shadow-sm transition-transform group-hover:scale-105">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight text-stone-900">Noor<span className="text-emerald-700">Shop</span></span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5">
            <Link href="/" className={navLinkClass('/')}>
              <Home className="h-4 w-4" /> Explore
            </Link>
            <Link href="/shops" className={navLinkClass('/shops')}>
              <Store className="h-4 w-4" /> Shops
            </Link>
            {user?.role === 'CUSTOMER' && (
              <>
                <Link href="/wishlist" className={navLinkClass('/wishlist')}>
                  <Heart className="h-4 w-4" /> Wishlist
                  {wishlistIds.size > 0 && (
                    <span className="rounded-full bg-rose-100 px-1.5 py-0.2 text-[11px] font-bold text-rose-700">{wishlistIds.size}</span>
                  )}
                </Link>
                <Link href="/orders" className={navLinkClass('/orders')}>
                  <Package className="h-4 w-4" /> My Orders
                </Link>
              </>
            )}
            {user?.role === 'VENDOR' && (
              <Link href="/vendor" className={navLinkClass('/vendor')}>
                <Store className="h-4 w-4" /> Seller Studio
              </Link>
            )}
            {user?.role === 'ADMIN' && (
              <Link href="/admin" className={navLinkClass('/admin')}>
                <ShieldCheck className="h-4 w-4" /> Admin Console
              </Link>
            )}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {user?.role === 'CUSTOMER' && (
              <Link
                href="/cart"
                aria-label="Cart"
                className="relative flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-800 transition hover:border-emerald-300 hover:bg-emerald-50/50"
              >
                <ShoppingBag className="h-4 w-4 text-emerald-700" />
                <span className="hidden sm:inline">Cart</span>
                {cartCount > 0 && (
                  <motion.span
                    key={cartCount}
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-700 px-1.5 text-[11px] font-bold text-white"
                  >
                    {cartCount}
                  </motion.span>
                )}
              </Link>
            )}

            {user ? (
              <div className="hidden md:flex items-center gap-2">
                <Link href="/account" className="relative flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100">
                  <UserIcon className="h-4 w-4 text-emerald-700" />
                  <span className="max-w-28 truncate">{user.name}</span>
                  {unreadNotifs > 0 && (
                    <span className="flex h-2 w-2 rounded-full bg-rose-500" title={`${unreadNotifs} unread notifications`} />
                  )}
                </Link>
                <button
                  className="btn-light px-2.5"
                  title="Sign out"
                  onClick={() => { signOut(); router.push('/'); }}
                >
                  <LogOut className="h-4 w-4 text-stone-500" />
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link href="/login" className="btn-light">Log in</Link>
                <Link href="/register" className="btn">Get Started</Link>
              </div>
            )}

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              aria-label="Toggle Menu"
              className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-stone-200 text-stone-700"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-stone-200 bg-white md:hidden"
            >
              <div className="flex flex-col gap-1 p-4">
                <Link href="/" onClick={() => setMobileOpen(false)} className={navLinkClass('/')}><Home className="h-4 w-4" /> Explore Marketplace</Link>
                <Link href="/shops" onClick={() => setMobileOpen(false)} className={navLinkClass('/shops')}><Store className="h-4 w-4" /> Verified Shops</Link>
                {user?.role === 'CUSTOMER' && (
                  <>
                    <Link href="/wishlist" onClick={() => setMobileOpen(false)} className={navLinkClass('/wishlist')}><Heart className="h-4 w-4" /> Saved Wishlist ({wishlistIds.size})</Link>
                    <Link href="/orders" onClick={() => setMobileOpen(false)} className={navLinkClass('/orders')}><Package className="h-4 w-4" /> My Orders</Link>
                  </>
                )}
                {user?.role === 'VENDOR' && (
                  <Link href="/vendor" onClick={() => setMobileOpen(false)} className={navLinkClass('/vendor')}><Store className="h-4 w-4" /> Seller Dashboard</Link>
                )}
                {user?.role === 'ADMIN' && (
                  <Link href="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass('/admin')}><ShieldCheck className="h-4 w-4" /> Admin Console</Link>
                )}
                <div className="my-2 border-t border-stone-100" />
                {user ? (
                  <>
                    <Link href="/account" onClick={() => setMobileOpen(false)} className={navLinkClass('/account')}>
                      <Bell className="h-4 w-4" /> {user.name} {unreadNotifs > 0 && <span className="badge bg-rose-100 text-rose-700">{unreadNotifs} new</span>}
                    </Link>
                    <button
                      className="btn-danger mt-1 w-full justify-start"
                      onClick={() => { signOut(); setMobileOpen(false); router.push('/'); }}
                    >
                      <LogOut className="h-4 w-4" /> Log out
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link href="/login" onClick={() => setMobileOpen(false)} className="btn-light">Log in</Link>
                    <Link href="/register" onClick={() => setMobileOpen(false)} className="btn">Sign up</Link>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Sticky Bottom App Bar */}
      <nav className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-around border-t border-stone-200/90 bg-white/95 py-2 backdrop-blur-lg md:hidden">
        <Link href="/" className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${isActive('/') ? 'text-emerald-700' : 'text-stone-500'}`}>
          <Home className="h-5 w-5" />
          <span>Shop</span>
        </Link>
        <Link href="/shops" className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${isActive('/shops') ? 'text-emerald-700' : 'text-stone-500'}`}>
          <Store className="h-5 w-5" />
          <span>Vendors</span>
        </Link>
        {user?.role === 'CUSTOMER' && (
          <>
            <Link href="/wishlist" className={`relative flex flex-col items-center gap-0.5 text-[11px] font-medium ${isActive('/wishlist') ? 'text-emerald-700' : 'text-stone-500'}`}>
              <Heart className="h-5 w-5" />
              <span>Saved</span>
              {wishlistIds.size > 0 && <span className="absolute -top-0.5 right-1 h-2 w-2 rounded-full bg-rose-500" />}
            </Link>
            <Link href="/orders" className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${isActive('/orders') ? 'text-emerald-700' : 'text-stone-500'}`}>
              <Package className="h-5 w-5" />
              <span>Orders</span>
            </Link>
          </>
        )}
        {user?.role === 'VENDOR' && (
          <Link href="/vendor" className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${isActive('/vendor') ? 'text-emerald-700' : 'text-stone-500'}`}>
            <Store className="h-5 w-5" />
            <span>Studio</span>
          </Link>
        )}
        {user?.role === 'ADMIN' && (
          <Link href="/admin" className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${isActive('/admin') ? 'text-emerald-700' : 'text-stone-500'}`}>
            <ShieldCheck className="h-5 w-5" />
            <span>Admin</span>
          </Link>
        )}
        <Link href={user ? '/account' : '/login'} className={`relative flex flex-col items-center gap-0.5 text-[11px] font-medium ${isActive('/account') || isActive('/login') ? 'text-emerald-700' : 'text-stone-500'}`}>
          <UserIcon className="h-5 w-5" />
          <span>{user ? 'Account' : 'Login'}</span>
          {unreadNotifs > 0 && <span className="absolute -top-0.5 right-1 h-2 w-2 rounded-full bg-rose-500" />}
        </Link>
      </nav>
    </>
  );
}
