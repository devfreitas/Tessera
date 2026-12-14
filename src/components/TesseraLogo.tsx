import React from 'react';

interface TesseraLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const TesseraMark: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Losango estrutural */}
    <path
      d="M20 3L37 20L20 37L3 20L20 3Z"
      stroke="#C5A36A"
      strokeWidth="1.4"
      strokeOpacity="0.45"
    />
    {/* Tessela superior (Norte / Mestre) */}
    <path d="M20 7.5L26.5 14L20 20.5L13.5 14L20 7.5Z" fill="#C5A36A" />
    {/* Tessela esquerda */}
    <path
      d="M11.8 15.7L18.3 22.2L11.8 28.7L7.5 24.4V20L11.8 15.7Z"
      fill="#C5A36A"
      fillOpacity="0.52"
    />
    {/* Tessela direita */}
    <path
      d="M28.2 15.7L32.5 20V24.4L28.2 28.7L21.7 22.2L28.2 15.7Z"
      fill="#C5A36A"
      fillOpacity="0.52"
    />
    {/* Tessela inferior vazada */}
    <path
      d="M20 23.8L24.5 28.3L20 32.8L15.5 28.3L20 23.8Z"
      stroke="#C5A36A"
      strokeWidth="1.5"
    />
  </svg>
);

export const TesseraLogo: React.FC<TesseraLogoProps> = ({
  size = 'md',
  showTagline = false,
}) => {
  const dimensions = {
    sm: { icon: 'w-6 h-6', title: 'text-base tracking-[0.22em]' },
    md: { icon: 'w-7 h-7', title: 'text-lg tracking-[0.24em]' },
    lg: { icon: 'w-9 h-9', title: 'text-xl tracking-[0.26em]' },
  }[size];

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <TesseraMark className={`${dimensions.icon} shrink-0`} />
      <div className="flex flex-col">
        <span
          className={`font-semibold text-[#F0ECE5] uppercase leading-none ${dimensions.title}`}
        >
          TESSERA
        </span>
        {showTagline && (
          <span className="text-[11px] tracking-[0.14em] uppercase text-[#99969A] mt-1">
            Virtual Tabletop
          </span>
        )}
      </div>
    </div>
  );
};