import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 256 256',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 16,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

export const ArrowRightIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <line x1="40" y1="128" x2="216" y2="128" />
    <polyline points="144 56 216 128 144 200" />
  </svg>
);

export const DiceFiveIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="40" y="40" width="176" height="176" rx="24" />
    <circle cx="92" cy="92" r="10" fill="currentColor" stroke="none" />
    <circle cx="164" cy="92" r="10" fill="currentColor" stroke="none" />
    <circle cx="128" cy="128" r="10" fill="currentColor" stroke="none" />
    <circle cx="92" cy="164" r="10" fill="currentColor" stroke="none" />
    <circle cx="164" cy="164" r="10" fill="currentColor" stroke="none" />
  </svg>
);

export const EyeSlashIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <line x1="48" y1="40" x2="208" y2="216" />
    <path d="M154.91 157.6A40 40 0 0 1 98.4 101.09" />
    <path d="M74 68.6C33.23 89.24 16 128 16 128s32 72 112 72a118.05 118.05 0 0 0 54-12.6" />
    <path d="M208.61 169.1C230.41 149.58 240 128 240 128s-32-72-112-72a123.8 123.8 0 0 0-20.68 1.73" />
  </svg>
);

export const UsersThreeIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="128" cy="140" r="36" />
    <path d="M192 212a64 64 0 0 0-128 0" />
    <circle cx="60" cy="108" r="24" />
    <path d="M16 184a48 48 0 0 1 48-40" />
    <circle cx="196" cy="108" r="24" />
    <path d="M240 184a48 48 0 0 0-48-40" />
  </svg>
);

export const MapTrifoldIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <polyline points="96 184 32 200 32 56 96 40" />
    <polygon points="160 216 96 184 96 40 160 72 160 216" />
    <polyline points="160 72 224 56 224 200 160 216" />
  </svg>
);

export const ScrollIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M200 176V64a24 24 0 0 0-24-24H40" />
    <path d="M104 104h64" />
    <path d="M104 136h64" />
    <path d="M24 80a24 24 0 0 1 24-24h0a24 24 0 0 1 24 24v112a24 24 0 0 0 24 24h112a24 24 0 0 0 24-24v-16H120v16a24 24 0 0 1-24 24" />
  </svg>
);

export const ShieldCheckIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M216 112V56a8 8 0 0 0-8-8H48a8 8 0 0 0-8 8v56c0 96 88 120 88 120s88-24 88-120Z" />
    <polyline points="88 136 112 160 168 104" />
  </svg>
);

export const CaretDownIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <polyline points="208 96 128 176 48 96" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <polyline points="40 144 96 200 224 72" />
  </svg>
);

export const SpeakerHighIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M80 168H32a8 8 0 0 1-8-8V96a8 8 0 0 1 8-8h48l72-56v192Z" />
    <path d="M190.63 92a48 48 0 0 1 0 72" />
    <path d="M218.62 64a88 88 0 0 1 0 128" />
  </svg>
);

export const SpeakerSlashIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <line x1="48" y1="40" x2="208" y2="216" />
    <path d="M152 154.4V224L80 168H32a8 8 0 0 1-8-8V96a8 8 0 0 1 8-8h48l6.82-5.3" />
    <polyline points="112.15 63.01 152 32 152 106.83" />
    <path d="M218.62 64a88 88 0 0 1 11.4 98.18" />
  </svg>
);

export const DownloadSimpleIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <polyline points="86 110 128 152 170 110" />
    <line x1="128" y1="40" x2="128" y2="152" />
    <path d="M216 152v56a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8v-56" />
  </svg>
);

export const ArrowLeftIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <line x1="216" y1="128" x2="40" y2="128" />
    <polyline points="112 56 40 128 112 200" />
  </svg>
);

export const WarningCircleIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="128" cy="128" r="96" />
    <line x1="128" y1="80" x2="128" y2="136" />
    <circle cx="128" cy="172" r="10" fill="currentColor" stroke="none" />
  </svg>
);

export const CompassIcon: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="128" cy="128" r="96" />
    <polygon points="172 84 146 146 84 172 110 110 172 84" />
  </svg>
);

export const CodeIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <polyline points="64 88 16 128 64 168" />
    <polyline points="192 88 240 128 192 168" />
    <line x1="160" y1="40" x2="96" y2="216" />
  </svg>
);

export const XCircleIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="128" cy="128" r="96" />
    <line x1="160" y1="96" x2="96" y2="160" />
    <line x1="96" y1="96" x2="160" y2="160" />
  </svg>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="128" cy="128" r="96" />
    <polyline points="88 136 112 160 168 104" />
  </svg>
);
