import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OptiCore 360',
  description: 'ERP SaaS para óticas, redes, filiais e franquias',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
