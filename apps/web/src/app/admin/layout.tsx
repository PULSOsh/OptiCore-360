'use client';

import { MeProvider } from '@/lib/me-context';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <MeProvider>{children}</MeProvider>;
}
