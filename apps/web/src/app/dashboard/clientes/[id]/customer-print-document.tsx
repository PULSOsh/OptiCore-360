'use client';

import type { CustomerDetail, Measurement, Prescription, ServiceOrder } from '@/lib/api';
import { BrandLogo } from '@/lib/brand/BrandLogo';

type PrintMode = 'prescription' | 'measurement' | 'manufacturing';

type Props = {
  mode: PrintMode;
  customer: CustomerDetail;
  tenantName: string;
  unitName?: string;
  prescription?: Prescription;
  measurement?: Measurement;
  measurementWarning?: string;
  sheet?: ServiceOrder;
};

function valueOrDash(value: string | number | null | undefined): string {
  return value === null || value === undefined || value === '' ? '—' : String(value);
}

function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString('pt-BR') : '—';
}

function formatMeasurement(value: string | null | undefined, unit = 'mm'): string {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  const formatted = Number.isFinite(number)
    ? number.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : value;
  return `${formatted} ${unit}`;
}

function formatPower(value: string | null): string {
  if (!value) return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return value;
  const prefix = number > 0 ? '+' : '';
  return `${prefix}${number.toFixed(2).replace('.', ',')}`;
}

function CustomerIdentity({ customer }: { customer: CustomerDetail }) {
  return (
    <div className="print-customer-card">
      <div>
        <span className="print-label">Cliente</span>
        <h1>{customer.name}</h1>
        <p>
          {customer.cpf ? `CPF ${customer.cpf}` : 'CPF não informado'}
          {customer.phone ? `  ·  ${customer.phone}` : ''}
          {customer.email ? `  ·  ${customer.email}` : ''}
        </p>
      </div>
      <div className="print-customer-mark" aria-hidden="true">
        {customer.name.trim().slice(0, 2).toUpperCase()}
      </div>
    </div>
  );
}

function PrintHeader({ mode, tenantName, unitName }: Pick<Props, 'mode' | 'tenantName' | 'unitName'>) {
  const title = mode === 'prescription' ? 'Receita óptica' : mode === 'measurement' ? 'Medidas para montagem' : 'Grau e medidas';

  return (
    <header className="print-document-header">
      <div>
        <BrandLogo className="print-brand-logo" />
        <span className="print-eyebrow">Documento óptico · {title}</span>
      </div>
      <div className="print-business">
        <strong>{tenantName}</strong>
        <span>{unitName || 'Unidade principal'}</span>
      </div>
    </header>
  );
}

