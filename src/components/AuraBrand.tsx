import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AuraErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200 p-6 shadow-sm text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">AURA Recovery Mode</h2>
            <p className="text-xs text-slate-600">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="w-full py-3 rounded-2xl bg-[#0F4C5C] text-white font-semibold text-sm hover:bg-[#0B3945] transition-colors"
            >
              Return to AURA Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function useCatClock(): string {
  const formatCat = () => {
    try {
      const now = new Date();
      const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
      const catDate = new Date(utcMs + 2 * 3600000);
      const hh = String(catDate.getHours()).padStart(2, '0');
      const mm = String(catDate.getMinutes()).padStart(2, '0');
      return `${hh}:${mm} CAT`;
    } catch {
      return '14:30 CAT';
    }
  };

  const [catTime, setCatTime] = useState(formatCat);

  useEffect(() => {
    const timer = setInterval(() => {
      setCatTime(formatCat());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  return catTime;
}

export function AuraLogo({ size = 'lg' }: { size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const [imgMissing, setImgMissing] = useState(false);

  if (imgMissing) {
    if (size === 'sm') {
      return (
        <span className="font-display font-extrabold tracking-tight text-lg text-slate-900 whitespace-nowrap select-none">
          <span className="text-[#F25C19]">A</span>URA
        </span>
      );
    }
    return (
      <div className="flex flex-col items-center select-none text-center">
        <div className="font-display flex items-baseline font-extrabold tracking-tight text-3xl sm:text-4xl">
          <span className="text-[#F25C19]">A</span>
          <span className="text-[#0F294A]">URA</span>
        </div>
        <span className="text-xs font-medium text-slate-500 mt-1 max-w-[260px]">
          Healthier Children. Stronger Communities. Brighter Futures.
        </span>
      </div>
    );
  }

  if (size === 'sm') {
    return (
      <div className="flex items-center select-none shrink-0">
        <img
          src="/assets/aistudio/logo_01_f088e1a1.png"
          alt="AURA"
          referrerPolicy="no-referrer"
          onError={() => setImgMissing(true)}
          className="h-9 w-auto object-contain"
        />
      </div>
    );
  }

  const imgWidthClass =
    size === 'xl'
      ? 'w-72 max-w-full h-auto object-contain'
      : size === 'lg'
        ? 'w-64 max-w-full h-auto object-contain'
        : 'w-44 max-w-full h-auto object-contain';

  return (
    <div className="flex flex-col items-center select-none">
      <img
        src="/assets/aistudio/logo_01_f088e1a1.png"
        alt="AURA — Healthier Children. Stronger Communities. Brighter Futures."
        referrerPolicy="no-referrer"
        onError={() => setImgMissing(true)}
        className={imgWidthClass}
      />
    </div>
  );
}
