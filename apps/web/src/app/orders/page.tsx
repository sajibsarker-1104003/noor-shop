'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Package, RotateCw, ChevronRight } from 'lucide-react';
import { api, day, taka, useData } from '@/lib/api';
import { Gate, useAuth } from '@/components/auth';
import { ErrorText, StatusBadge } from '@/components/ui';
import { PageTransition, StaggerGrid, StaggerItem } from '@/components/motion';

function Orders() {
  const { data, error } = useData<any[]>('/orders');
  const { refreshBadges, toast } = useAuth();
  const router = useRouter();

  async function reorder(e: React.MouseEvent, id: string) {
    e.preventDefault();
    try {
      const res = await api<{ added: number }>(`/orders/${id}/reorder`, 'POST');
      await refreshBadges();
      toast(`${res.added} item(s) added back to cart`);
      router.push('/cart');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="title">My Orders</h1>
        <p className="text-sm text-stone-500">Track shipments across sellers and reorder favorites in one tap.</p>
      </div>
      <ErrorText text={error} />
      {data && !data.length && (
        <div className="card py-16 text-center">
          <Package className="mx-auto mb-3 h-10 w-10 text-stone-300" />
          <p className="font-semibold text-stone-800">No orders yet</p>
          <Link href="/" className="btn mt-4">Start Shopping</Link>
        </div>
      )}
      <StaggerGrid className="space-y-3">
        {data?.map((o) => (
          <StaggerItem key={o.id}>
            <Link href={`/orders/${o.id}`} className="card card-hover flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-stone-900">#{o.id.slice(0, 8).toUpperCase()}</span>
                  <StatusBadge status={o.status} />
                  <span className="text-xs text-stone-400">{day(o.createdAt)}</span>
                </div>
                <p className="text-xs text-stone-500">
                  {o.vendorOrders?.length ?? 1} package(s) · Payment: {o.paymentMethod} ({o.paymentStatus})
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span className="text-lg font-extrabold text-emerald-700">{taka(o.total)}</span>
                <button type="button" onClick={(e) => reorder(e, o.id)} className="btn-light text-xs">
                  <RotateCw className="h-3.5 w-3.5" /> Reorder
                </button>
                <ChevronRight className="h-4 w-4 text-stone-400" />
              </div>
            </Link>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </PageTransition>
  );
}

export default function OrdersPage() {
  return <Gate role="CUSTOMER"><Orders /></Gate>;
}
