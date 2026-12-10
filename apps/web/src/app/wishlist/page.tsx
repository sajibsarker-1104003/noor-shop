'use client';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useData } from '@/lib/api';
import { Gate, useAuth } from '@/components/auth';
import { ErrorText, ProductCard } from '@/components/ui';
import { PageTransition, StaggerGrid, StaggerItem } from '@/components/motion';

function WishlistContent() {
  const { data, error, reload } = useData<any[]>('/wishlist');
  const { wishlistIds, toggleWishlist } = useAuth();

  async function handleToggle(productId: string) {
    await toggleWishlist(productId);
    await reload();
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="title">My Wishlist</h1>
          <p className="text-sm text-stone-500">Items you saved for later.</p>
        </div>
        <span className="badge">{data?.length ?? 0} saved</span>
      </div>
      <ErrorText text={error} />
      {data && !data.length && (
        <div className="card py-16 text-center">
          <Heart className="mx-auto mb-3 h-10 w-10 text-stone-300" />
          <p className="font-semibold text-stone-800">Your wishlist is empty</p>
          <p className="mt-1 text-sm text-stone-500">Tap the heart icon on any product to save it here.</p>
          <Link href="/" className="btn mt-4">Explore Marketplace</Link>
        </div>
      )}
      <StaggerGrid className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {data?.map((item: any) => (
          <StaggerItem key={item.id}>
            <ProductCard p={item.product} isSaved={wishlistIds.has(item.productId)} onToggleSave={handleToggle} />
          </StaggerItem>
        ))}
      </StaggerGrid>
    </PageTransition>
  );
}

export default function WishlistPage() {
  return <Gate role="CUSTOMER"><WishlistContent /></Gate>;
}
