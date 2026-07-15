import { useEffect, useRef, useState } from 'react';
import { Camera, Keyboard, X } from 'lucide-react';
import { BrowserMultiFormatReader, NotFoundException } from '@zxing/library';

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onClose: () => void;
}

export function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const [mode, setMode] = useState<'CAMERA' | 'MANUAL'>('CAMERA');
  const [manualInput, setManualInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'CAMERA') {
      const reader = new BrowserMultiFormatReader();
      readerRef.current = reader;

      reader.decodeFromVideoDevice(null, videoRef.current!, (result, err) => {
        if (result) {
          onScan(result.getText());
        }
        if (err && !(err instanceof NotFoundException)) {
          console.error(err);
        }
      }).catch(err => {
        console.error(err);
        setError('Não foi possível acessar a câmera.');
        setMode('MANUAL');
      });

      return () => {
        reader.reset();
      };
    }
  }, [mode, onScan]);

  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (event.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus();
            event.preventDefault();
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement.focus();
            event.preventDefault();
          }
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    // Focus the first element when opening
    setTimeout(() => {
      if (modalRef.current) {
        const first = modalRef.current.querySelector<HTMLElement>('button, input');
        first?.focus();
      }
    }, 10);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div ref={modalRef} className="w-full max-w-md overflow-hidden rounded-[1.75rem] bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h3 id="scanner-title" className="font-display text-lg font-semibold">Leitor de código</h3>
          <button onClick={onClose} className="rounded-full p-2 text-textMuted hover:bg-surface-alt hover:text-textPrimary">
            <X size={20} />
          </button>
        </div>
        
        {mode === 'CAMERA' ? (
          <div className="relative aspect-square bg-black">
            <video ref={videoRef} className="h-full w-full object-cover" />
            <div className="absolute inset-0 border-[40px] border-black/40">
              <div className="h-full w-full border-2 border-brandPrimary shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]" />
            </div>
          </div>
        ) : (
          <div className="p-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-alt">
              <Keyboard size={32} className="text-textMuted" />
            </div>
            <p className="mb-4 text-sm text-textSecondary">
              Digite o código de barras ou SKU manualmente.
            </p>
            <input
              type="text"
              autoFocus
              value={manualInput}
              onChange={e => setManualInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && manualInput.trim()) {
                  onScan(manualInput.trim());
                }
              }}
              placeholder="Ex: 7891234567890"
              className="w-full rounded-2xl border border-border bg-background p-4 text-center text-lg outline-none focus:border-brandPrimary"
            />
            {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          </div>
        )}

        <div className="grid grid-cols-2 divide-x divide-border border-t border-border bg-surface-alt/30">
          <button
            onClick={() => setMode('CAMERA')}
            className={`flex items-center justify-center gap-2 p-4 text-sm font-semibold transition ${
              mode === 'CAMERA' ? 'text-brandPrimary' : 'text-textMuted hover:text-textPrimary'
            }`}
          >
            <Camera size={18} /> Câmera
          </button>
          <button
            onClick={() => setMode('MANUAL')}
            className={`flex items-center justify-center gap-2 p-4 text-sm font-semibold transition ${
              mode === 'MANUAL' ? 'text-brandPrimary' : 'text-textMuted hover:text-textPrimary'
            }`}
          >
            <Keyboard size={18} /> Manual
          </button>
        </div>
      </div>
    </div>
  );
}
