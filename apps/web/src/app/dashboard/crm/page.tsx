'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, type Lead, type Customer, type LeadImportResult, type LeadImportRow } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { useSetCrumb } from '@/lib/crumb-context';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const STAGES: { value: string; label: string }[] = [
  { value: 'NOVO_CONTATO', label: 'Novo contato' },
  { value: 'QUALIFICADO', label: 'Qualificado' },
  { value: 'ORCAMENTO_ENVIADO', label: 'Orçamento enviado' },
  { value: 'NEGOCIACAO', label: 'Negociação' },
  { value: 'GANHO', label: 'Ganho' },
  { value: 'PERDIDO', label: 'Perdido' },
];

const SOURCES: { value: string; label: string }[] = [
  { value: 'INDICACAO', label: 'Indicação' },
  { value: 'REDES_SOCIAIS', label: 'Redes sociais' },
  { value: 'SITE', label: 'Site' },
  { value: 'PASSANTE', label: 'Passante' },
  { value: 'OUTRO', label: 'Outro' },
];

const CSV_HEADERS = ['nome', 'telefone', 'email', 'origem', 'valor_estimado', 'observacoes'] as const;
const MAX_CSV_SIZE = 1024 * 1024;
type CsvIssue = { row?: number; message: string };
type ImportRow = { rowNumber: number; row: LeadImportRow };
type ImportPreview = { total: number; valid: number; invalid: number; duplicates: number; issues: CsvIssue[] };

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false, closed = false;
  const pushField = () => { row.push(field); field = ''; closed = false; };
  const pushRow = () => { pushField(); if (row.some((cell) => cell.trim())) rows.push(row); row = []; };
  const input = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') { quoted = false; closed = true; }
      else field += char;
    } else if (char === '"') {
      if (field || closed) throw new Error('Aspas em posicao invalida.');
      quoted = true;
    } else if (char === ',') pushField();
    else if (char === '\r' || char === '\n') { if (char === '\r' && input[index + 1] === '\n') index += 1; pushRow(); }
    else if (closed && !/\s/.test(char)) throw new Error('Conteudo inesperado depois das aspas.');
    else field += char;
  }
  if (quoted) throw new Error('O CSV termina com aspas nao fechadas.');
  if (field || row.length) pushRow();
  return rows;
}

function sourceValue(value: string): string | undefined {
  if (!value.trim()) return undefined;
  const key = value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[\s-]+/g, '_');
  return ({ INDICACAO: 'INDICACAO', REDES_SOCIAIS: 'REDES_SOCIAIS', REDE_SOCIAL: 'REDES_SOCIAIS', SITE: 'SITE', PASSANTE: 'PASSANTE', OUTRO: 'OUTRO' } as Record<string, string>)[key];
}

function parseImport(text: string): { rows: ImportRow[]; total: number; issues: CsvIssue[] } {
  const table = parseCsv(text);
  if (!table.length) throw new Error('O CSV esta vazio.');
  const headers = table[0].map((value) => value.trim().toLowerCase());
  if (new Set(headers).size !== headers.length || CSV_HEADERS.some((header) => !headers.includes(header)) || headers.some((header) => !CSV_HEADERS.includes(header as never))) throw new Error('Cabecalhos invalidos. Baixe e use o modelo CSV.');
  const column = Object.fromEntries(headers.map((header, index) => [header, index])) as Record<string, number>;
  const rows: ImportRow[] = [], issues: CsvIssue[] = [];
  table.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2;
    if (cells.length !== headers.length) { issues.push({ row: rowNumber, message: 'Quantidade de colunas invalida.' }); return; }
    const get = (name: string) => (cells[column[name]] ?? '').trim();
    const values = Object.fromEntries(CSV_HEADERS.map((header) => [header, get(header)])) as Record<string, string>;
    const unsafe = CSV_HEADERS.find((header) => header !== 'valor_estimado' && /^[=+\-@]/.test(values[header]));
    if (unsafe) { issues.push({ row: rowNumber, message: `Caractere inseguro na coluna ${unsafe}.` }); return; }
    let estimatedValue: number | undefined;
    if (values.valor_estimado) {
      if (!/^\+?\d+(?:[.,]\d{1,2})?$/.test(values.valor_estimado)) { issues.push({ row: rowNumber, message: 'Valor estimado invalido.' }); return; }
      estimatedValue = Number(values.valor_estimado.replace(',', '.'));
    }
    const source = sourceValue(values.origem);
    if (values.origem && !source) { issues.push({ row: rowNumber, message: 'Origem invalida.' }); return; }
    const payload: Record<string, string | number> = { name: values.nome };
    if (values.telefone) payload.phone = values.telefone;
    if (values.email) payload.email = values.email;
    if (source) payload.source = source;
    if (estimatedValue !== undefined) payload.estimatedValue = estimatedValue;
    if (values.observacoes) payload.notes = values.observacoes;
    rows.push({ rowNumber, row: payload as unknown as LeadImportRow });
  });
  return { rows, total: table.length - 1, issues };
}

