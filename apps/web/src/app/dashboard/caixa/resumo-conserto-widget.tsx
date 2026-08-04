'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function ResumoCaixaConsertoWidget({ unitId, unitName }: { unitId: string; unitName: string }) {
  const [total, setTotal] = useState<number | null>(null);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    api
      .getCurrentCashSession(unitId)
      .then((r) => {
        setAberto(Boolean(r.session));
        setTotal(r.resumoPorTipo?.CONSERTO.total ?? 0);
      })
      .catch(() => {
        setAberto(false);
        setTotal(null);
      });
  }, [unitId]);

  if (total === null) return null;

  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <div>
        <small className="muted">Caixa de conserto hoje · {unitName}</small>
        <h3 style={{ margin: '4px 0 0', fontSize: 18 }}>{currency(total)}</h3>
      </div>
      <span className={`status ${aberto ? 'ok' : 'attention'}`}>{aberto ? 'Caixa aberto' : 'Caixa fechado'}</span>
    </div>
  );
}
