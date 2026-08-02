'use client';

import { useEffect, useState } from 'react';
import { api, ApiError, type Campaign, type Coupon } from '@/lib/api';
import { useMe } from '@/lib/me-context';
import { EmptyState } from '@/lib/brand/EmptyState';
import { OptiCoreIcon } from '@/lib/brand/OptiCoreIcon';

const CHANNEL_LABELS: Record<string, string> = {
  WHATSAPP: 'WhatsApp',
  INSTAGRAM: 'Instagram',
  EMAIL: 'E-mail',
  PRESENCIAL: 'Presencial',
  OUTRO: 'Outro',
};

const CAMPAIGN_STATUS_LABEL: Record<string, string> = {
  PLANEJADA: 'Planejada',
  ATIVA: 'Ativa',
  PAUSADA: 'Pausada',
  CONCLUIDA: 'Concluída',
};

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function MarketingPage() {
  const me = useMe();
  const units = me.memberships.map((m) => m.unit);
  const defaultUnitId = units[0]?.id ?? '';

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [campaignUnitId, setCampaignUnitId] = useState(defaultUnitId);
  const [campaignName, setCampaignName] = useState('');
  const [campaignChannel, setCampaignChannel] = useState('OUTRO');
  const [savingCampaign, setSavingCampaign] = useState(false);

  const [showNewCoupon, setShowNewCoupon] = useState(false);
  const [couponUnitId, setCouponUnitId] = useState(defaultUnitId);
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState('PERCENTUAL');
  const [couponValue, setCouponValue] = useState('');
  const [savingCoupon, setSavingCoupon] = useState(false);

  async function reload() {
    try {
      const [{ campaigns }, { coupons }] = await Promise.all([api.listCampaigns(), api.listCoupons()]);
      setCampaigns(campaigns);
      setCoupons(coupons);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para consultar marketing.');
      } else {
        setError('Não foi possível carregar campanhas e cupons.');
      }
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateCampaign(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSavingCampaign(true);
    try {
      await api.createCampaign({ unitId: campaignUnitId, name: campaignName, channel: campaignChannel });
      setCampaignName('');
      setShowNewCampaign(false);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para criar campanhas.');
      } else {
        setError('Não foi possível criar a campanha.');
      }
    } finally {
      setSavingCampaign(false);
    }
  }

  async function handleCampaignStatus(campaign: Campaign, status: string) {
    setError(null);
    try {
      await api.updateCampaignStatus(campaign.id, status);
      reload();
    } catch {
      setError('Não foi possível atualizar o status da campanha.');
    }
  }

  async function handleCreateCoupon(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSavingCoupon(true);
    try {
      await api.createCoupon({
        unitId: couponUnitId,
        code: couponCode,
        discountType: couponType,
        discountValue: Number(couponValue) || 0,
      });
      setCouponCode('');
      setCouponValue('');
      setShowNewCoupon(false);
      reload();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('Já existe um cupom com esse código.');
      } else if (err instanceof ApiError && err.status === 403) {
        setError('Você não tem permissão para criar cupons.');
      } else {
        setError('Não foi possível criar o cupom.');
      }
    } finally {
      setSavingCoupon(false);
    }
  }

  async function handleToggleCoupon(coupon: Coupon) {
    setError(null);
    try {
      await api.updateCouponStatus(coupon.id, !coupon.isActive);
      reload();
    } catch {
      setError('Não foi possível atualizar o cupom.');
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Marketing</h1>
          <p>Campanhas, cupons e resultados de aquisição</p>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="page-head" style={{ marginTop: 8 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Campanhas</h3>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNewCampaign((v) => !v)}>
            {showNewCampaign ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova campanha
              </>
            )}
          </button>
        </div>
      </div>

      {showNewCampaign && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreateCampaign}>
          <div className="item-row-grid" style={{ '--item-cols': '1fr 1fr 1fr auto' } as React.CSSProperties}>
            <div className="field">
              <label>Unidade</label>
              <select value={campaignUnitId} onChange={(e) => setCampaignUnitId(e.target.value)}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Nome</label>
              <input required value={campaignName} onChange={(e) => setCampaignName(e.target.value)} />
            </div>
            <div className="field">
              <label>Canal</label>
              <select value={campaignChannel} onChange={(e) => setCampaignChannel(e.target.value)}>
                {Object.entries(CHANNEL_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn btn-primary" type="submit" disabled={savingCampaign} style={{ width: 'auto' }}>
              {savingCampaign ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      )}

      {campaigns.length === 0 ? (
        <div className="card" style={{ marginBottom: 24 }}>
          <EmptyState
            illustration="no-data"
            title="Nenhuma campanha cadastrada ainda"
            description="Crie uma campanha para acompanhar leads e resultados por canal de aquisição."
            action={
              <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewCampaign(true)}>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Nova campanha
              </button>
            }
          />
        </div>
      ) : (
        <div className="card table-card" style={{ marginBottom: 24 }}>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>NOME</th>
                  <th>CANAL</th>
                  <th>STATUS</th>
                  <th>LEADS</th>
                  <th>GANHOS</th>
                  <th>VALOR GANHO</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{CHANNEL_LABELS[c.channel] ?? c.channel}</td>
                    <td>
                      <span className="status info">{CAMPAIGN_STATUS_LABEL[c.status] ?? c.status}</span>
                    </td>
                    <td>{c.totalLeads}</td>
                    <td>{c.wonLeads}</td>
                    <td>{currency(c.wonValue)}</td>
                    <td>
                      {c.status !== 'ATIVA' && (
                        <button className="btn-link" onClick={() => handleCampaignStatus(c, 'ATIVA')}>
                          ativar
                        </button>
                      )}
                      {c.status === 'ATIVA' && (
                        <button className="btn-link" onClick={() => handleCampaignStatus(c, 'PAUSADA')}>
                          pausar
                        </button>
                      )}
                      {c.status !== 'CONCLUIDA' && (
                        <button
                          className="btn-link"
                          style={{ marginLeft: 8 }}
                          onClick={() => handleCampaignStatus(c, 'CONCLUIDA')}
                        >
                          concluir
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="page-head" style={{ marginTop: 8 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Cupons</h3>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => setShowNewCoupon((v) => !v)}>
            {showNewCoupon ? (
              'Cancelar'
            ) : (
              <>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo cupom
              </>
            )}
          </button>
        </div>
      </div>

      {showNewCoupon && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCreateCoupon}>
          <div className="item-row-grid" style={{ '--item-cols': '1fr 1fr 1fr 1fr auto' } as React.CSSProperties}>
            <div className="field">
              <label>Unidade</label>
              <select value={couponUnitId} onChange={(e) => setCouponUnitId(e.target.value)}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Código</label>
              <input
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="BEMVINDO10"
              />
            </div>
            <div className="field">
              <label>Tipo</label>
              <select value={couponType} onChange={(e) => setCouponType(e.target.value)}>
                <option value="PERCENTUAL">Percentual (%)</option>
                <option value="VALOR">Valor fixo (R$)</option>
              </select>
            </div>
            <div className="field">
              <label>Valor</label>
              <input
                type="number"
                step="0.01"
                required
                value={couponValue}
                onChange={(e) => setCouponValue(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={savingCoupon} style={{ width: 'auto' }}>
              {savingCoupon ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      )}

      {coupons.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="no-data"
            title="Nenhum cupom cadastrado ainda"
            description="Crie cupons de desconto percentual ou de valor fixo para usar na venda direta."
            action={
              <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowNewCoupon(true)}>
                <OptiCoreIcon name="add" size={16} aria-hidden="true" /> Novo cupom
              </button>
            }
          />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>CÓDIGO</th>
                  <th>DESCONTO</th>
                  <th>USOS</th>
                  <th>STATUS</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <b>{c.code}</b>
                    </td>
                    <td>{c.discountType === 'PERCENTUAL' ? `${c.discountValue}%` : currency(Number(c.discountValue))}</td>
                    <td>
                      {c.usedCount}
                      {c.maxUses ? ` / ${c.maxUses}` : ''}
                    </td>
                    <td>
                      <span className={`status ${c.isActive ? 'ok' : 'attention'}`}>
                        {c.isActive ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <button className="btn-link" onClick={() => handleToggleCoupon(c)}>
                        {c.isActive ? 'desativar' : 'ativar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