function PrintSectionTitle({ eyebrow, title, detail }: { eyebrow: string; title: string; detail?: string }) {
  return (
    <div className="print-section-title">
      <div>
        <span className="print-label">{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {detail && <span className="print-section-detail">{detail}</span>}
    </div>
  );
}

function PrescriptionDocument({
  prescription,
  showSectionTitle = true,
  showDisclaimer = true,
  notesLabel = 'Observações clínicas',
}: {
  prescription: Prescription;
  showSectionTitle?: boolean;
  showDisclaimer?: boolean;
  notesLabel?: string;
}) {
  const expired = prescription.expiresAt ? new Date(prescription.expiresAt) < new Date() : false;
  const eyeRows = [
    {
      label: 'OD · Direito',
      spherical: prescription.odSpherical,
      cylinder: prescription.odCylinder,
      axis: prescription.odAxis,
      addition: prescription.odAddition,
      prism: prescription.odPrism,
      base: prescription.odPrismBase,
    },
    {
      label: 'OE · Esquerdo',
      spherical: prescription.oeSpherical,
      cylinder: prescription.oeCylinder,
      axis: prescription.oeAxis,
      addition: prescription.oeAddition,
      prism: prescription.oePrism,
      base: prescription.oePrismBase,
    },
  ];

  return (
    <>
      {showSectionTitle && (
        <PrintSectionTitle
          eyebrow="Dados da receita"
          title="Grau para confecção"
          detail={expired ? 'Receita vencida' : 'Receita vigente'}
        />
      )}
      <div className="print-meta-grid">
        <div className="print-field">
          <span>Data da receita</span>
          <strong>{formatDate(prescription.issuedAt)}</strong>
        </div>
        <div className="print-field">
          <span>Validade</span>
          <strong>{formatDate(prescription.expiresAt)}</strong>
        </div>
        <div className="print-field">
          <span>Profissional</span>
          <strong>{valueOrDash(prescription.professionalName)}</strong>
        </div>
      </div>
      <div className="print-table-wrap">
        <table className="print-table">
          <thead>
            <tr>
              <th>Olho</th>
              <th>Esférico</th>
              <th>Cilíndrico</th>
              <th>Eixo</th>
              <th>Adição</th>
              <th>Prisma</th>
              <th>Base</th>
            </tr>
          </thead>
          <tbody>
            {eyeRows.map((eye) => (
              <tr key={eye.label}>
                <th>{eye.label}</th>
                <td>{formatPower(eye.spherical)}</td>
                <td>{formatPower(eye.cylinder)}</td>
                <td>{eye.axis === null ? '—' : `${eye.axis}°`}</td>
                <td>{formatPower(eye.addition)}</td>
                <td>{formatPower(eye.prism)}</td>
                <td>{valueOrDash(eye.base)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {prescription.notes && (
        <div className="print-note">
          <span className="print-label">{notesLabel}</span>
          <p>{prescription.notes}</p>
        </div>
      )}
      {showDisclaimer && <p className="print-disclaimer">Confirme os dados da receita antes de iniciar a montagem das lentes.</p>}
    </>
  );
}

function MeasurementDocument({
  measurement,
  showFrame = true,
  showSectionTitle = true,
  showDisclaimer = true,
  notesLabel = 'Observações de montagem',
}: {
  measurement: Measurement;
  showFrame?: boolean;
  showSectionTitle?: boolean;
  showDisclaimer?: boolean;
  notesLabel?: string;
}) {
  const frame = measurement.frame;
  const fields = [
    ['DNP monocular · OD', formatMeasurement(measurement.dnpOd)],
    ['DNP monocular · OE', formatMeasurement(measurement.dnpOe)],
    ['DNP binocular', formatMeasurement(measurement.dnpBinocular)],
    ['Altura · OD', formatMeasurement(measurement.alturaOd)],
    ['Altura · OE', formatMeasurement(measurement.alturaOe)],
    ['Aro', formatMeasurement(measurement.aro)],
    ['Ponte', formatMeasurement(measurement.ponte)],
    ['Diagonal maior', formatMeasurement(measurement.diagonalMaior)],
    ['Distância do vértice', formatMeasurement(measurement.distanciaVertice)],
    ['Ângulo pantoscópico', formatMeasurement(measurement.anguloPantoscopico, '°')],
  ];

  return (
    <>
      {showSectionTitle && (
        <PrintSectionTitle
          eyebrow="Dados de centragem"
          title="Medidas para montagem"
          detail={`Registrada em ${formatDate(measurement.createdAt)}`}
        />
      )}
      {showFrame && <div className="print-frame-card">
        <div>
          <span className="print-label">Armação selecionada</span>
          <strong>{frame ? `${frame.brand} · ${frame.code}` : 'Sem armação vinculada'}</strong>
        </div>
        {frame?.model && <span>{frame.model}</span>}
        {frame?.material && <span>{frame.material}</span>}
      </div>}
      <div className="print-measurement-grid">
        {fields.map(([label, value]) => (
          <div className="print-field print-field-measurement" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {measurement.notes && (
        <div className="print-note">
          <span className="print-label">{notesLabel}</span>
          <p>{measurement.notes}</p>
        </div>
      )}
      {showDisclaimer && <p className="print-disclaimer">Use estas medidas junto da receita e valide a compatibilidade antes da montagem.</p>}
    </>
  );
}

function ManufacturingDocument({
  prescription,
  measurement,
  measurementWarning,
  sheet,
}: {
  prescription?: Prescription;
  measurement?: Measurement;
  measurementWarning?: string;
  sheet: ServiceOrder;
}) {
  return (
    <>
      <PrintSectionTitle
        eyebrow="Ficha de confecção"
        title="Grau e medidas"
        detail="Dados para montagem"
      />
      {prescription ? (
        <PrescriptionDocument
          prescription={prescription}
          showSectionTitle={false}
          showDisclaimer={false}
          notesLabel="Observações da lente/receita"
        />
      ) : (
        <div className="print-empty">Nenhuma receita selecionada.</div>
      )}
      {measurement ? (
        <MeasurementDocument
          measurement={measurement}
          showFrame={false}
          showSectionTitle={false}
          showDisclaimer={false}
          notesLabel="Observações das medidas"
        />
      ) : (
        <div className="print-empty">{measurementWarning ?? 'Nenhuma medida vinculada à ficha.'}</div>
      )}
      {sheet.notes && (
        <div className="print-note">
          <span className="print-label">Observações de montagem</span>
          <p>{sheet.notes}</p>
        </div>
      )}
      {sheet.sale?.notes && (
        <div className="print-note">
          <span className="print-label">Observações da venda</span>
          <p>{sheet.sale.notes}</p>
        </div>
      )}
    </>
  );
}


export function CustomerPrintDocument({ mode, customer, tenantName, unitName, prescription, measurement, measurementWarning, sheet }: Props) {
  return (
    <section
      className={`customer-print-document customer-print-${mode}`}
      aria-label={mode === 'prescription' ? 'Receita para impressão' : mode === 'measurement' ? 'Medidas para impressão' : 'Grau e medidas para impressão'}
    >
      <div className="print-page">
        <PrintHeader mode={mode} tenantName={tenantName} unitName={unitName} />
        <CustomerIdentity customer={customer} />
        {mode === 'prescription' && prescription ? (
      <PrescriptionDocument prescription={prescription} />
        ) : mode === 'measurement' && measurement ? (
          <MeasurementDocument measurement={measurement} />
        ) : mode === 'manufacturing' && sheet ? (
          <ManufacturingDocument prescription={prescription} measurement={measurement} measurementWarning={measurementWarning} sheet={sheet} />
        ) : null}
        <footer className="print-document-footer">
          <span>OptiCore 360 · gestão óptica com visão completa</span>
          <span>Gerado em {new Date().toLocaleString('pt-BR')}</span>
        </footer>
      </div>
    </section>
  );
}
