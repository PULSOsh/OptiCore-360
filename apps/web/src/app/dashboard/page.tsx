'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, type MeResponse } from '@/lib/api';

export default function DashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .me()
      .then(setMe)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.push('/login');
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function handleLogout() {
    await api.logout();
    router.push('/login');
  }

  if (loading) {
    return <div className="dashboard-shell" />;
  }

  if (!me) {
    return null;
  }

  const primaryUnit = me.memberships[0]?.unit;
  const primaryRole = me.memberships[0]?.role;

  return (
    <div className="dashboard-shell">
      <header className="dashboard-topbar">
        <span className="dashboard-brand">OptiCore 360</span>
        <button className="btn-link" onClick={handleLogout}>
          Sair
        </button>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-card">
          <h3>Bem-vindo, {me.user.name}</h3>
          <p>{me.user.email}</p>
        </div>

        <div className="dashboard-card">
          <h3>Empresa</h3>
          <p>
            {me.tenant?.name} — plano {me.tenant?.plan.toLowerCase()} ({me.tenant?.status.toLowerCase()})
          </p>
        </div>

        <div className="dashboard-card">
          <h3>Unidade</h3>
          <p>
            {primaryUnit?.name} ({primaryUnit?.type})
          </p>
        </div>

        <div className="dashboard-card">
          <h3>Seu papel</h3>
          <p>{primaryRole?.name}</p>
        </div>
      </section>
    </div>
  );
}
