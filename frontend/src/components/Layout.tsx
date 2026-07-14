import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Box,
  Calendar,
  ChevronRight,
  Eye,
  Home,
  Menu,
  Settings,
  DollarSign,
  BriefcaseBusiness,
  Target,
  Sparkles,
  UserRound,
  Users,
  X,
  Megaphone,
  Package,
  Stethoscope,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { SurfaceCard } from './PageChrome';
import { useAuth } from '../auth/AuthProvider';


type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  path: string;
  permissions?: string[];
};

type NavSection = {
  label: string;
  items: NavItem[];
};

const navSections: NavSection[] = [
  {
    label: 'Visão geral',
    items: [
      { id: 'dashboard', label: 'Painel principal', icon: Home, path: '/', permissions: ['DASHBOARD_READ'] },
      { id: 'crm', label: 'Clientes', icon: Users, path: '/crm', permissions: ['CUSTOMERS_READ', 'CUSTOMERS_WRITE'] },
    ],
  },
  {
    label: 'Operação',
    items: [
      { id: 'sales', label: 'Vendas', icon: Activity, path: '/sales', permissions: ['SALES_CREATE', 'SALES_FINANCE'] },
      { id: 'finance', label: 'Financeiro', icon: DollarSign, path: '/financeiro', permissions: ['SALES_FINANCE', 'SETTINGS_WRITE'] },
      { id: 'calendar', label: 'Agenda', icon: Calendar, path: '/calendar', permissions: ['SCHEDULE_READ'] },
      { id: 'os', label: 'OS', icon: Box, path: '/os', permissions: ['OS_READ', 'OS_WRITE'] },
      { id: 'inventory', label: 'Estoque', icon: Package, path: '/inventory', permissions: ['INVENTORY_READ', 'INVENTORY_WRITE'] },
    ],
  },
  {
    label: 'Inteligência',
    items: [
      { id: 'pupilometry', label: 'Pupilometria', icon: Eye, path: '/pupilometry', permissions: ['OS_WRITE', 'SALES_CREATE'] },
      { id: 'catalog', label: 'Catálogo', icon: Box, path: '/catalog', permissions: ['SETTINGS_WRITE', 'SALES_CREATE'] },
      { id: 'campaigns', label: 'Campanhas', icon: Megaphone, path: '/campaigns', permissions: ['SETTINGS_WRITE'] },
      { id: 'professionals', label: 'Médicos e Receitadores', icon: Stethoscope, path: '/professionals', permissions: ['CUSTOMERS_READ', 'SALES_CREATE'] },
      { id: 'performance', label: 'Meu desempenho', icon: Target, path: '/performance' }, // Todos podem ver o próprio
      { id: 'team', label: 'Equipe e acesso', icon: BriefcaseBusiness, path: '/team', permissions: ['TEAM_READ', 'TEAM_WRITE'] },
    ],
  },
];

function isActivePath(pathname: string, path: string) {
  return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);
}

