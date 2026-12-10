'use client';
import Link from 'next/link';
import { day, taka, useData } from '@/lib/api';
import { Gate } from '@/components/auth';
import { ErrorText } from '@/components/ui';

function Orders() {
  const { data, error } = useData<any[]>('/orders');
  return (
    <div className="space-y-3">
      <h1 className="title">My orders</h1>
      <ErrorText text={error} />
      {data && !data.length && <p>No orders yet.</p>}
      {data?.map((o) => (
        <Link key={o.id} href={`/orders/${o.id}`} className="card flex flex-wrap justify-between gap-2">
          <span className="font-semibold">#{o.id.slice(0, 8)}</span>
          <span>{day(o.createdAt)}</span>
          <span className="badge">{o.status}</span>
          <span>{taka(o.total)}</span>
        </Link>
      ))}
    </div>
  );
}

export default function OrdersPage() {
  return <Gate role="CUSTOMER"><Orders /></Gate>;
}
