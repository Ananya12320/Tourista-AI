interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export function BrandMark({ size = 'md', showText = true }: BrandMarkProps) {
  const iconDimensions =
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-10 h-10' : 'w-7 h-7';
  const textSize =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDimensions} shrink-0`}
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" fill="#176B58" />
        <circle cx="16" cy="16" r="9.5" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.9" />
        <path
          d="M16 8.5L18.6 14.4L24.5 16L18.6 17.6L16 23.5L13.4 17.6L7.5 16L13.4 14.4L16 8.5Z"
          fill="#FFFFFF"
        />
      </svg>
      {showText && (
        <span
          className={`font-semibold tracking-tight text-[#222222] ${textSize}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          TOURISTA AI
        </span>
      )}
    </span>
  );
}
