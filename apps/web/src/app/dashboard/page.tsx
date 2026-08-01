'use client';

import { useMe } from '@/lib/me-context';

export default function DashboardPage() {
  const me = useMe();
  const primaryUnit = me.memberships[0]?.unit;
  const primaryRole = me.memberships[0]?.role;

  return (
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
  );
}
