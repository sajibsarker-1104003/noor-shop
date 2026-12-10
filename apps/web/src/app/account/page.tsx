'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Bell, User, Lock, CheckCheck } from 'lucide-react';
import { api, dateTime, useData } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { PageTransition } from '@/components/motion';

export default function Account() {
  const { user, refreshUser, refreshBadges, toast } = useAuth();
  const { data, reload } = useData<any[]>(user ? '/notifications' : null);
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <div className="card mx-auto max-w-md py-10 text-center">
        <p className="mb-4 text-stone-600">Log in to manage your account and notifications.</p>
        <Link className="btn" href="/login">Log in</Link>
      </div>
    );
  }

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/auth/profile', 'PATCH', Object.fromEntries(new FormData(e.currentTarget)));
      await refreshUser();
      toast('Profile saved');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api('/auth/change-password', 'POST', Object.fromEntries(new FormData(form)));
      form.reset();
      toast('Password updated successfully');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  return (
    <PageTransition className="grid gap-8 lg:grid-cols-[24rem_1fr]">
      {/* Profile & Security Column */}
      <div className="space-y-6">
        <form onSubmit={saveProfile} className="card space-y-3">
          <div className="flex items-center gap-3 border-b border-stone-100 pb-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 font-bold">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-bold text-stone-900">{user.name}</h1>
              <p className="text-xs text-stone-500">{user.email} · {user.role}</p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Full Name</label>
            <input className="input" name="name" defaultValue={user.name} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Default Mobile</label>
            <input className="input" name="phone" defaultValue={user.phone} placeholder="01XXXXXXXXX" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Default City</label>
            <input className="input" name="defaultCity" defaultValue={user.defaultCity} placeholder="Dhaka" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Saved Delivery Address</label>
            <textarea className="input" rows={2} name="defaultAddress" defaultValue={user.defaultAddress} placeholder="House, road, area..." />
          </div>
          <button className="btn w-full" disabled={busy}>Save Profile</button>
        </form>

        <form onSubmit={changePassword} className="card space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900"><Lock className="h-4 w-4 text-emerald-700" /> Change Password</h2>
          <input className="input" type="password" name="currentPassword" placeholder="Current password" required />
          <input className="input" type="password" name="newPassword" placeholder="New password (8+ chars)" minLength={8} required />
          <button className="btn-light w-full">Update Password</button>
        </form>
      </div>

      {/* Notifications Feed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-stone-900">
            <Bell className="h-5 w-5 text-emerald-700" /> Notifications
          </h2>
          <button
            className="btn-light text-xs"
            onClick={async () => {
              await api('/notifications/read', 'PATCH');
              await Promise.all([reload(), refreshBadges()]);
              toast('All marked as read');
            }}
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        </div>

        {data && !data.length && <div className="card py-12 text-center text-sm text-stone-500">You are all caught up!</div>}

        <div className="space-y-2.5">
          {data?.map((n) => (
            <div
              key={n.id}
              className={`card flex items-start justify-between gap-3 text-sm ${
                n.read ? 'bg-white text-stone-500' : 'border-emerald-200 bg-emerald-50/40 font-semibold text-stone-900'
              }`}
            >
              <span>{n.message}</span>
              <span className="shrink-0 text-xs font-normal text-stone-400">{dateTime(n.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </PageTransition>
  );
}
