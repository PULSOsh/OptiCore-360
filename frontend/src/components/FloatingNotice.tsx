import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const NOTICE_TONE = {
  ERROR: 'error',
  SUCCESS: 'success',
  INFO: 'info',
} as const;

type NoticeTone = (typeof NOTICE_TONE)[keyof typeof NOTICE_TONE];

interface FloatingNoticeProps {
  message: string;
  onClose: () => void;
  tone?: NoticeTone;
  title?: string;
  duration?: number;
}

export function FloatingNotice({
  message,
  onClose,
  tone = NOTICE_TONE.ERROR,
  title,
  duration = 6000,
}: FloatingNoticeProps) {
  useEffect(() => {
    if (!message || duration <= 0) return;
    const timeout = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timeout);
  }, [duration, message, onClose]);

  if (!message) return null;

  const isError = tone === NOTICE_TONE.ERROR;
  const isSuccess = tone === NOTICE_TONE.SUCCESS;
  const Icon = isError ? AlertTriangle : isSuccess ? CheckCircle2 : Info;
  const heading = title || (isError ? 'Não foi possível concluir' : isSuccess ? 'Tudo certo' : 'Aviso');
  const toneClass = isError
    ? 'border-danger/25 bg-surface text-danger'
    : isSuccess
      ? 'border-success/25 bg-surface text-success'
      : 'border-info/25 bg-surface text-info';
  const iconClass = isError
    ? 'bg-danger/10 text-danger'
    : isSuccess
      ? 'bg-success/10 text-success'
      : 'bg-info/10 text-info';

  return (
    <div
      className="pointer-events-none fixed inset-x-4 top-20 z-[80] flex justify-end sm:left-auto sm:right-5 sm:w-[25rem]"
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div
        role={isError ? 'alert' : 'status'}
        className={
          'pointer-events-auto w-full animate-[slide-in_220ms_ease-out] overflow-hidden rounded-[1.4rem] border shadow-[0_24px_70px_-28px_rgba(0,0,0,0.55)] backdrop-blur-xl ' +
          toneClass
        }
      >
        <div className="flex items-start gap-3 p-4">
          <span className={'grid h-10 w-10 shrink-0 place-items-center rounded-2xl ' + iconClass}>
            <Icon size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-textPrimary">{heading}</p>
            <p className="mt-1 text-sm leading-5 text-textSecondary">{message}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar aviso"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-textMuted transition hover:bg-surface-alt hover:text-textPrimary"
          >
            <X size={16} />
          </button>
        </div>
        {duration > 0 ? (
          <div className="h-1 bg-background">
            <div
              className={
                'h-full origin-left animate-[notice-progress_linear_forwards] ' +
                (isError ? 'bg-danger' : isSuccess ? 'bg-success' : 'bg-info')
              }
              style={{ animationDuration: duration + 'ms' }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
