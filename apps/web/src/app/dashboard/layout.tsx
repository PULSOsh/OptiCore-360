'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api, type Notification } from '@/lib/api';
import { MeProvider, useMe } from '@/lib/me-context';
import { CrumbProvider, useCrumb } from '@/lib/crumb-context';
import { NAV_SECTIONS } from '@/lib/nav-config';
import { BrandLogo } from '@/lib/brand/BrandLogo';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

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

function timeAgo(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min atrás`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h atrás`;
  const days = Math.floor(hours / 24);
  return `${days} d atrás`;
}

function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  async function reload() {
    try {
      const { notifications } = await api.listNotifications();
      setNotifications(notifications);
    } catch {
      /* avisos nao devem quebrar o dashboard */
    }
  }

  useEffect(() => {
    reload();
    const interval = setInterval(reload, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleOpenNotification(n: Notification) {
    setOpen(false);
    if (!n.read) {
      try {
        await api.markNotificationRead(n.id);
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      } catch {
        /* ignore */
      }
    }
    if (n.link) {
      router.push(n.link);
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      /* ignore */
    }
  }

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button className="icon-btn" title="Avisos" onClick={() => setOpen((v) => !v)} style={{ position: 'relative' }}>
        <OptiCoreIcon name="notification" size={20} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              background: 'var(--teal-500, #2f8f82)',
              color: '#fff',
              borderRadius: 999,
              fontSize: 10,
              fontWeight: 800,
              minWidth: 16,
              height: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div
          className="card"
          style={{
            position: 'absolute',
            top: 48,
            right: 0,
            width: 320,
            maxHeight: 400,
            overflowY: 'auto',
            zIndex: 70,
            padding: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 14px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <b style={{ fontSize: 13 }}>Avisos</b>
            {unreadCount > 0 && (
              <button className="btn-link" onClick={handleMarkAllRead}>
                marcar todas como lidas
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>
              Nenhum aviso por aqui.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => handleOpenNotification(n)}
                style={{
                  padding: '10px 14px',
                  borderBottom: '1px solid var(--border)',
                  cursor: 'pointer',
                  background: n.read ? 'transparent' : 'rgba(47, 143, 130, 0.06)',
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: n.read ? 500 : 800 }}>{n.title}</div>
                <div style={{ fontSize: 11.5 }} className="muted">
                  {n.message}
                </div>
                <small className="muted" style={{ fontSize: 10 }}>
                  {timeAgo(n.createdAt)}
                </small>
              </div>
            ))
          )}
        </div>
      )}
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
          <BrandLogo variant="horizontal" className="brand-logo-img brand-logo-full" />
          <BrandLogo variant="mark" className="brand-logo-img brand-logo-collapsed" />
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
                  <OptiCoreIcon name={section.icon} size={20} className="nav-icon" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="muted"
            style={{
              background: 'none',
              border: 0,
              cursor: 'pointer',
              font: 'inherit',
              padding: '9px 11px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
            onClick={handleLogout}
          >
            <OptiCoreIcon name="logout" size={16} aria-hidden="true" /> Sair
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
            <OptiCoreIcon name="menu" size={20} />
          </button>
          <div className="crumb">
            {tenantName} <span>›</span> {crumb.section} <span>›</span> <b>{crumb.label}</b>
          </div>
          <div className="top-spacer" />
          <button className="search-btn" onClick={() => setCommandOpen(true)}>
            <OptiCoreIcon name="search" size={16} aria-hidden="true" />
            <span>Buscar clientes, OS, produtos ou executar uma ação...</span>
            <span className="key">⌘ K</span>
          </button>
          <NotificationBell />
          <button className="icon-btn" title="Ajuda">
            <OptiCoreIcon name="help" size={20} />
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
