'use client';
import Link from 'next/link';
import { api, day, useData } from '@/lib/api';
import { useAuth } from '@/components/auth';

export default function Account() {
  const { user } = useAuth();
  const { data, reload } = useData<any[]>(user ? '/notifications' : null);
  if (!user) return <p><Link className="underline" href="/login">Log in</Link> to see your account.</p>;
  return (
    <div className="space-y-3">
      <h1 className="title">{user.name}</h1>
      <p className="text-sm">{user.email} · {user.role}</p>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Notifications</h2>
        <button className="btn-light" onClick={async () => { await api('/notifications/read', 'PATCH'); await reload(); }}>Mark all read</button>
      </div>
      {data && !data.length && <p>Nothing yet.</p>}
      {data?.map((n) => (
        <div key={n.id} className={`card text-sm ${n.read ? 'text-stone-500' : 'font-medium'}`}>{n.message} · {day(n.createdAt)}</div>
      ))}
    </div>
  );
}
