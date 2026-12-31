import { Loader2 } from 'lucide-react';

interface SpinnerProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Spinner({ label, size = 'md' }: SpinnerProps) {
  const sizeClass =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  return (
    <div className="inline-flex items-center gap-2.5 text-sm text-[#5C636A]" role="status">
      <Loader2 className={`${sizeClass} animate-spin text-[#176B58] shrink-0`} aria-hidden="true" />
      {label && <span>{label}</span>}
    </div>
  );
}

interface SkeletonBlockProps {
  lines?: number;
  className?: string;
}

export function SkeletonBlock({ lines = 3, className = '' }: SkeletonBlockProps) {
  return (
    <div className={`space-y-2.5 animate-pulse ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={`h-3.5 rounded bg-[#E5E7EB]/70 ${
            idx === lines - 1 ? 'w-2/3' : 'w-full'
          }`}
        />
      ))}
    </div>
  );
}

interface PageLoaderProps {
  label?: string;
}

export function PageLoader({ label = 'Loading workspace...' }: PageLoaderProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[320px] px-6 py-12 text-center">
      <Spinner size="lg" />
      <p className="mt-3 text-sm font-medium text-[#5C636A]">{label}</p>
    </div>
  );
}
