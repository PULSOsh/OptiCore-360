import { Loader2 } from 'lucide-react';

export function PageLoader() {
  return (
    <div className="w-full h-full min-h-[50vh] flex flex-col items-center justify-center animate-in fade-in duration-500">
      <div className="relative">
        {/* Glow effect */}
        <div className="absolute -inset-4 bg-brandPrimary/20 blur-xl rounded-full animate-pulse" />
        {/* Spinner */}
        <Loader2 className="w-10 h-10 text-brandPrimary animate-spin relative z-10" />
      </div>
      <p className="mt-4 text-sm text-textMuted font-medium tracking-wide">
        Carregando...
      </p>
    </div>
  );
}
