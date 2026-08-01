'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { NAV_SECTIONS } from './nav-config';

interface Crumb {
  section: string;
  label: string;
}

function defaultCrumb(pathname: string): Crumb {
  let best: Crumb | null = null;
  let bestLength = -1;

  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && item.href.length > bestLength) {
        best = { section: section.section, label: item.label };
        bestLength = item.href.length;
      }
    }
  }

  return best ?? { section: 'Gestão', label: 'Dashboard' };
}

const CrumbContext = createContext<{ crumb: Crumb; setCrumb: (label: string) => void } | null>(null);

export function CrumbProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [crumb, setCrumbState] = useState<Crumb>(() => defaultCrumb(pathname));

  useEffect(() => {
    setCrumbState(defaultCrumb(pathname));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  function setCrumb(label: string) {
    setCrumbState((prev) => ({ ...prev, label }));
  }

  return <CrumbContext.Provider value={{ crumb, setCrumb }}>{children}</CrumbContext.Provider>;
}

export function useCrumb() {
  const ctx = useContext(CrumbContext);
  if (!ctx) throw new Error('useCrumb deve ser usado dentro de CrumbProvider');
  return ctx;
}

export function useSetCrumb(label: string | undefined) {
  const ctx = useContext(CrumbContext);
  useEffect(() => {
    if (ctx && label) ctx.setCrumb(label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label]);
}