function ProfileMenu({ id, onNavigate }: { id: string; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function closeAfterNavigation() {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
    onNavigate?.();
  }

  async function logoutFromProfile() {
    setOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-controls={id}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex w-full items-center gap-3 rounded-2xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brandPrimary"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
          <Sparkles size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-textPrimary">{user?.name ?? 'Minha conta'}</span>
          <span className="block text-xs text-textSecondary">{user === null ? 'Sessão ativa' : user.role}</span>
        </span>
        <ChevronRight size={16} className={open ? 'rotate-90 text-brandPrimary transition-transform' : 'text-textMuted transition-transform'} />
      </button>
      {open ? (
        <div id={id} role="menu" aria-label="Menu do perfil" className="absolute bottom-[calc(100%+0.5rem)] left-0 z-[60] w-64 rounded-2xl border border-border bg-surface p-2 shadow-xl">
          <Link to="/profile" role="menuitem" onClick={closeAfterNavigation} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-textSecondary hover:bg-surface-alt hover:text-textPrimary">
            <UserRound size={16} /> Meu perfil
          </Link>
          <Link to="/performance" role="menuitem" onClick={closeAfterNavigation} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-textSecondary hover:bg-surface-alt hover:text-textPrimary">
            <Target size={16} /> Meu desempenho
          </Link>
          {user?.permissions?.includes('SETTINGS_WRITE') && (
            <Link to="/settings" role="menuitem" onClick={closeAfterNavigation} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-textSecondary hover:bg-surface-alt hover:text-textPrimary">
              <Settings size={16} /> Configurações
            </Link>
          )}
          <button type="button" role="menuitem" onClick={() => { void logoutFromProfile(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50">Sair da conta</button>
        </div>
      ) : null}
    </div>
  );
}

export function Layout() {
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  function closeMobileNavigation({ restoreFocus = true }: { restoreFocus?: boolean } = {}) {
    setMobileNavOpen(false);
    if (restoreFocus) requestAnimationFrame(() => mobileMenuTriggerRef.current?.focus());
  }

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusableSelector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusDrawer = () => drawerRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMobileNavigation();
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;
      const focusable = Array.from(drawerRef.current.querySelectorAll<HTMLElement>(focusableSelector));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    focusDrawer();
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', trapFocus);
    };
  }, [mobileNavOpen]);

  return (
    <div className="relative h-dvh overflow-hidden text-textPrimary">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-0 h-72 w-72 rounded-full bg-brandPrimary/10 blur-3xl" />
        <div className="absolute right-0 top-16 h-72 w-72 rounded-full bg-brandSecondary/20 blur-3xl" />
      </div>

      <aside className="fixed inset-y-0 left-0 z-50 hidden w-80 flex-col border-r border-border/70 bg-surface/95 backdrop-blur-xl shadow-[18px_0_80px_-45px_rgba(0,0,0,0.55)] lg:flex">
        <Brand />
        <Navigation pathname={location.pathname} />
        <div className="border-t border-border/70 p-4"><SurfaceCard className="px-4 py-4"><ProfileMenu id="desktop-profile-menu" /></SurfaceCard></div>
      </aside>

      {/* Mobile Top Header */}
      <div className="fixed top-0 left-0 right-0 z-30 flex h-16 items-center justify-center bg-surface/80 backdrop-blur-xl border-b border-border/70 lg:hidden">
        <img src="/logo.svg" alt="OptiCore 360" className="h-8 w-auto object-contain" />
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 flex h-dvh min-h-0 flex-col lg:pl-80" inert={mobileNavOpen} aria-hidden={mobileNavOpen || undefined}>
        <main className="relative flex-1 min-h-0 overflow-y-auto px-3 pb-28 pt-20 sm:px-4 md:px-6 md:pb-10 md:pt-10">
          <div className="mx-auto w-full max-w-7xl"><Outlet /></div>
        </main>
      </div>

      {/* Bottom Tab Bar (Mobile) */}
      <BottomTabBar pathname={location.pathname} onOpenMenu={() => setMobileNavOpen(true)} />

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <aside ref={drawerRef} id="mobile-navigation" role="dialog" aria-modal="true" aria-label="Menu lateral" className="flex w-[92vw] max-w-md flex-col border-r border-border/70 bg-surface/98 shadow-[18px_0_80px_-40px_rgba(0,0,0,0.6)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-border/70 px-5 py-5"><Brand compact /><button type="button" aria-label="Fechar menu" className="grid h-11 w-11 place-items-center rounded-2xl border border-border/70 bg-surface-alt text-textPrimary" onClick={() => closeMobileNavigation()}><X size={18} /></button></div>
            <Navigation pathname={location.pathname} mobile onNavigate={() => closeMobileNavigation()} />
            <div className="mt-auto border-t border-border/70 p-4"><SurfaceCard className="px-4 py-4"><ProfileMenu id="mobile-profile-menu" onNavigate={() => closeMobileNavigation()} /></SurfaceCard></div>
          </aside>
          <button type="button" aria-label="Fechar menu lateral" className="flex-1 bg-slate-950/45 backdrop-blur-sm" onClick={() => closeMobileNavigation()} />
        </div>
      ) : null}
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={compact ? 'flex justify-center py-2' : 'border-b border-border/70 px-6 py-6'}><img src="/logo.svg" alt="OptiCore 360" className="h-11 sm:h-14 w-auto object-contain" /></div>;
}

