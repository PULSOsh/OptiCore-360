import { useEffect, useState } from 'react';
import { ChevronRight, Edit2, FileText, Mail, Phone, Plus, Search, ShieldAlert, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { FloatingNotice } from '../components/FloatingNotice';
import { EmptyState, MetricCard, PageHeader, SurfaceCard, ListSkeleton, TableSkeleton } from '../components/PageChrome';
import { apiPath } from '../services/apiBase';
import { apiFetch } from '../services/apiClient';
import type { Customer } from '../types';
import { translateSystemValue } from '../utils/translateSystemValue';

type CustomerDraft = Omit<Partial<Customer>, 'tags' | 'age'> & {
  tags?: string | string[];
  age?: string | number;
};

const CUSTOMERS_PER_PAGE = 8;

function parseTags(tags?: string | string[]) {
  if (Array.isArray(tags)) {
    return tags;
  }

  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  return [];
}

function formatPhoneLink(phone?: string) {
  const digits = phone?.replace(/\D/g, '') || '';
  const normalized = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

export function CRM() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [filterTag, setFilterTag] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'intel' | 'rx' | 'orders'>('intel');
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [editData, setEditData] = useState<CustomerDraft>({});
  const [message, setMessage] = useState('');

  const loadCustomers = () => {
    setLoading(true);
    const query = new URLSearchParams({ page: String(page), limit: String(CUSTOMERS_PER_PAGE) });
    if (filterTag.trim()) query.append('search', filterTag.trim());

    apiFetch(apiPath(`/api/customers?${query.toString()}`))
      .then((response) => response.json())
      .then((response) => {
        const list = response.data || [];
        setCustomers(list);
        setTotalPages(response.meta?.totalPages || 1);
        if (selectedCustomer) {
          const updated = list.find((customer: Customer) => customer.id === selectedCustomer.id);
          if (updated) {
            setSelectedCustomer(updated);
          }
        }
        setLoading(false);
      })
      .catch((error) => {
        console.error('Erro ao buscar clientes:', error);
        setLoading(false);
      });
  };

  useEffect(() => {
    const timer = setTimeout(loadCustomers, 300);
    return () => clearTimeout(timer);
  }, [page, filterTag]);

  const displayedCustomers = customers;
  const hasMore = page < totalPages;
  const hasPrevious = page > 1;
  const taggedCustomers = customers.filter((customer) => (customer.tags?.length || 0) > 0).length;
  const avgAge = customers.reduce((sum, customer) => sum + (customer.age || 0), 0) / Math.max(1, customers.filter((customer) => customer.age).length);

  const handleSaveCustomer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editData.id) return;
    const personal = {
      name: editData.name || '', phone: editData.phone || '', email: editData.email || undefined,
      age: editData.age ? Number(editData.age) : undefined, cpf: editData.cpf || undefined,
      birthDate: editData.birthDate || undefined, gender: editData.gender || undefined,
      tags: parseTags(editData.tags), preferences: editData.preferences || undefined,
    };
    const address = editData.address;
    const payload = address?.cep && address.number ? { personal, address } : personal;
    try {
      const response = await apiFetch(apiPath(`/api/customers/${editData.id}`), {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível salvar o cliente.');
      setIsPanelOpen(false); setEditData({}); loadCustomers();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível salvar o cliente.'); }
  };

  async function deleteCustomer() {
    if (!editData.id || !window.confirm('Excluir este cliente da base? O histórico será preservado para auditoria.')) return;
    try {
      const response = await apiFetch(apiPath(`/api/customers/${editData.id}`), { method: 'DELETE' });
      if (!response.ok) throw new Error('Não foi possível excluir o cliente.');
      setIsPanelOpen(false); setEditData({}); loadCustomers();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível excluir o cliente.'); }
  }

  function updateAddress(field: keyof NonNullable<Customer['address']>, value: string) {
    setEditData((current) => ({ ...current, address: { cep: current.address?.cep || '', number: current.address?.number || '', ...current.address, [field]: value } }));
  }

  const openNewCustomer = () => navigate('/crm/new');

  const openEditCustomer = (customer: Customer) => navigate('/crm/' + customer.id + '/edit');

  const openCustomer = (customer: Customer) => navigate('/crm/' + customer.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CRM"
        title="Base de clientes e visao 360"
        description="Traga historico, preferencias, receitas e ordens de servico para um unico lugar com foco em atendimento rapido."
        actions={
          <>
            <div className="flex min-w-[280px] items-center gap-3 rounded-full border border-border/70 bg-surface px-4 py-2 shadow-sm">
              <Search size={16} className="text-textMuted" />
              <input
                type="text"
                placeholder="Filtrar por nome, tag ou telefone"
                value={filterTag}
                onChange={(event) => {
                  setFilterTag(event.target.value);
                  setPage(1);
                }}
                className="w-full bg-transparent text-sm text-textPrimary placeholder:text-textMuted focus:outline-none"
              />
            </div>
            <button
              onClick={openNewCustomer}
              className="rounded-full bg-brandPrimary px-4 py-2 text-sm font-semibold text-white shadow-[0_16px_35px_-22px_rgba(0,59,59,0.8)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-20px_rgba(0,59,59,0.9)] hover:bg-brandPrimary-hover active:scale-95"
            >
              <span className="inline-flex items-center gap-2">
                <Plus size={16} />
                Novo cliente
              </span>
            </button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          label="Clientes ativos"
          value={String(customers.length)}
          detail="Total cadastrado na base atual."
          tone="primary"
        />
        <MetricCard
          label="Clientes com tags"
          value={String(taggedCustomers)}
          detail="Segmentacao pronta para campanhas."
          tone="success"
        />
        <MetricCard
          label="Idade media"
          value={Number.isFinite(avgAge) ? avgAge.toFixed(0) : '0'}
          detail="Usado para detectar oportunidades de upgrade."
          tone="warning"
        />
      </div>

      <FloatingNotice message={message} onClose={() => setMessage('')} />
      <SurfaceCard className="overflow-hidden">
        <div className="border-b border-border/70 px-5 py-4 md:px-6">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-textPrimary">Clientes recentes</h2>
              <p className="mt-1 text-sm text-textSecondary">
                Layout adaptado para escritorio e celular sem perder densidade de informacao.
              </p>
            </div>
            <div className="text-sm text-textSecondary">
              Página {page} de {totalPages}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-6">
            <div className="hidden lg:block">
              <TableSkeleton />
            </div>
            <div className="lg:hidden">
              <ListSkeleton />
            </div>
          </div>
        ) : null}

        {!loading && displayedCustomers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Nenhum cliente encontrado"
              description="Tente ajustar o filtro ou criar um novo cadastro para preencher a lista."
              action={
                <button
                  onClick={openNewCustomer}
                  className="rounded-full bg-brandPrimary px-4 py-2 text-sm font-semibold text-white transition hover:bg-brandPrimary-hover"
                >
                  Criar cliente
                </button>
              }
            />
          </div>
        ) : null}

        {!loading && displayedCustomers.length > 0 ? (
          <>
            <div className="hidden lg:block animate-slide-up">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-textSecondary">
                  <thead className="bg-surface-alt/70 text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted">
                    <tr>
                      <th className="px-6 py-4">Cliente</th>
                      <th className="px-6 py-4">Contato</th>
                      <th className="px-6 py-4">Idade</th>
                      <th className="px-6 py-4">Tags</th>
                      <th className="px-6 py-4 text-right">Acoes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 bg-surface">
                    {displayedCustomers.map((customer, index) => (
                      <tr key={customer.id} className="group transition-all duration-300 hover:bg-surface-alt/70 hover:shadow-sm" style={{ animationDelay: `${index * 50}ms` }}>
                        <td className="px-6 py-4 font-semibold text-textPrimary">
                          <div className="flex items-center gap-2">
                            {customer.name}
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                openEditCustomer(customer);
                              }}
                              className="text-textMuted opacity-0 transition-all hover:scale-110 hover:text-brandPrimary group-hover:opacity-100"
                            >
                              <Edit2 size={14} />
                            </button>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 font-medium text-textPrimary">
                            <Phone size={12} className="text-textMuted" />
                            {customer.phone}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[12px] text-textSecondary">
                            <Mail size={12} className="text-textMuted" />
                            {customer.email || '---'}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-textSecondary">
                          {customer.age ? `${customer.age} anos` : '---'}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-2">
                            {customer.tags?.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full border border-border/70 bg-background px-2.5 py-1 text-[11px] font-medium text-textPrimary"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openCustomer(customer)}
                              className="rounded-full bg-brandPrimary-soft px-4 py-2 text-xs font-semibold text-brandPrimary transition-all duration-300 hover:scale-105 hover:bg-brandPrimary hover:text-white hover:shadow-md"
                            >
                              Visao 360
                            </button>
                            <button
                              onClick={() => openEditCustomer(customer)}
                              className="rounded-full border border-border/70 bg-surface px-4 py-2 text-xs font-semibold text-textPrimary transition-all duration-300 hover:scale-105 hover:border-brandPrimary/40 hover:text-brandPrimary hover:shadow-sm"
                            >
                              Editar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-4 p-4 lg:hidden animate-slide-up">
              {displayedCustomers.map((customer, index) => (
                <button
                  key={customer.id}
                  style={{ animationDelay: `${index * 50}ms` }}
                  onClick={() => openCustomer(customer)}
                  className="group w-full rounded-[1.75rem] border border-border/70 bg-surface p-4 text-left shadow-[0_18px_50px_-35px_rgba(0,0,0,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-brandPrimary/40 hover:shadow-[0_24px_60px_-30px_rgba(0,59,59,0.3)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 font-display text-xl font-semibold text-textPrimary">
                        {customer.name}
                        <Edit2
                          size={14}
                          className="text-textMuted"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditCustomer(customer);
                          }}
                        />
                      </div>
                      <p className="mt-2 text-sm text-textSecondary">{customer.phone}</p>
                      <p className="text-sm text-textSecondary">{customer.email || '---'}</p>
                    </div>
                    <ChevronRight size={18} className="mt-1 text-textMuted" />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {customer.tags?.length ? (
                      customer.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-border/70 bg-brandPrimary-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-brandPrimary"
                        >
                          {tag}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-textSecondary">Sem tags cadastradas</span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs uppercase tracking-[0.25em] text-textMuted">
                    <span>{customer.age ? `${customer.age} anos` : 'Idade nao informada'}</span>
                    <span className="font-semibold text-brandPrimary">Toque para ver</span>
                  </div>
                </button>
              ))}
            </div>

            {(hasMore || hasPrevious) ? (
              <div className="flex items-center justify-between border-t border-border/70 bg-surface-alt/50 p-4">
                <button
                  disabled={!hasPrevious}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-full border border-border/70 bg-surface px-4 py-2 text-sm font-semibold text-textPrimary transition hover:border-brandPrimary/30 hover:text-brandPrimary disabled:opacity-50"
                >
                  Anterior
                </button>
                <span className="text-sm text-textSecondary">Página {page} de {totalPages}</span>
                <button
                  disabled={!hasMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-border/70 bg-surface px-4 py-2 text-sm font-semibold text-textPrimary transition hover:border-brandPrimary/30 hover:text-brandPrimary disabled:opacity-50"
                >
                  Próxima
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </SurfaceCard>

      {selectedCustomer ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm md:items-center md:p-4">
          <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] border border-border/70 bg-surface shadow-[0_30px_90px_-50px_rgba(0,0,0,0.8)] md:max-w-5xl md:rounded-[2rem]">
            <div className="border-b border-border/70 bg-[linear-gradient(135deg,rgba(0,59,59,0.95),rgba(0,79,79,0.88))] px-5 py-5 text-white md:px-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-2xl font-semibold md:text-3xl">
                      {selectedCustomer.name}
                    </h2>
                    <a
                      href={formatPhoneLink(selectedCustomer.phone)}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
                    >
                      <Phone size={16} />
                    </a>
                  </div>
                  <p className="mt-2 text-sm text-white/75">
                    Visao completa e dossie do cliente.
                  </p>
                </div>
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border-b border-border/70 bg-background px-2 md:px-4">
              <div className="flex min-w-max gap-2 py-2">
                {[
                  { key: 'intel', label: 'Inteligencia' },
                  { key: 'rx', label: 'Receitas (RX)' },
                  { key: 'orders', label: 'Historico de vendas' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as 'intel' | 'rx' | 'orders')}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                      activeTab === tab.key
                        ? 'bg-brandPrimary text-white shadow-[0_16px_35px_-22px_rgba(0,59,59,0.8)]'
                        : 'bg-surface text-textSecondary hover:text-textPrimary'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-surface p-5 md:p-6">
              {activeTab === 'intel' ? (
                <div className="space-y-6">
                  <div>
                    <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-3">
                      <h3 className="text-sm font-semibold uppercase tracking-[0.35em] text-textMuted">
                        Perfil e classificacao
                      </h3>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {selectedCustomer.tags?.length ? (
                        selectedCustomer.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-border/70 bg-brandPrimary-soft px-3 py-1 text-xs font-semibold text-brandPrimary"
                          >
                            {tag}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-textSecondary">Nenhuma tag cadastrada.</span>
                      )}
                    </div>
                    <div className="mt-4 rounded-[1.5rem] border border-border/70 bg-surface-alt/55 p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">
                        Anotacoes e preferencias
                      </h4>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-textPrimary">
                        {selectedCustomer.preferences || 'Nenhuma anotacao registrada.'}
                      </p>
                    </div>
                  </div>

                  {selectedCustomer.age && selectedCustomer.age >= 40 ? (
                    <div className="rounded-[1.5rem] border border-brandSecondary/70 bg-brandSecondary-soft p-4">
                      <div className="flex items-center gap-2 font-semibold text-brandPrimary">
                        <ShieldAlert size={18} className="text-brandPrimary" />
                        ALERTA DE PERFIL: PRESBIOPIA
                      </div>
                      <p className="mt-2 text-sm leading-6 text-textSecondary">
                        Cliente possui {selectedCustomer.age} anos. Oportunidade para oferta de lentes multifocais de alta qualidade ou ocupacionais.
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {activeTab === 'rx' ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-3">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.35em] text-textMuted">
                      Historico de exames
                    </h3>
                    <button className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-surface-alt px-4 py-2 text-sm font-semibold text-textPrimary transition hover:border-brandPrimary/30 hover:text-brandPrimary">
                      <FileText size={16} /> Nova receita
                    </button>
                  </div>

                  {selectedCustomer.prescriptions?.length ? (
                    <div className="grid gap-4 lg:grid-cols-2">
                      {selectedCustomer.prescriptions.map((rx) => (
                        <div key={rx.id || rx.date} className="rounded-[1.5rem] border border-border/70 bg-background p-4 shadow-[0_18px_40px_-34px_rgba(0,0,0,0.4)]">
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
                            <div>
                              <div className="text-sm font-semibold text-textPrimary">
                                {new Date(rx.date).toLocaleDateString('pt-BR')}
                              </div>
                              <div className="mt-1 text-xs uppercase tracking-[0.25em] text-textMuted">
                                Medico: <span className="font-semibold text-textPrimary">{rx.doctor}</span>
                              </div>
                            </div>
                            <span className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] ${rx.expired ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'}`}>
                              {rx.expired ? 'Vencida' : 'Valida'}
                            </span>
                          </div>

                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {[
                              { label: 'OD Esferico', value: rx.odSpherical?.toFixed(2) ?? '---' },
                              { label: 'OD Cilindrico', value: rx.odCylindrical?.toFixed(2) ?? '---' },
                              { label: 'OD Eixo', value: rx.odAxis ?? '---' },
                              { label: 'OD Adicao', value: rx.odAddition?.toFixed(2) ?? '---' },
                              { label: 'OE Esferico', value: rx.oeSpherical?.toFixed(2) ?? '---' },
                              { label: 'OE Cilindrico', value: rx.oeCylindrical?.toFixed(2) ?? '---' },
                              { label: 'OE Eixo', value: rx.oeAxis ?? '---' },
                              { label: 'OE Adicao', value: rx.oeAddition?.toFixed(2) ?? '---' },
                            ].map((field) => (
                              <div key={field.label} className="rounded-2xl border border-border/70 bg-surface-alt/60 p-3">
                                <div className="text-[10px] font-semibold uppercase tracking-[0.3em] text-textMuted">
                                  {field.label}
                                </div>
                                <div className="mt-1 text-lg font-semibold text-textPrimary">
                                  {field.value}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="Nenhuma receita cadastrada"
                      description="Quando houver exames, eles aparecem aqui em cards legiveis no celular e no desktop."
                    />
                  )}
                </div>
              ) : null}

              {activeTab === 'orders' ? (
                <div className="space-y-4">
                  <h3 className="border-b border-border/70 pb-3 text-sm font-semibold uppercase tracking-[0.35em] text-textMuted">
                    Ordens de servico
                  </h3>
                  {selectedCustomer.orders?.length ? (
                    <div className="space-y-3">
                      {selectedCustomer.orders.map((order) => (
                        <div key={order.osNumber} className="rounded-[1.5rem] border border-border/70 bg-surface p-4 shadow-[0_18px_40px_-34px_rgba(0,0,0,0.4)]">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <div className="font-semibold text-textPrimary">
                                OS {order.osNumber}
                              </div>
                              <p className="mt-1 text-sm text-textSecondary">{order.product}</p>
                            </div>
                            <div className="text-left sm:text-right">
                              <div className="font-display text-2xl font-semibold text-textPrimary">
                                {order.value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                              </div>
                              <div className="mt-1 text-xs font-semibold uppercase tracking-[0.25em] text-brandPrimary">
                                {translateSystemValue(order.status)}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title="Nenhuma OS registrada"
                      description="O historico comercial desse cliente ainda nao possui ordens vinculadas."
                    />
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {isPanelOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm">
          <div className="flex h-full w-full flex-col border-l border-border/70 bg-surface shadow-[0_30px_90px_-50px_rgba(0,0,0,0.8)] sm:max-w-md md:max-w-lg">
            <div className="flex items-center justify-between border-b border-border/70 bg-surface-alt/80 px-5 py-5">
              <h2 className="font-display text-xl font-semibold text-textPrimary">
                {editData.id ? 'Editar cliente' : 'Novo cliente'}
              </h2>
              <button
                onClick={() => setIsPanelOpen(false)}
                className="rounded-full bg-surface p-2 text-textMuted transition hover:text-textPrimary"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="flex-1 overflow-y-auto p-5">
              <div className="space-y-4">
                {[
                  { label: 'Nome completo', key: 'name', type: 'text', required: true },
                  { label: 'WhatsApp / telefone', key: 'phone', type: 'text', required: true },
                  { label: 'E-mail', key: 'email', type: 'email', required: false },
                  { label: 'Idade', key: 'age', type: 'number', required: false },
                ].map((field) => (
                  <label key={field.key} className="block">
                    <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">
                      {field.label}
                    </span>
                    <input
                      required={field.required}
                      type={field.type}
                      value={(editData as Record<string, string | number | undefined>)[field.key] || ''}
                      onChange={(event) =>
                        setEditData({
                          ...editData,
                          [field.key]: event.target.value,
                        })
                      }
                      className="w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm text-textPrimary outline-none transition focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/15"
                    />
                  </label>
                ))}

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block"><span className="mb-2 block text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">CPF</span><input value={editData.cpf || ''} onChange={(event) => setEditData({ ...editData, cpf: event.target.value })} className="w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm" /></label>
                  <label className="block"><span className="mb-2 block text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">Nascimento</span><input type="date" value={editData.birthDate || ''} onChange={(event) => setEditData({ ...editData, birthDate: event.target.value })} className="w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm" /></label>
                </div>
                <label className="block"><span className="mb-2 block text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">Gênero</span><input value={editData.gender || ''} onChange={(event) => setEditData({ ...editData, gender: event.target.value })} className="w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm" /></label>
                <div className="rounded-2xl border border-border/70 bg-surface-alt/40 p-4"><p className="text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">Endereço</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{[['cep','CEP'],['number','Número'],['street','Rua'],['complement','Complemento'],['neighborhood','Bairro'],['city','Cidade'],['state','UF']].map(([key, label]) => <label key={key} className="block text-xs font-semibold text-textSecondary">{label}<input value={(editData.address?.[key as keyof Customer['address']] as string | undefined) || ''} onChange={(event) => updateAddress(key as keyof NonNullable<Customer['address']>, event.target.value)} className="mt-1 w-full rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm" /></label>)}</div></div>

                <label className="block">
                  <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">
                    Tags
                  </span>
                  <input
                    type="text"
                    placeholder="Multifocal, Alta renda, VIP"
                    value={(editData.tags as string) || ''}
                    onChange={(event) =>
                      setEditData({
                        ...editData,
                        tags: event.target.value,
                      })
                    }
                    className="w-full rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm text-textPrimary outline-none transition focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/15"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.3em] text-textMuted">
                    Anotacoes / preferencias
                  </span>
                  <textarea
                    rows={5}
                    value={editData.preferences || ''}
                    onChange={(event) =>
                      setEditData({
                        ...editData,
                        preferences: event.target.value,
                      })
                    }
                    className="w-full resize-none rounded-2xl border border-border/70 bg-surface px-4 py-3 text-sm text-textPrimary outline-none transition focus:border-brandPrimary focus:ring-2 focus:ring-brandPrimary/15"
                  />
                </label>
              </div>

              <div className="sticky bottom-0 mt-6 border-t border-border/70 bg-surface pt-4">
                {editData.id ? <button type="button" onClick={deleteCustomer} className="mb-3 flex w-full items-center justify-center gap-2 rounded-full border border-danger/30 px-4 py-3 text-sm font-semibold text-danger"><Trash2 size={16} /> Excluir cliente</button> : null}
                <button
                  type="submit"
                  className="w-full rounded-full bg-brandPrimary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brandPrimary-hover"
                >
                  {editData.id ? 'Salvar alteracoes' : 'Cadastrar cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
