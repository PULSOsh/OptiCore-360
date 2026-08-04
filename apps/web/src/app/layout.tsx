import type { Metadata } from 'next';
import './globals.css';
import { FormExperience } from '@/lib/form-experience';

export const metadata: Metadata = {
  title: 'OptiCore 360',
  description: 'ERP SaaS para óticas, redes, filiais e franquias',
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
    other: [{ rel: 'mask-icon', url: '/safari-pinned-tab.svg', color: '#0D3B38' }],
  },
  openGraph: {
    images: ['/icons/og-image-1200x630.png'],
  },
};

export const viewport = {
  themeColor: '#0D3B38',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body><FormExperience />{children}</body>
    </html>
  );
}
