import React from 'react';
import { Cpu, Gem, Orbit, Skull, Star, Swords, type IconNode } from 'lucide';
import { Icon } from '../common/Icon';

/** Ornamentos de cada tema no cartão de campanha: símbolo no topo e acabamento das bordas. */

const S = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

/** símbolo de cada tema, da biblioteca lucide */
const MARKS: Record<string, IconNode> = {
  classic: Gem,
  medieval: Swords,
  western: Star,
  horror: Skull,
  scifi: Orbit,
  cyberpunk: Cpu,
};

/** símbolo pequeno entre duas linhas finas (as linhas estão no CSS, em .tc-mark) */
export const ThemeCrest: React.FC<{ theme: string }> = ({ theme }) => (
  <span className="tc-mark" aria-hidden="true">
    <Icon node={MARKS[theme] ?? Gem} size="18" />
  </span>
);

const corner: Record<string, React.ReactNode> = {
  // teia de aranha
  horror: (
    <>
      <path d="M1 1h30M1 1v30M1 1l26 14M1 1l20 20M1 1l14 26" strokeWidth=".7" />
      <path
        d="M11 1q-1 3-1.200 4.600-2 0-2.700 2.700-1.600.6-1.500 2.800-2 0-4.600-.1M21 1q-2 6-2.500 9.300-4 .5-5.400 5.500-3.200 1-3 5.700-4 0-9.100-.5"
        strokeWidth=".7"
      />
    </>
  ),
  classic: (
    <>
      <path d="M2 2h22M2 2v22" />
      <path d="M7 7h8v8H7z" />
      <path d="M7 11h4M11 7v4" />
      <path d="M20 7c6 0 6 6 2 6M7 20c0 6 6 6 6 2" />
    </>
  ),
  scifi: (
    <>
      <path d="M2 20V2h18" />
      <path d="M7 7h8M7 7v8" strokeOpacity=".55" />
      <path d="M25 2v3M29 2v2" />
    </>
  ),
  cyberpunk: (
    <>
      <path d="M2 22V9l7-7h13" strokeWidth="2" />
      <path d="M2 27v3h3" strokeOpacity=".6" />
    </>
  ),
};

export const ThemeFrame: React.FC<{ theme: string }> = ({ theme }) => (
  <>
    <span className="tc-rule" aria-hidden="true" />
    {corner[theme] &&
      CORNERS.map((c) => (
        <svg key={c} className={`tc-corner ${c}`} viewBox="0 0 32 32" {...S} aria-hidden="true">
          {corner[theme]}
        </svg>
      ))}
    {(theme === 'medieval' || theme === 'western') &&
      CORNERS.map((c) => <i key={c} className={`tc-rivet ${c}`} aria-hidden="true" />)}
  </>
);