function importIssue(code: string): string {
  return ({ linha_invalida: 'Dados invalidos.', contato_invalido: 'Informe telefone ou e-mail.', duplicado_arquivo: 'Duplicado no arquivo.', duplicado_banco: 'Ja existe no funil.' } as Record<string, string>)[code] ?? code.replaceAll('_', ' ');
}
function nextStage(stage: string): string | null {
  const order = ['NOVO_CONTATO', 'QUALIFICADO', 'ORCAMENTO_ENVIADO', 'NEGOCIACAO', 'GANHO'];
  const index = order.indexOf(stage);
  if (index === -1 || index === order.length - 1) return null;
  return order[index + 1];
}

export default function CrmPage() {
  useSetCrumb('Funil');
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNewLead, setShowNewLead] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [addingCustomer, setAddingCustomer] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<LeadImportResult | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [unitId, setUnitId] = useState(units[0]?.id ?? '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('OUTRO');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    try {
      const { leads } = await api.listLeads();
      setLeads(leads);
    } catch {
      setError('Não foi possível carregar o funil comercial.');
    }
  }
          function downloadCsvTemplate() {
    const csv = `\uFEFF${CSV_HEADERS.join(',')}\r\nMaria Silva,85999999999,maria@example.com,indicacao,350.00,"Contato pela manha"\r\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'modelo-leads.csv'; anchor.click(); URL.revokeObjectURL(url);
  }

  async function handleCsvFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    setImportError(null); setImportResult(null); setImportPreview(null); setImportRows([]); setImportFileName(file.name);
    if (!file.name.toLowerCase().endsWith('.csv')) { setImportError('Selecione um arquivo .csv.'); return; }
    if (file.size > MAX_CSV_SIZE) { setImportError('O arquivo deve ter no maximo 1 MB.'); return; }
    setImportBusy(true);
    try {
      const parsed = parseImport(await file.text());
      if (parsed.total > 1000) throw new Error('O CSV pode ter no maximo 1.000 linhas.');
      setImportRows(parsed.rows);
      if (!parsed.rows.length) { setImportPreview({ total: parsed.total, valid: 0, invalid: parsed.issues.length, duplicates: 0, issues: parsed.issues }); return; }
      const preview = await api.previewLeadImport({ unitId, rows: parsed.rows.map((item) => item.row) });
      const serverIssues = preview.rows.filter((row) => !row.valid).flatMap((row) => (row.errors ?? []).map((code) => ({ row: parsed.rows[(row.rowNumber ?? 1) - 1]?.rowNumber, message: importIssue(code) })));
      setImportPreview({ total: parsed.total, valid: preview.valid, invalid: preview.invalid + parsed.issues.length, duplicates: preview.duplicates ?? 0, issues: [...parsed.issues, ...serverIssues] });
    } catch (err) { setImportError(err instanceof Error ? err.message : 'Nao foi possivel analisar o CSV.'); }
    finally { setImportBusy(false); }
  }

  async function handleConfirmImport() {
    if (!importPreview?.valid) return; setImportBusy(true); setImportError(null);
    try { const result = await api.importLeads({ unitId, rows: importRows.map((item) => item.row) }); setImportResult(result); await reload(); }
    catch { setImportError('Nao foi possivel concluir a importacao.'); }
    finally { setImportBusy(false); }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.createLead({
        unitId,
        name,
        phone: phone || undefined,
        email: email || undefined,
        source,
        estimatedValue: estimatedValue ? Number(estimatedValue) : undefined,
      });
      setShowNewLead(false);
      setName('');
      setPhone('');
      setEmail('');
      setEstimatedValue('');
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para cadastrar leads nesta unidade.');
      } else {
        setError('Não foi possível cadastrar o lead.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAdvance(lead: Lead) {
    const next = nextStage(lead.stage);
    if (!next) return;
    try {
      await api.updateLead(lead.id, { stage: next });
      reload();
    } catch {
      setError('Não foi possível mover o lead.');
    }
  }

  async function handleLose(lead: Lead) {
    try {
      await api.updateLead(lead.id, { stage: 'PERDIDO' });
      reload();
    } catch {
      setError('Não foi possível atualizar o lead.');
    }
  }

  async function handleConvert(lead: Lead) {
    setError(null);
    try {
      await api.convertLead(lead.id);
      reload();
    } catch {
      setError('Não foi possível converter o lead em cliente.');
    }
  }

  async function handleSearchCustomer(value: string) {
    setCustomerSearch(value);
    if (!value.trim()) {
      setCustomerResults([]);
      return;
    }
    try {
      const { customers } = await api.listCustomers(value);
      setCustomerResults(customers);
    } catch {
      setCustomerResults([]);
    }
  }

  async function handleAddCustomerToFunnel(customer: Customer) {
    setError(null);
    setAddingCustomer(true);
    try {
      await api.createLeadFromCustomer({ customerId: customer.id });
      setShowAddCustomer(false);
      setCustomerSearch('');
      setCustomerResults([]);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'lead_ja_existe') {
        setError(`${customer.name} já está no funil comercial.`);
      } else {
        setError('Não foi possível adicionar este cliente ao funil.');
      }
    } finally {
      setAddingCustomer(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Funil comercial</h1>
          <p>Leads e oportunidades por estágio</p>
        </div>
        <div className="actions">
          <button className="btn btn-secondary" onClick={() => { setShowImport((value) => !value); setShowAddCustomer(false); setShowNewLead(false); }}>
            {showImport ? 'Fechar importacao' : 'Importar planilha'}
          </button>          <button
            className="btn btn-secondary"
            onClick={() => {
              setShowAddCustomer((v) => !v);
              setShowNewLead(false);
            }}
          >
            {showAddCustomer ? 'Cancelar' : '+ Adicionar cliente ao funil'}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setShowNewLead((v) => !v);
              setShowAddCustomer(false);
            }}
          >
            {showNewLead ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo lead
              </>
            )}
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      {showImport && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title"><div><h3>Importar leads por CSV</h3><small className="muted">Ate 1.000 linhas e 1 MB.</small></div><button type="button" className="btn-link" onClick={downloadCsvTemplate}>Baixar modelo CSV</button></div>
          <div className="form-grid" style={{ marginTop: 12 }}>
            <div className="field"><label htmlFor="import-unit">Unidade</label><select id="import-unit" value={unitId} onChange={(e) => { setUnitId(e.target.value); setImportPreview(null); setImportRows([]); }}>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></div>
            <div className="field"><label htmlFor="lead-csv">Arquivo CSV</label><input id="lead-csv" type="file" accept=".csv,text/csv" onChange={handleCsvFile} disabled={importBusy} />{importFileName && <small className="muted">{importFileName}</small>}</div>
          </div>
          {importBusy && <p className="muted">Processando...</p>}
          {importError && <div className="auth-error" style={{ marginTop: 12 }}>{importError}</div>}
          {importPreview && <div style={{ marginTop: 14 }}><div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13 }}><b>Total: {importPreview.total}</b><span>Validos: {importPreview.valid}</span><span>Invalidos: {importPreview.invalid}</span><span>Duplicados: {importPreview.duplicates}</span></div>{importPreview.issues.slice(0, 20).map((issue, index) => <div className="muted" style={{ fontSize: 12 }} key={`${issue.row}-${index}`}>{issue.row ? `Linha ${issue.row}: ` : ''}{issue.message}</div>)}<button type="button" className="btn btn-primary" style={{ marginTop: 12 }} disabled={importBusy || !importPreview.valid} onClick={handleConfirmImport}>Confirmar {importPreview.valid} lead(s)</button></div>}
          {importResult && <p style={{ marginTop: 12 }}><b>Importacao concluida.</b> {importResult.created} criado(s), {importResult.skipped} ignorado(s), {importResult.invalid} invalido(s).</p>}
        </div>
      )}
      {showAddCustomer && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">
            <h3>Trazer cliente já cadastrado para o funil</h3>
          </div>
          <div className="field">
            <label htmlFor="funnel-customer-search">Buscar cliente pelo nome</label>
            <input
              id="funnel-customer-search"
              value={customerSearch}
              onChange={(e) => handleSearchCustomer(e.target.value)}
              placeholder="Digite o nome do cliente..."
            />
          </div>
          {customerResults.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {customerResults.map((c) => (
                <div key={c.id} className="list-row">
                  <span style={{ fontSize: 13 }}>{c.name}</span>
                  <span />
                  <button
                    type="button"
                    className="btn-link"
                    disabled={addingCustomer}
                    onClick={() => handleAddCustomerToFunnel(c)}
                  >
                    adicionar ao funil
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showNewLead && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreate}>
          <div className="form-grid">
            {units.length > 1 && (
              <div className="field">
                <label htmlFor="unit">Unidade</label>
                <select id="unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label htmlFor="name">Nome</label>
              <input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="phone">Telefone</label>
              <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="email">E-mail</label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="source">Origem</label>
              <select id="source" value={source} onChange={(e) => setSource(e.target.value)}>
                {SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="value">Valor estimado</label>
              <input
                id="value"
                type="number"
                step="0.01"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
              />
            </div>
          </div>
          <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar lead'}
            </button>
          </div>
        </form>
      )}

      <div
        className="kanban-grid"
        style={{ '--kanban-cols': 'repeat(6, minmax(220px, 1fr))' } as React.CSSProperties}
      >
        {STAGES.map((stage) => {
          const stageLeads = leads.filter((l) => l.stage === stage.value);
  return (
            <div key={stage.value} className="card" style={{ minWidth: 220 }}>
              <div className="card-title">
                <h3 style={{ fontSize: 13 }}>
                  {stage.label} <span className="muted">({stageLeads.length})</span>
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stageLeads.length === 0 && (
                  <small className="muted">Nenhum lead neste estágio.</small>
                )}
                {stageLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="card"
                    style={{ padding: 10, boxShadow: 'none', border: '1px solid var(--border, #e2e8e4)' }}
                  >
                    <b style={{ fontSize: 13 }}>{lead.name}</b>
                    {lead.estimatedValue && (
                      <div style={{ fontSize: 12 }} className="muted">
                        {Number(lead.estimatedValue).toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })}
                      </div>
                    )}
                    <div style={{ fontSize: 11, marginTop: 4 }} className="muted">
                      {SOURCES.find((s) => s.value === lead.source)?.label ?? lead.source}
                    </div>
                    {lead.customer && (
                      <div style={{ fontSize: 11, marginTop: 4 }}>
                        <Link className="btn-link" href={`/dashboard/clientes/${lead.customer.id}`}>
                          cliente: {lead.customer.name}
                        </Link>
                      </div>
                    )}
                    {stage.value !== 'PERDIDO' && !(stage.value === 'GANHO' && lead.customer) && (
                      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <button
                          className="btn btn-primary"
                          style={{ width: '100%', padding: '7px 10px', fontSize: 11 }}
                          onClick={() => handleConvert(lead)}
                        >
                          Converter em cliente
                        </button>
                        {stage.value !== 'GANHO' && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              className="btn btn-secondary"
                              style={{ flex: 1, padding: '7px 10px', fontSize: 11 }}
                              onClick={() => handleAdvance(lead)}
                            >
                              Avançar
                            </button>
                            <button
                              className="btn-link"
                              style={{ fontSize: 11 }}
                              onClick={() => handleLose(lead)}
                            >
                              perdido
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
