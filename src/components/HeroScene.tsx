import React, { useMemo } from 'react';

/**
 * Paisagem de fantasia pintada em SVG (sem arquivos de imagem): céu carregado, raios de luz,
 * cordilheiras em camadas, um castelo distante e um grupo de aventureiros.
 * Determinística (semente fixa), então o resultado é o mesmo em toda renderização.
 */
type Variant = 'dawn' | 'dusk';

const W = 1600, H = 900;

const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function ridge(seed: number, base: number, amp: number, rough: number, step = 14): string {
  const r = rng(seed);
  const p1 = r() * 6, p2 = r() * 6, p3 = r() * 6;
  let d = `M0 ${H}`;
  for (let x = 0; x <= W + step; x += step) {
    const n = Math.sin(x / 210 + p1) * 0.55 + Math.sin(x / 97 + p2) * 0.3 + Math.sin(x / 41 + p3) * 0.15;
    const y = base - n * amp - Math.abs(r() - 0.5) * rough;
    d += `L${x} ${y.toFixed(1)}`;
  }
  return `${d}L${W} ${H}Z`;
}

const PALETTE: Record<Variant, { sky: [string, string, string, string]; glow: string; far: string; mid: string; near: string; field: [string, string]; haze: string }> = {
  dawn: { sky: ['#17151c', '#352a30', '#8a5a3e', '#e6b066'], glow: '#f4c77d', far: '#6a5560', mid: '#3e3640', near: '#241f22', field: ['#6b6a32', '#2a2a17'], haze: '#d59b62' },
  dusk: { sky: ['#14121c', '#2f2540', '#7a4a52', '#d9885a'], glow: '#f0a867', far: '#5a4a6a', mid: '#362e48', near: '#1d1a26', field: ['#4f4a38', '#1f1d17'], haze: '#c27a5c' },
};

const Figure: React.FC<{ x: number; y: number; s?: number; staff?: boolean; flag?: boolean }> = ({ x, y, s = 1, staff, flag }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#0f0d10">
    <path d="M-9 0 L-5 -38 Q0 -46 5 -38 L9 0 Z" />
    <circle cx="0" cy="-46" r="6" />
    {staff && <rect x="10" y="-62" width="2.2" height="64" />}
    {flag && (<><rect x="10" y="-96" width="2.2" height="98" /><path d="M12 -96 L38 -88 L12 -78 Z" fill="#5a1f1a" /></>)}
  </g>
);

