import React, { useEffect, useState } from 'react';
import { Store, Upload, Save, AlertCircle } from 'lucide-react';
import { SurfaceCard } from '../components/PageChrome';
import {
  fetchStoreIdentity,
  updateStoreIdentity,
  uploadStoreLogo,
  type StoreIdentity,
} from '../services/storeApi';
import { apiOrigin } from '../services/apiBase';

export function StoreIdentityForm() {
  const [identity, setIdentity] = useState<StoreIdentity | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchStoreIdentity()
      .then(setIdentity)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!identity) return;
    setIdentity({ ...identity, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    if (!identity) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await updateStoreIdentity({
        name: identity.name,
        tradeName: identity.tradeName,
        cnpj: identity.cnpj,
        phone: identity.phone,
        email: identity.email,
        address: identity.address,
        city: identity.city,
        state: identity.state,
        zipCode: identity.zipCode,
      });
      setIdentity(updated);
      setSuccessMsg('Dados da loja atualizados com sucesso!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const { logoPath } = await uploadStoreLogo(file);
      setIdentity((prev) => (prev ? { ...prev, logoPath } : prev));
      setSuccessMsg('Logo atualizado com sucesso!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) {
    return <SurfaceCard className="p-5 md:p-6 animate-pulse"><div className="h-32 bg-surface-alt rounded-xl" /></SurfaceCard>;
  }

  if (!identity) {
    return null;
  }

  return (
    <SurfaceCard className="p-5 md:p-6">
      <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-textPrimary">Identidade da Loja</h2>
          <p className="mt-2 text-sm text-textSecondary">
            Atualize os dados principais da sua unidade. O logotipo será exibido em todos os documentos.
          </p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brandPrimary-soft text-brandPrimary">
          <Store size={18} />
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl bg-error/10 p-4 text-error flex items-center gap-3">
          <AlertCircle size={18} />
          <p className="text-sm font-semibold">{error}</p>
        </div>
      )}
      
      {successMsg && (
        <div className="mt-4 rounded-xl bg-success/10 p-4 text-success flex items-center gap-3">
          <AlertCircle size={18} />
          <p className="text-sm font-semibold">{successMsg}</p>
        </div>
      )}

      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted mb-2 block">Razão Social</label>
            <input
              type="text"
              name="name"
              value={identity.name || ''}
              onChange={handleChange}
              className="w-full rounded-xl border border-border/70 bg-surface-alt px-4 py-3 text-sm text-textPrimary focus:border-brandPrimary focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted mb-2 block">Nome Fantasia</label>
            <input
              type="text"
              name="tradeName"
              value={identity.tradeName || ''}
              onChange={handleChange}
              className="w-full rounded-xl border border-border/70 bg-surface-alt px-4 py-3 text-sm text-textPrimary focus:border-brandPrimary focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted mb-2 block">CNPJ</label>
            <input
              type="text"
              name="cnpj"
              value={identity.cnpj || ''}
              onChange={handleChange}
              placeholder="00.000.000/0000-00"
              className="w-full rounded-xl border border-border/70 bg-surface-alt px-4 py-3 text-sm text-textPrimary focus:border-brandPrimary focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted mb-2 block">Telefone</label>
            <input
              type="text"
              name="phone"
              value={identity.phone || ''}
              onChange={handleChange}
              className="w-full rounded-xl border border-border/70 bg-surface-alt px-4 py-3 text-sm text-textPrimary focus:border-brandPrimary focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted mb-2 block">E-mail</label>
            <input
              type="email"
              name="email"
              value={identity.email || ''}
              onChange={handleChange}
              className="w-full rounded-xl border border-border/70 bg-surface-alt px-4 py-3 text-sm text-textPrimary focus:border-brandPrimary focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold uppercase tracking-[0.3em] text-textMuted mb-2 block">Logo da Loja</label>
            <div className="flex items-center gap-4">
              {identity.logoPath ? (
                <div className="h-16 w-16 overflow-hidden rounded-2xl border border-border/70 bg-white">
                  <img src={`${apiOrigin}/api/store/logo?t=${Date.now()}`} alt="Logo" className="h-full w-full object-contain" />
                </div>
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-border/70 bg-surface-alt text-textMuted">
                  <Store size={24} />
                </div>
              )}
              <label className="flex cursor-pointer items-center gap-2 rounded-full border border-brandPrimary/20 bg-brandPrimary-soft px-4 py-2 text-sm font-semibold text-brandPrimary transition hover:bg-brandPrimary/20">
                <Upload size={16} />
                <span>Subir Logo</span>
                <input type="file" accept="image/png, image/jpeg, image/webp" className="hidden" onChange={handleLogoUpload} />
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end pt-4 border-t border-border/70">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 rounded-full bg-brandPrimary px-5 py-2.5 text-sm font-semibold text-white shadow-[0_16px_35px_-22px_rgba(0,59,59,0.8)] transition hover:bg-brandPrimary-hover disabled:opacity-50"
        >
          <Save size={16} />
          {saving ? 'Salvando...' : 'Salvar Alterações'}
        </button>
      </div>
    </SurfaceCard>
  );
}
