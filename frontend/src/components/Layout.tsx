import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  Box,
  Calendar,
  ChevronRight,
  Eye,
  Home,
  Menu,
  Search,
  Settings,
  BriefcaseBusiness,
  Target,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { SurfaceCard } from './PageChrome';

type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  path: string;
};

type NavSection = {
  label: string;
  items: NavItem[];
};

const navSections: NavSection[] = [
  {
    label: 'VisÃƒÂ£o geral',
    items: [
      { id: 'dashboard', label: 'Painel principal', icon: Home, path: '/' },
      { id: 'crm', label: 'Clientes', icon: Users, path: '/crm' },
    ],
  },
  {
    label: 'OperaÃƒÂ§ÃƒÂ£o',
    items: [
      { id: 'sales', label: 'Vendas', icon: Activity, path: '/sales' },
      { id: 'calendar', label: 'Agenda', icon: Calendar, path: '/calendar' },
      { id: 'os', label: 'OS', icon: Box, path: '/os' },
    ],
  },
  {
    label: 'InteligÃƒÂªncia',
    items: [
      { id: 'pupilometry', label: 'Pupilometria', icon: Eye, path: '/pupilometry' },
      { id: 'catalog', label: 'CatÃƒÂ¡logo', icon: Box, path: '/catalog' },
      { id: 'performance', label: 'Meu desempenho', icon: Target, path: '/performance' },
      { id: 'team', label: 'Equipe e acesso', icon: BriefcaseBusiness, path: '/team' },
      { id: 'settings', label: 'ConfiguraÃƒÂ§ÃƒÂµes', icon: Settings, path: '/settings' },
    ],
  },
];

const navItems = navSections.flatMap((section) => section.items);

function isActivePath(pathname: string, path: string) {
  if (path === '/') {
    return pathname === '/';
  }

  return pathname === path || pathname.startsWith(`${path}/`);
}