export const HeroScene: React.FC<{ variant?: Variant; party?: boolean; className?: string }> = ({ variant = 'dawn', party = true, className }) => {
  const P = PALETTE[variant];
  const seedBase = variant === 'dawn' ? 11 : 37;
  const clouds = useMemo(() => {
    const r = rng(seedBase + 5);
    return Array.from({ length: 16 }, () => ({ cx: r() * W, cy: 40 + r() * 330, rx: 160 + r() * 330, ry: 26 + r() * 62, o: 0.35 + r() * 0.5 }));
  }, [seedBase]);
  const birds = useMemo(() => {
    const r = rng(seedBase + 9);
    return Array.from({ length: 6 }, () => ({ x: 380 + r() * 420, y: 250 + r() * 130, s: 0.6 + r() * 0.7 }));
  }, [seedBase]);
  const grass = useMemo(() => {
    const r = rng(seedBase + 3);
    return Array.from({ length: 90 }, () => ({ x: r() * W, y: 680 + r() * 220, h: 5 + r() * 11 }));
  }, [seedBase]);
  const id = (n: string) => `hs-${variant}-${n}`;
  const castleX = variant === 'dawn' ? 1010 : 380;

  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Paisagem de fantasia: cordilheiras sob um céu dramático, com um castelo ao longe" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.sky[0]} /><stop offset=".38" stopColor={P.sky[1]} /><stop offset=".66" stopColor={P.sky[2]} /><stop offset=".8" stopColor={P.sky[3]} />
        </linearGradient>
        <radialGradient id={id('sun')} cx={variant === 'dawn' ? '0.7' : '0.28'} cy="0.64" r="0.55">
          <stop offset="0" stopColor={P.glow} stopOpacity=".95" /><stop offset=".25" stopColor={P.glow} stopOpacity=".45" /><stop offset="1" stopColor={P.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('field')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.field[0]} /><stop offset="1" stopColor={P.field[1]} /></linearGradient>
        <linearGradient id={id('ray')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.glow} stopOpacity=".0" /><stop offset="1" stopColor={P.glow} stopOpacity=".22" /></linearGradient>
        <linearGradient id={id('fade')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.haze} stopOpacity="0" /><stop offset="1" stopColor={P.haze} stopOpacity=".5" /></linearGradient>
        <filter id={id('soft')} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="22" /></filter>
        <filter id={id('paint')} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="3" seed={seedBase} result="t" />
          <feDisplacementMap in="SourceGraphic" in2="t" scale="26" />
        </filter>
        <filter id={id('grain')}><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .07  0 0 0 0 .05  0 0 0 .5 0" /></filter>
        <radialGradient id={id('vig')} cx=".5" cy=".5" r=".75"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#0c0907" stopOpacity=".75" /></radialGradient>
      </defs>

      <rect width={W} height={H} fill={`url(#${id('sky')})`} />
      <rect width={W} height={H} fill={`url(#${id('sun')})`} />

      {/* nuvens */}
      <g filter={`url(#${id('paint')})`}>
        <g filter={`url(#${id('soft')})`}>
          {clouds.map((c, i) => (
            <ellipse key={i} cx={c.cx} cy={c.cy} rx={c.rx} ry={c.ry} fill={i % 3 === 0 ? P.haze : i % 3 === 1 ? '#2a2230' : '#5c4048'} opacity={c.o * 0.8} />
          ))}
        </g>
      </g>

      {/* raios */}
      <g opacity=".9">
        {[-300, -140, 40, 200, 380].map((o, i) => {
          const sx = variant === 'dawn' ? 1120 : 450;
          return <polygon key={i} points={`${sx + o * 0.1},0 ${sx + o * 0.1 + 70},0 ${sx + o + 120},640 ${sx + o - 60},640`} fill={`url(#${id('ray')})`} />;
        })}
      </g>

      {/* cordilheiras */}
      <path d={ridge(seedBase + 1, 560, 120, 70)} fill={P.far} />
      <rect y="520" width={W} height="200" fill={`url(#${id('fade')})`} />
      {/* castelo distante */}
      <g transform={`translate(${castleX} 436)`} fill={P.mid}>
        <polygon points="-130,175 -92,96 -60,100 -20,92 30,98 70,94 110,175" />
        <rect x="-60" y="30" width="120" height="70" />
        <rect x="-70" y="-10" width="22" height="110" /><polygon points="-72,-10 -59,-42 -46,-10" />
        <rect x="-18" y="-34" width="26" height="134" /><polygon points="-21,-34 -5,-76 11,-34" />
        <rect x="38" y="4" width="24" height="96" /><polygon points="36,4 50,-26 64,4" />
        <rect x="-44" y="20" width="10" height="14" fill={P.glow} opacity=".8" /><rect x="-12" y="-6" width="6" height="12" fill={P.glow} opacity=".9" />
      </g>
      <path d={ridge(seedBase + 2, 640, 150, 90)} fill={P.mid} />
      <rect y="560" width={W} height="260" fill={`url(#${id('fade')})`} opacity=".7" />
      <path d={ridge(seedBase + 4, 735, 70, 60)} fill={P.near} />

      {/* campo */}
      <path d={`M0 ${H} L0 700 Q400 640 800 690 T1600 660 L${W} ${H} Z`} fill={`url(#${id('field')})`} />
      <g stroke="#14120c" strokeWidth="1.2" opacity=".35" strokeLinecap="round">
        {grass.map((g, i) => <line key={i} x1={g.x} y1={g.y} x2={g.x + 3} y2={g.y - g.h} />)}
      </g>

      {/* aventureiros na colina */}
      {party && (
        <g>
          <path d={`M640 ${H} Q860 800 1080 765 Q1300 728 1600 712 L1600 ${H} Z`} fill="#0f0d10" />
          <Figure x={1190} y={742} s={1.25} flag />
          <Figure x={1232} y={748} s={1.1} staff />
          <Figure x={1270} y={744} s={1.18} />
          <Figure x={1318} y={750} s={1.05} staff />
          <Figure x={1362} y={746} s={1.3} />
        </g>
      )}

      {/* aves */}
      <g stroke="#15110f" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".75">
        {birds.map((b, i) => <path key={i} d={`M${b.x - 14 * b.s} ${b.y} q${14 * b.s} ${-10 * b.s} ${14 * b.s} 0 q${14 * b.s} ${-10 * b.s} ${14 * b.s} 0`} />)}
      </g>

      <rect width={W} height={H} filter={`url(#${id('grain')})`} opacity=".55" />
      <rect width={W} height={H} fill={`url(#${id('vig')})`} />
    </svg>
  );
};
