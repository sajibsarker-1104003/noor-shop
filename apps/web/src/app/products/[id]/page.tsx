'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Heart, ShoppingBag, Store, ShieldCheck, Truck, RotateCcw, Star, CheckCircle2 } from 'lucide-react';
import { api, day, taka, useData } from '@/lib/api';
import { useAuth } from '@/components/auth';
import { ErrorText, Stars, Thumb } from '@/components/ui';
import { PageTransition } from '@/components/motion';

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { data: p, error, reload } = useData(`/products/${id}`);
  const { user, wishlistIds, toggleWishlist, refreshBadges, toast } = useAuth();
  const router = useRouter();
  const [chosen, setChosen] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  if (!p) return error ? <ErrorText text={error} /> : <div className="h-96 animate-pulse rounded-3xl bg-stone-200/70" />;

  const variant = p.variants.find((v: any) => v.id === chosen) ?? p.variants[0];
  const available = variant ? variant.stock - variant.reserved : 0;
  const isSaved = wishlistIds.has(p.id);

  async function add() {
    if (!user) return router.push('/login');
    setBusy(true);
    try {
      await api('/cart', 'PUT', { variantId: variant.id, quantity });
      await refreshBadges();
      toast('Added to cart!');
      router.push('/cart');
    } catch (e: any) {
      setMessage(e.message);
      setBusy(false);
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setReviewBusy(true);
    try {
      await api('/reviews', 'POST', { productId: p.id, rating, comment });
      toast('Review published!');
      setComment('');
      await reload();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setReviewBusy(false);
    }
  }

  return (
    <PageTransition className="space-y-10">
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Product Image */}
        <div className="card overflow-hidden p-3 sm:p-4">
          <Thumb src={p.imageUrl} name={p.name} className="max-h-[520px]" />
        </div>

        {/* Product Purchase Info */}
        <div className="flex flex-col space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/shops/${p.vendor.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">
                <Store className="h-3.5 w-3.5" />
                <span>{p.vendor.shopName}</span>
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              </Link>
              <Stars rating={p.ratingAvg} count={p.reviewCount} />
            </div>

            <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-stone-900">{p.name}</h1>

            {variant && (
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-emerald-700">{taka(variant.price)}</span>
                {variant.compareAtPrice && variant.compareAtPrice > variant.price && (
                  <>
                    <span className="text-lg text-stone-400 line-through">{taka(variant.compareAtPrice)}</span>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                      Save {taka(variant.compareAtPrice - variant.price)}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {p.description && <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-stone-600">{p.description}</p>}

          {p.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {p.tags.filter(Boolean).map((tag: string) => (
                <span key={tag} className="badge text-stone-500">#{tag}</span>
              ))}
            </div>
          )}

          {/* Variants */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-stone-500">
              <span>Select Option</span>
              <span className={available > 0 ? 'text-emerald-700' : 'text-red-600'}>
                {available > 0 ? `${available} units available` : 'Out of stock'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {p.variants.map((v: any) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => { setChosen(v.id); setQuantity(1); }}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                    v.id === variant.id
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-700/20'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                  }`}
                >
                  {v.name} · {taka(v.price)}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity + Add to Cart + Wishlist */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center rounded-xl border border-stone-200 bg-white">
              <button
                type="button"
                className="px-3.5 py-2.5 text-base font-bold text-stone-600 hover:text-stone-900 disabled:opacity-40"
                disabled={quantity <= 1}
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
              >
                −
              </button>
              <span className="w-10 text-center text-sm font-bold">{quantity}</span>
              <button
                type="button"
                className="px-3.5 py-2.5 text-base font-bold text-stone-600 hover:text-stone-900 disabled:opacity-40"
                disabled={quantity >= Math.min(available, 100)}
                onClick={() => setQuantity(Math.min(available, 100, quantity + 1))}
              >
                +
              </button>
            </div>

            <button
              className="btn flex-1 py-3 text-base"
              disabled={busy || available < 1 || (!!user && user.role !== 'CUSTOMER')}
              onClick={add}
            >
              <ShoppingBag className="h-5 w-5" />
              {busy ? 'Adding…' : 'Add to Cart'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(p.id)}
              aria-label="Save to wishlist"
              className={`btn-light h-12 w-12 p-0 ${isSaved ? 'border-rose-200 bg-rose-50 text-rose-600' : ''}`}
            >
              <Heart className={`h-5 w-5 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
          </div>

          <ErrorText text={message} />

          {/* Delivery Guarantees */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4 text-xs text-stone-600">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>Fast COD delivery across BD</span>
            </div>
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>7-day return protection</span>
            </div>
          </div>
        </div>
      </div>

      {/* Verified Customer Reviews */}
      <section className="grid gap-6 border-t border-stone-200 pt-8 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-stone-900">Customer Reviews ({p.reviewCount})</h2>
            <Stars rating={p.ratingAvg} count={p.reviewCount} />
          </div>

          {!p.reviews?.length ? (
            <div className="card py-8 text-center text-sm text-stone-500">
              No reviews yet. Verified buyers can share their experience once delivered.
            </div>
          ) : (
            <div className="space-y-3">
              {p.reviews.map((r: any) => (
                <div key={r.id} className="card space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-900">{r.user?.name ?? 'Customer'}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Verified Buyer
                      </span>
                    </div>
                    <span className="text-xs text-stone-400">{day(r.createdAt)}</span>
                  </div>
                  <Stars rating={r.rating} />
                  {r.comment && <p className="text-sm text-stone-600">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {user?.role === 'CUSTOMER' && (
          <form onSubmit={submitReview} className="card h-fit space-y-3">
            <h3 className="font-bold text-stone-900">Write a Review</h3>
            <p className="text-xs text-stone-500">Available after your order is delivered.</p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1 transition hover:scale-110"
                >
                  <Star className={`h-6 w-6 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
                </button>
              ))}
            </div>
            <textarea
              className="input"
              rows={3}
              placeholder="Share quality, fit, or delivery feedback..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <button className="btn w-full" disabled={reviewBusy}>
              {reviewBusy ? 'Submitting…' : 'Publish Review'}
            </button>
          </form>
        )}
      </section>
    </PageTransition>
  );
}
