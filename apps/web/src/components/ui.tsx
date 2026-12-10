'use client';
import Link from 'next/link';
import { Heart, Star, Store, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { taka } from '@/lib/api';

export const ErrorText = ({ text }: { text: string }) =>
  text ? (
    <div role="alert" className="my-2 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{text}</span>
    </div>
  ) : null;

export const SuccessText = ({ text }: { text: string }) =>
  text ? (
    <div role="status" className="my-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      <span>{text}</span>
    </div>
  ) : null;

export function Thumb({ src, name, className = '' }: { src?: string; name: string; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      loading="lazy"
      className={`aspect-square w-full rounded-xl object-cover transition-transform duration-500 group-hover:scale-105 ${className}`}
    />
  ) : (
    <div
      aria-hidden
      className={`flex aspect-square w-full items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 via-teal-50 to-stone-100 text-5xl font-bold text-emerald-700 transition-transform duration-500 group-hover:scale-105 ${className}`}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    CONFIRMED: 'bg-sky-50 text-sky-700 border-sky-200',
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    PROCESSING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    PACKED: 'bg-violet-50 text-violet-700 border-violet-200',
    SHIPPED: 'bg-blue-50 text-blue-700 border-blue-200',
    DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CANCELLED: 'bg-red-50 text-red-700 border-red-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
    SUSPENDED: 'bg-red-50 text-red-700 border-red-200',
    REQUESTED: 'bg-orange-50 text-orange-700 border-orange-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${styles[status] ?? 'bg-stone-100 text-stone-700 border-stone-200'}`}>
      {status}
    </span>
  );
}

export function Stars({ rating, count }: { rating: number; count?: number }) {
  const val = Number(rating || 0);
  return (
    <div className="inline-flex items-center gap-1 text-xs">
      <div className="flex items-center text-amber-400">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={`h-3.5 w-3.5 ${i <= Math.round(val) ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
        ))}
      </div>
      <span className="font-semibold text-stone-700">{val > 0 ? val.toFixed(1) : 'New'}</span>
      {count !== undefined && count > 0 && <span className="text-stone-400">({count})</span>}
    </div>
  );
}

export function ProductCard({
  p, isSaved, onToggleSave,
}: { p: any; isSaved?: boolean; onToggleSave?: (id: string) => void }) {
  const prices = p.variants?.map((v: any) => v.price) ?? [];
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const cheapestVariant = p.variants?.find((v: any) => v.price === minPrice);
  const compareAt = cheapestVariant?.compareAtPrice;
  const discountPct = compareAt && compareAt > minPrice ? Math.round(((compareAt - minPrice) / compareAt) * 100) : 0;
  const totalStock = p.variants?.reduce((acc: number, v: any) => acc + Math.max(0, v.stock - v.reserved), 0) ?? 0;

  return (
    <div className="group card card-hover relative flex flex-col overflow-hidden p-3 sm:p-4">
      <div className="relative overflow-hidden rounded-xl bg-stone-100">
        <Link href={`/products/${p.id}`} className="block">
          <Thumb src={p.imageUrl} name={p.name} />
        </Link>
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {p.featured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-900/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase backdrop-blur-sm">
              <Sparkles className="h-2.5 w-2.5 text-amber-300" /> Featured
            </span>
          )}
          {discountPct > 0 && (
            <span className="inline-flex items-center rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
              -{discountPct}%
            </span>
          )}
        </div>
        {onToggleSave && (
          <button
            type="button"
            aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            onClick={(e) => { e.preventDefault(); onToggleSave(p.id); }}
            className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur-sm transition hover:scale-110 hover:bg-white"
          >
            <Heart className={`h-4 w-4 transition ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-stone-600'}`} />
          </button>
        )}
        {totalStock === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-stone-900/45 backdrop-blur-[1px]">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-stone-900">Out of stock</span>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <div className="mb-1 flex items-center justify-between gap-2">
          {p.vendor && (
            <Link href={`/shops/${p.vendor.id}`} className="inline-flex items-center gap-1 truncate text-xs font-medium text-stone-500 hover:text-emerald-700">
              <Store className="h-3 w-3 shrink-0" />
              <span className="truncate">{p.vendor.shopName}</span>
            </Link>
          )}
          <Stars rating={p.ratingAvg} />
        </div>

        <Link href={`/products/${p.id}`} className="line-clamp-2 text-sm sm:text-base font-semibold text-stone-900 transition group-hover:text-emerald-700">
          {p.name}
        </Link>

        <div className="mt-auto pt-3 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-base sm:text-lg font-bold text-emerald-700">{taka(minPrice)}</span>
            {compareAt && compareAt > minPrice && (
              <span className="text-xs text-stone-400 line-through">{taka(compareAt)}</span>
            )}
          </div>
          {p.variants?.length > 1 && (
            <span className="text-[11px] font-medium text-stone-400">{p.variants.length} options</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="card animate-pulse p-3 sm:p-4">
      <div className="aspect-square w-full rounded-xl bg-stone-200/70" />
      <div className="mt-3 h-3 w-1/2 rounded bg-stone-200/70" />
      <div className="mt-2 h-4 w-4/5 rounded bg-stone-200/70" />
      <div className="mt-4 h-5 w-1/3 rounded bg-stone-200/70" />
    </div>
  );
}
