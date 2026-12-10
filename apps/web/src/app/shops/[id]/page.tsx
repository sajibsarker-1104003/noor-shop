'use client';
import { useParams } from 'next/navigation';
import { Store, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useData } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText, ProductCard } from '@/components/ui';
import { PageTransition, StaggerGrid, StaggerItem } from '@/components/motion';

export default function ShopDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useData(`/shops/${id}`);
  const { wishlistIds, toggleWishlist } = useAuth();

  if (error) return <ErrorText text={error} />;
  if (!data) return <div className="h-64 animate-pulse rounded-3xl bg-stone-200/70" />;

  const { vendor, products } = data;

  return (
    <PageTransition className="space-y-8">
      <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
        <div className="h-32 sm:h-44 bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-800" />
        <div className="px-6 pb-6">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-emerald-100 text-emerald-800 shadow-md">
                {vendor.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={vendor.logoUrl} alt={vendor.shopName} className="h-full w-full rounded-xl object-cover" />
                ) : (
                  <Store className="h-9 w-9" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-stone-900">{vendor.shopName}</h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-stone-500">
                  {vendor.city && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {vendor.city}</span>}
                  {vendor.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {vendor.phone}</span>}
                </div>
              </div>
            </div>
            <span className="badge text-sm">{products.length} Products</span>
          </div>
          {vendor.description && <p className="mt-4 max-w-2xl text-sm text-stone-600">{vendor.description}</p>}
        </div>
      </section>

      <StaggerGrid className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p: any) => (
          <StaggerItem key={p.id}>
            <ProductCard p={p} isSaved={wishlistIds.has(p.id)} onToggleSave={toggleWishlist} />
          </StaggerItem>
        ))}
      </StaggerGrid>
    </PageTransition>
  );
}
