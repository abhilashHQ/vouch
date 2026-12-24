import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geist = Geist({ variable: '--font-geist', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://tarebox.vercel.app'),
  title: 'Tarebox, the software engineer that proves its work',
  description:
    'Give Tarebox a feature, a migration or a mess to clean up. It plans, builds in its own cloud sandbox, and brings back a pull request your tests have already passed.',
  openGraph: { type: 'website', siteName: 'Tarebox', url: '/' },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