export function Layout() {
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  const currentItem = useMemo(
    () => navItems.find((item) => isActivePath(location.pathname, item.path)),
    [location.pathname],
  );

  return (
    <div className="relative h-dvh overflow-hidden text-textPrimary">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-0 h-72 w-72 rounded-full bg-brandPrimary/10 blur-3xl" />
        <div className="absolute right-0 top-16 h-72 w-72 rounded-full bg-brandSecondary/20 blur-3xl" />
      </div>

      {mobileNavOpen ? (
        <button
          type="button"
          aria-label="Fechar menu lateral"
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      <aside className="fixed inset-y-0 left-0 z-50 hidden w-80 flex-col border-r border-border/70 bg-surface/95 backdrop-blur-xl shadow-[18px_0_80px_-45px_rgba(0,0,0,0.55)] lg:flex">
        <div className="border-b border-border/70 px-6 py-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-display text-2xl font-semibold tracking-tight text-textPrimary">
                OptiCore <span className="text-brandPrimary">360</span>
              </div>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.4em] text-textMuted">
                GestÃƒÂ£o inteligente
              </p>
            </div>
            <span className="rounded-full bg-brandPrimary-soft px-3 py-1 text-[10px] font-bold uppercase tracking-[0.3em] text-brandPrimary">
              V2
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <div className="space-y-6">
            {navSections.map((section) => (
              <div key={section.label}>
                <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                  {section.label}
                </p>
                <div className="mt-3 space-y-2">
                  {section.items.map((item) => {
                    const active = isActivePath(location.pathname, item.path);
                    const Icon = item.icon;

                    return (
                      <Link
                        key={item.id}
                        to={item.path}
                        className={`group flex items-center gap-3 rounded-2xl border px-3 py-3 transition-all ${
                          active
                            ? 'border-brandPrimary/20 bg-brandPrimary-soft text-brandPrimary shadow-[0_14px_30px_-22px_rgba(0,59,59,0.65)]'
                            : 'border-transparent text-textSecondary hover:border-border hover:bg-surface-alt/80 hover:text-textPrimary'
                        }`}
                      >
                        <span
                          className={`grid h-10 w-10 place-items-center rounded-xl transition-colors ${
                            active ? 'bg-white text-brandPrimary' : 'bg-surface-alt text-textMuted'
                          }`}
                        >
                          <Icon size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {item.label}
                          </span>
                          <span className="block text-[11px] text-textMuted">
                            {active ? 'Tela aberta' : 'Abrir m\u00f3dulo'}</span>
                        </span>
                        <ChevronRight
                          size={15}
                          className={`transition-transform group-hover:translate-x-0.5 ${
                            active ? 'text-brandPrimary' : 'text-textMuted'
                          }`}
                        />
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-border/70 p-4">
          <SurfaceCard className="px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
                <Sparkles size={17} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-textPrimary">Sofia Consultora</p>
                <p className="text-xs text-textSecondary">NÃ­vel Ouro | OperaÃ§Ã£o ativa</p>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </aside>

      <div className="relative z-10 flex h-dvh min-h-0 flex-col lg:pl-80">
        <header className="z-30 shrink-0 border-b border-border/70 bg-surface/90 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3 md:px-6">
            <button
              type="button"
              aria-label="Abrir menu lateral"
              className="grid h-11 w-11 place-items-center rounded-2xl border border-border/70 bg-surface text-textPrimary shadow-sm transition hover:border-brandPrimary/30 hover:text-brandPrimary lg:hidden"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                MÃƒÂ³dulo atual
              </p>
              <div className="truncate font-display text-lg font-semibold text-textPrimary md:text-xl">
                {currentItem?.label ?? 'Painel principal'}
              </div>
            </div>

            <div className="hidden items-center gap-3 md:flex">
              <div className="flex items-center gap-2 rounded-full border border-border/70 bg-surface-alt px-3 py-2">
                <Search size={15} className="text-textMuted" />
                <span className="text-xs font-medium text-textSecondary">
                  Busca global
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-border/70 bg-surface-alt px-3 py-2">
                <span className="h-2 w-2 rounded-full bg-success shadow-[0_0_0_4px_rgba(36,138,91,0.15)]" />
                <span className="text-xs font-semibold uppercase tracking-[0.25em] text-textPrimary">
                  Conectado
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="relative flex-1 min-h-0 overflow-y-auto px-3 pb-24 pt-4 sm:px-4 md:px-6 md:pb-10 md:pt-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[92vw] max-w-md border-r border-border/70 bg-surface/98 shadow-[18px_0_80px_-40px_rgba(0,0,0,0.6)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-border/70 px-5 py-5">
              <div>
                <div className="font-display text-xl font-semibold text-textPrimary">
                  OptiCore <span className="text-brandPrimary">360</span>
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                  GestÃƒÂ£o inteligente
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar menu"
                className="grid h-10 w-10 place-items-center rounded-2xl border border-border/70 bg-surface-alt text-textPrimary"
                onClick={() => setMobileNavOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[calc(100dvh-6.5rem)] overflow-y-auto overscroll-contain px-4 py-4 pb-8">
              <div className="space-y-5">
                {navSections.map((section) => (
                  <div key={section.label}>
                    <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.35em] text-textMuted">
                      {section.label}
                    </p>
                    <div className="mt-3 space-y-2">
                      {section.items.map((item) => {
                        const active = isActivePath(location.pathname, item.path);
                        const Icon = item.icon;

                        return (
                          <Link
                            key={item.id}
                            to={item.path}
                            onClick={() => setMobileNavOpen(false)}
                            className={`flex items-center gap-3 rounded-2xl border px-3 py-3 transition-all ${
                              active
                                ? 'border-brandPrimary/20 bg-brandPrimary-soft text-brandPrimary'
                                : 'border-transparent text-textSecondary hover:border-border hover:bg-surface-alt/80 hover:text-textPrimary'
                            }`}
                          >
                            <span
                              className={`grid h-10 w-10 place-items-center rounded-xl ${
                                active ? 'bg-white text-brandPrimary' : 'bg-surface-alt text-textMuted'
                              }`}
                            >
                              <Icon size={17} />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold">
                                {item.label}
                              </span>
                              <span className="block text-[11px] text-textMuted">
                                {active ? 'Tela aberta' : 'Toque para abrir'}
                              </span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Fechar menu lateral"
            className="flex-1 bg-slate-950/45 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