function Navigation({ pathname, mobile = false, onNavigate }: { pathname: string; mobile?: boolean; onNavigate?: () => void }) {
  const { user } = useAuth();
  
  const filteredSections = navSections.map(section => ({
    ...section,
    items: section.items.filter(item => !item.permissions || (user && (user.role === 'ADMIN' || user.permissions.includes('ADMIN') || item.permissions.some(p => user.permissions.includes(p)))))
  })).filter(section => section.items.length > 0);

  return <div className={mobile ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-20' : 'flex-1 overflow-y-auto px-4 py-5'}><div className="space-y-6">{filteredSections.map((section) => <div key={section.label}><p className="px-3 text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">{section.label}</p><div className="mt-3 space-y-2">{section.items.map((item) => { const active = isActivePath(pathname, item.path); const Icon = item.icon; return <Link key={item.id} to={item.path} onClick={onNavigate} className={`group flex items-center gap-3 rounded-2xl border px-3 py-3 transition-all ${active ? 'border-brandPrimary/20 bg-brandPrimary-soft text-brandPrimary' : 'border-transparent text-textSecondary hover:border-border hover:bg-surface-alt/80 hover:text-textPrimary'}`}><span className={`grid h-10 w-10 place-items-center rounded-xl ${active ? 'bg-white text-brandPrimary shadow-sm' : 'bg-surface-alt text-textMuted'}`}><Icon size={18} /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.label}</span><span className="block text-[11px] text-textMuted">{active ? 'Tela aberta' : mobile ? 'Toque para abrir' : 'Abrir módulo'}</span></span><ChevronRight size={15} className={active ? 'text-brandPrimary' : 'text-textMuted opacity-0 transition-opacity group-hover:opacity-100'} /></Link>; })}</div></div>)}</div></div>;
}

function BottomTabBar({ pathname, onOpenMenu }: { pathname: string; onOpenMenu: () => void }) {
  const { user } = useAuth();
  
  const hasOperationRole = user?.role === 'ADMIN' || user?.permissions?.includes('ADMIN') || user?.permissions?.includes('OS_READ') || user?.permissions?.includes('SALES_CREATE');
  
  const tabsLeft = [
    { id: 'crm', label: 'Clientes', icon: Users, path: '/crm' },
  ];
  
  const centerTab = { id: 'home', label: 'Início', icon: Home, path: '/' };
  
  const tabsRight = [
    hasOperationRole 
      ? { id: 'os', label: 'OS', icon: Box, path: '/os' }
      : { id: 'performance', label: 'Painel', icon: Target, path: '/performance' },
    { id: 'profile', label: 'Perfil', icon: UserRound, path: '/profile' }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border/70 bg-surface/85 backdrop-blur-xl px-1 pb-[env(safe-area-inset-bottom)] pt-2 lg:hidden shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
      {/* 1. Botão do Menu Completo */}
      <button type="button" onClick={onOpenMenu} className="flex min-w-[60px] flex-col items-center gap-1 p-2">
        <span className="grid h-8 w-14 place-items-center rounded-full text-textMuted transition-all hover:text-textPrimary">
          <Menu size={20} />
        </span>
        <span className="text-[10px] font-semibold text-textMuted">Menu</span>
      </button>

      {/* 2. Clientes */}
      {tabsLeft.map((tab) => {
        const active = isActivePath(pathname, tab.path);
        const Icon = tab.icon;
        return (
          <Link key={tab.id} to={tab.path} className="flex min-w-[60px] flex-col items-center gap-1 p-2">
            <span className={`grid h-8 w-14 place-items-center rounded-full transition-all ${active ? 'bg-brandPrimary-soft text-brandPrimary' : 'text-textMuted hover:text-textPrimary'}`}>
              <Icon size={20} className={active ? 'fill-brandPrimary/20' : ''} />
            </span>
            <span className={`text-[10px] font-semibold ${active ? 'text-brandPrimary' : 'text-textMuted'}`}>
              {tab.label}
            </span>
          </Link>
        );
      })}

      {/* 3. Início (Center) */}
      <Link to={centerTab.path} className="flex min-w-[60px] flex-col items-center gap-1 p-2">
        <span className={`grid h-8 w-14 place-items-center rounded-full transition-all ${isActivePath(pathname, centerTab.path) ? 'bg-brandPrimary-soft text-brandPrimary' : 'text-textMuted hover:text-textPrimary'}`}>
          <centerTab.icon size={20} className={isActivePath(pathname, centerTab.path) ? 'fill-brandPrimary/20' : ''} />
        </span>
        <span className={`text-[10px] font-semibold ${isActivePath(pathname, centerTab.path) ? 'text-brandPrimary' : 'text-textMuted'}`}>
          {centerTab.label}
        </span>
      </Link>
      
      {/* 4 & 5. Painel/OS e Perfil */}
      {tabsRight.map((tab) => {
        const active = isActivePath(pathname, tab.path);
        const Icon = tab.icon;
        return (
          <Link key={tab.id} to={tab.path} className="flex min-w-[60px] flex-col items-center gap-1 p-2">
            <span className={`grid h-8 w-14 place-items-center rounded-full transition-all ${active ? 'bg-brandPrimary-soft text-brandPrimary' : 'text-textMuted hover:text-textPrimary'}`}>
              <Icon size={20} className={active ? 'fill-brandPrimary/20' : ''} />
            </span>
            <span className={`text-[10px] font-semibold ${active ? 'text-brandPrimary' : 'text-textMuted'}`}>
              {tab.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
