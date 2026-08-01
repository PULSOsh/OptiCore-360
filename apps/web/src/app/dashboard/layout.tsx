'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { MeProvider, useMe } from '@/lib/me-context';
import { CrumbProvider, useCrumb } from '@/lib/crumb-context';
import { NAV_SECTIONS } from '@/lib/nav-config';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();

  if (!open) return null;

  return (
    <div className="command-overlay show" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="command-box">
        <input className="command-input" placeholder="Digite uma busca ou comando..." autoFocus />
        <div className="command-results">
          <div
            className="command-item"
            style={{ cursor: 'pointer' }}
            onClick={() => {
              router.push('/dashboard/clientes/novo');
              onClose();
            }}
          >
            <b>Novo cliente</b>
            <br />
            <small className="muted">Cadastrar cliente com receita e medidas</small>
          </div>
          <div
            className="command-item"
            style={{ cursor: 'pointer' }}
            onClick={() => {
              router.push('/dashboard/clientes');
              onClose();
            }}
          >
            <b>Buscar clientes</b>
            <br />
            <small className="muted">Ver lista de clientes cadastrados</small>
          </div>
        </div>
      </div>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const router = useRouter();
  const { crumb } = useCrumb();
  const [commandOpen, setCommandOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function handleKeydown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
        setMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function handleLogout() {
    await api.logout();
    router.push('/login');
  }

  const tenantName = me.tenant?.name ?? '';
  const unit = me.memberships[0]?.unit;

  return (
    <div className="app">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <Link href="/dashboard" className="brand">
          <span className="brand-mark" />
          <span>OptiCore 360</span>
        </Link>
        <div className="tenant">
          <div className="tenant-logo">{initials(tenantName || 'OC')}</div>
          <div>
            <strong>{tenantName}</strong>
            <small>{unit ? `${unit.type === 'MATRIZ' ? 'Matriz' : unit.name}` : ''}</small>
          </div>
        </div>
        <nav className="nav">
          {NAV_SECTIONS.map((section) => (
            <div key={section.section}>
              <div className="nav-section">{section.section}</div>
              {section.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'active' : ''}
                >
                  <span className="nav-icon">{section.icon}</span>
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="muted"
            style={{ background: 'none', border: 0, cursor: 'pointer', font: 'inherit', padding: '9px 11px' }}
            onClick={handleLogout}
          >
            ⎋ Sair
          </button>
          <div className="powered">Powered by OptiCore 360</div>
        </div>
      </aside>

      <div
        className={`sidebar-backdrop ${menuOpen ? 'show' : ''}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />

      <main className="main">
        <header className="topbar">
          <button className="menu-btn" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}>
            ☰
          </button>
          <div className="crumb">
            {tenantName} <span>›</span> {crumb.section} <span>›</span> <b>{crumb.label}</b>
          </div>
          <div className="top-spacer" />
          <button className="search-btn" onClick={() => setCommandOpen(true)}>
            ⌕ <span>Buscar clientes, OS, produtos ou executar uma ação...</span>
            <span className="key">⌘ K</span>
          </button>
          <button className="icon-btn" title="Ajuda">
            ?
          </button>
          <div className="avatar" title={me.user.name}>
            {initials(me.user.name)}
          </div>
        </header>

        {children}
      </main>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <MeProvider>
      <CrumbProvider>
        <Shell>{children}</Shell>
      </CrumbProvider>
    </MeProvider>
  );
}
