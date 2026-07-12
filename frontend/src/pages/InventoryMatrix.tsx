import { useMemo, useState } from 'react';

import { MetricCard, PageHeader, SurfaceCard } from '../components/PageChrome';

const sphericalRanges = [4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 0, -0.5, -1, -1.5, -2, -2.5, -3, -3.5, -4, -4.5, -5, -5.5, -6];
const cylindricalRanges = [0, -0.25, -0.5, -0.75, -1, -1.25, -1.5, -1.75, -2];

export function InventoryMatrix() {
  const [grid, setGrid] = useState<Record<string, number>>({});

  const handleCellChange = (sph: number, cyl: number, value: string) => {
    const parsed = parseInt(value, 10) || 0;
    setGrid((previous) => ({
      ...previous,
      [`${sph.toFixed(2)}_${cyl.toFixed(2)}`]: parsed,
    }));
  };

  const parseXML = () => {
    alert('A função de importação de XML será integrada ao servidor.');
  };

  const filledCells = useMemo(() => Object.values(grid).filter((value) => value > 0).length, [grid]);
  const totalUnits = useMemo(() => Object.values(grid).reduce((sum, value) => sum + value, 0), [grid]);
  const matrixCells = sphericalRanges.length * cylindricalRanges.length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Estoque"
        title="Matriz de lentes e combinações"
        description="Visualize a grade de esfera e cilindro com uma interface que continua útil em telas pequenas e no escritório."
        actions={
          <>
            <button
              onClick={parseXML}
              className="rounded-full bg-brandPrimary px-4 py-2 text-sm font-semibold text-white shadow-[0_16px_35px_-22px_rgba(0,59,59,0.8)] transition hover:bg-brandPrimary-hover"
            >
              Importar XML
            </button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Combinações" value={String(matrixCells)} detail="Total de células na grade atual." tone="primary" />
        <MetricCard label="Celas preenchidas" value={String(filledCells)} detail="Posições com saldo acima de zero." tone="success" />
        <MetricCard label="Unidades totais" value={String(totalUnits)} detail="Soma de todas as entradas na matriz." tone="warning" />
      </div>

      <SurfaceCard className="p-4 md:p-6">
        <div className="flex flex-col gap-4 border-b border-border/70 pb-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-textMuted">
              Grade operacional
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-textPrimary">
              Edite os saldos sem perder a leitura da tabela.
            </h2>
          </div>
          <div className="rounded-full bg-surface-alt px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-textSecondary">
            Deslize horizontalmente no celular
          </div>
        </div>

        <div className="mt-5 overflow-auto rounded-[1.75rem] border border-border/70 bg-surface">
          <table className="min-w-max w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 top-0 z-20 border-b border-r border-border/70 bg-surface-alt px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted">
                  ESF / CIL
                </th>
                {cylindricalRanges.map((cyl) => (
                  <th
                    key={cyl}
                    className="sticky top-0 z-10 border-b border-border/70 bg-surface-alt px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-brandPrimary"
                  >
                    {cyl.toFixed(2)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sphericalRanges.map((sph) => (
                <tr key={sph} className="odd:bg-background/30">
                  <th className="sticky left-0 z-10 border-r border-border/70 bg-surface-alt px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.3em] text-textPrimary">
                    {sph > 0 ? `+${sph.toFixed(2)}` : sph.toFixed(2)}
                  </th>
                  {cylindricalRanges.map((cyl) => {
                    const key = `${sph.toFixed(2)}_${cyl.toFixed(2)}`;
                    const value = grid[key] || 0;
                    const isEmpty = value === 0;

                    return (
                      <td
                        key={key}
                        className={`border-b border-r border-border/70 p-1.5 text-center transition ${
                          isEmpty ? 'bg-surface' : 'bg-brandPrimary-soft/70'
                        }`}
                      >
                        <input
                          type="number"
                          min="0"
                          value={value || ''}
                          onChange={(event) => handleCellChange(sph, cyl, event.target.value)}
                          className={`w-16 rounded-xl border border-transparent bg-transparent px-2 py-2 text-center text-xs font-semibold outline-none transition focus:border-brandPrimary focus:bg-surface ${
                            isEmpty ? 'text-textSecondary' : 'text-textPrimary'
                          }`}
                          placeholder="0"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>
    </div>
  );
}
