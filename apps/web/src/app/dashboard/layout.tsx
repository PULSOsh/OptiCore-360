'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { MeProvider } from '@/lib/me-context';

function TopBar() {
  const router = useRouter();

  async function handleLogout() {
    await api.logout();
    router.push('/login');
  }

  return (
    <header className="dashboard-topbar">
      <span className="dashboard-brand">OptiCore 360</span>
      <nav style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
        <Link href="/dashboard" className="btn-link">
          Início
        </Link>
        <Link href="/dashboard/clientes" className="btn-link">
          Clientes
        </Link>
        <button className="btn-link" onClick={handleLogout}>
          Sair
        </button>
      </nav>
    </header>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dashboard-shell">
      <TopBar />
      <MeProvider>{children}</MeProvider>
    </div>
  );
}
