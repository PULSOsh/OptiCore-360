import { useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { getDocumentByReference, getDocumentDownloadUrl } from '../services/documentApi';

interface ReportButtonProps {
  referenceId: string;
  className?: string;
}

export function ReportButton({ referenceId, className = '' }: ReportButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleDownload = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const doc = await getDocumentByReference(referenceId);
      if (!doc || doc.status === 'CANCELLED') {
        showError('Relatório indisponível ou cancelado.');
        return;
      }
      
      const url = getDocumentDownloadUrl(doc.id);
      window.open(url, '_blank');
    } catch (err: any) {
      showError(`Erro ao carregar o relatório: ${err?.message || 'Desconhecido'}`);
    } finally {
      setLoading(false);
    }
  };

  const showError = (message: string) => {
    setError(message);
    setTimeout(() => setError(''), 4000);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleDownload}
        disabled={loading}
        title="Gerar PDF"
        className={`flex items-center justify-center rounded-full text-brandPrimary transition hover:bg-brandPrimary/10 disabled:opacity-50 ${className}`}
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
      </button>
      {error && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl bg-danger px-4 py-3 text-sm font-semibold text-white shadow-2xl animate-in slide-in-from-bottom-5">
          <FileText size={18} />
          {error}
        </div>
      )}
    </>
  );
}
