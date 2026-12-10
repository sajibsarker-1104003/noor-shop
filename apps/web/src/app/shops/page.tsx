'use client';
import Link from 'next/link';
import { Store, MapPin, ArrowRight, ShieldCheck } from 'lucide-react';
import { useData } from '@/lib/api';
import { ErrorText } from '@/components/ui';
import { PageTransition, StaggerGrid, StaggerItem } from '@/components/motion';

export default function ShopsPage() {
  const { data, loading, error } = useData<any[]>('/shops');

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="title">Verified Shops</h1>
        <p className="mt-1 text-sm text-stone-500">Explore independent merchants vetted by NoorShop.</p>
      </div>
      <ErrorText text={error} />
      {loading && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="card h-44 animate-pulse bg-stone-100" />)}</div>}
      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((v) => (
          <StaggerItem key={v.id}>
            <Link href={`/shops/${v.id}`} className="card card-hover flex h-full flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 font-bold text-xl">
                    {v.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.logoUrl} alt={v.shopName} className="h-12 w-12 rounded-2xl object-cover" />
                    ) : (
                      <Store className="h-6 w-6" />
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-bold text-stone-900">{v.shopName}</h2>
                {v.city && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-500">
                    <MapPin className="h-3 w-3" /> {v.city}
                  </p>
                )}
                <p className="mt-2 line-clamp-2 text-sm text-stone-600">
                  {v.description || 'Quality products fulfilled directly with buyer protection.'}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1 text-sm font-semibold text-emerald-700">
                <span>Visit storefront</span>
                <ArrowRight className="h-4 w-4" />
              </div>
            </Link>
          </StaggerItem>
        ))}
      </StaggerGrid>
    </PageTransition>
  );
}
