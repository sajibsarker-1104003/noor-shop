import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthProvider, Header } from '@/components/auth';
import './globals.css';

export const metadata: Metadata = {
  title: 'NoorShop — Modern Multi-Vendor Marketplace',
  description: 'Curated local shops, verified sellers, single-cart checkout, and reliable cash on delivery across Bangladesh.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col pb-16 md:pb-0">
        <AuthProvider>
          <Header />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
          <footer className="mt-12 border-t border-stone-200/80 bg-white">
            <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <p className="font-bold text-stone-800">NoorShop Marketplace</p>
                <p className="text-xs text-stone-500">Multi-vendor commerce · Dhaka & Nationwide Delivery · 7-Day Returns</p>
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-medium">
                <Link href="/" className="hover:text-emerald-700">Marketplace</Link>
                <Link href="/shops" className="hover:text-emerald-700">All Shops</Link>
                <Link href="/register" className="hover:text-emerald-700">Become a Seller</Link>
              </div>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
