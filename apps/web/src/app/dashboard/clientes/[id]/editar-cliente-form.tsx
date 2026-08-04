'use client';

import { useState } from 'react';
import { api, ApiError, type CustomerDetail } from '@/lib/api';

export function EditarClienteForm({
  customer,
  onSaved,
  onCancel,
}: {
  customer: CustomerDetail;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(customer.name);
  const [cpf, setCpf] = useState(customer.cpf ?? '');
  const [phone, setPhone] = useState(customer.phone ?? '');
  const [email, setEmail] = useState(customer.email ?? '');
  const [address, setAddress] = useState(customer.address ?? '');
  const [notes, setNotes] = useState(customer.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Informe o nome do cliente.');
      return;
    }
    setSaving(true);
    try {
      await api.updateCustomer(customer.id, {
        name: name.trim(),
        cpf: cpf.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? 'Não foi possível salvar os dados do cliente.' : 'Erro inesperado.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleSubmit}>
      {error && <div className="auth-error">{error}</div>}
      <div className="card-title">
        <h3>Editar cliente</h3>
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="edit-name">Nome</label>
          <input id="edit-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-cpf">CPF</label>
          <input id="edit-cpf" value={cpf} onChange={(e) => setCpf(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-phone">Telefone</label>
          <input id="edit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="edit-email">E-mail</label>
          <input id="edit-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="edit-address">Endereço</label>
          <input id="edit-address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="edit-notes">Observações</label>
          <input id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <div className="actions" style={{ marginLeft: 0, marginTop: 16 }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </div>
    </form>
  );
}
