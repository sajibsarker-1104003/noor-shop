import type { Metadata } from 'next';
import { AuthProvider, Header } from '@/components/auth';
import './globals.css';

export const metadata: Metadata = { title: 'NoorShop', description: 'Multi-vendor online marketplace' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Header />
          <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-stone-500">© NoorShop · Cash on delivery</footer>
        </AuthProvider>
      </body>
    </html>
  );
}
