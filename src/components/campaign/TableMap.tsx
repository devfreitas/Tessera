import React from 'react';

type Box = [x: number, y: number, w: number, h: number];
interface Plan {
  floors: Box[];
  props: [x: number, y: number, r: number][];
  blocks: Box[];
  tokens: [x: number, y: number][];
}

// coordenadas em casas do tabuleiro (24 x 12)
const row = (n: number, at: (i: number) => [number, number, number]) => Array.from({ length: n }, (_, i) => at(i));
const PLANS: Record<string, Plan> = {
  // templo: salão com duas colunatas
  classic: {
    floors: [
      [11, 1, 12, 10],
      [8, 4, 3, 4],
    ],
    props: [...row(6, (i) => [12.5 + i * 1.8, 2.5, 0.42]), ...row(6, (i) => [12.5 + i * 1.8, 9.5, 0.42])],
    blocks: [[20.5, 5, 1.5, 2]],
    tokens: [
      [13, 6],
      [14, 5],
      [18, 6],
    ],
  },
  // castelo: salas ligadas por corredores
  medieval: {
    floors: [
      [10, 1, 6, 5],
      [16, 3, 2, 1],
      [18, 1, 5, 6],
      [20, 7, 1, 2],
      [15, 9, 8, 2.5],
      [12, 6, 1, 4],
      [12, 10, 3, 1],
    ],
    props: [
      [11, 2, 0.35],
      [15, 2, 0.35],
      [19, 2, 0.35],
      [22, 2, 0.35],
    ],
    blocks: [
      [12, 2.5, 2.5, 1.2],
      [19.5, 4, 2, 1],
    ],
    tokens: [
      [13, 4.5],
      [20, 5.5],
      [17, 10],
    ],
  },
  // rua: casas dos dois lados
  western: {
    floors: [[8, 5, 16, 3]],
    props: [
      [10, 5.7, 0.35],
      [17, 7.3, 0.35],
    ],
    blocks: [
      [10, 1.5, 3, 2.8],
      [14, 1, 4, 3.3],
      [19, 2, 3.5, 2.3],
      [9, 8.7, 4, 2.6],
      [15, 8.7, 3, 2],
      [19.5, 8.7, 3, 2.8],
    ],
    tokens: [
      [12, 6],
      [20, 7],
      [16, 6],
    ],
  },
  // convés: módulos e passagem central
  scifi: {
    floors: [
      [9, 4.5, 14, 3],
      [11, 1, 4, 3.5],
      [17, 1, 4, 3.5],
      [11, 7.5, 4, 3.5],
      [17, 7.5, 4, 3.5],
    ],
    props: [
      [13, 2.6, 0.9],
      [19, 9.4, 0.9],
    ],
    blocks: [
      [21.5, 5, 1, 2],
      [12, 9, 2, 1],
      [18, 2, 2, 1],
    ],
    tokens: [
      [11, 6],
      [16, 6],
      [19, 3],
    ],
  },
  // casa: cômodos apertados
  horror: {
    floors: [
      [10, 2, 5, 4],
      [15, 2, 4, 3],
      [19, 2, 4, 5],
      [10, 6, 4, 4],
      [14, 5, 5, 2],
      [16, 7, 7, 4],
    ],
    props: [
      [12, 8, 0.6],
      [21, 9, 0.35],
      [17.5, 9, 0.35],
    ],
    blocks: [
      [11, 3, 2, 1],
      [20.5, 3, 1.5, 2.5],
      [18, 8, 3, 0.8],
    ],
    tokens: [
      [15, 6],
      [13, 4.5],
      [21, 5.5],
    ],
  },
  // quarteirões e ruas
  cyberpunk: {
    floors: [[8, 0, 16, 12]],
    props: [
      [14.5, 4, 0.3],
      [19.5, 8, 0.3],
      [9.5, 8, 0.3],
    ],
    blocks: [
      [10, 1, 4, 2.5],
      [15, 1, 3, 2.5],
      [19, 1, 4, 2.5],
      [10, 4.5, 3, 3],
      [14, 4.5, 5, 3],
      [20, 4.5, 3, 3],
      [10, 8.5, 5, 2.5],
      [16, 8.5, 2.5, 2.5],
      [20, 8.5, 3, 2.5],
    ],
    tokens: [
      [13.5, 6],
      [19.5, 4],
      [15.5, 8],
    ],
  },
};

/** Fundo do painel da mesa: um tabuleiro visto de cima, nas cores do tema. É decorativo. */
export const TableMap: React.FC<{ theme: string }> = ({ theme }) => {
  const plan = PLANS[theme] ?? PLANS.classic;
  const rect =
    (kind: string) =>
    ([x, y, w, h]: Box) => (
      <rect key={`${kind}${x}-${y}`} className={kind} x={x} y={y} width={w} height={h} rx={0.08} />
    );
  return (
    <svg className="tc-map" viewBox="0 0 24 12" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <pattern id="tc-casas" width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M1 0H0V1" />
        </pattern>
      </defs>
      {plan.floors.map(rect('floor'))}
      <rect className="grid" width="24" height="12" fill="url(#tc-casas)" />
      {plan.blocks.map(rect('block'))}
      {plan.props.map(([x, y, r]) => (
        <circle key={`p${x}-${y}`} className="prop" cx={x} cy={y} r={r} />
      ))}
      {plan.tokens.map(([x, y], i) => (
        <circle key={`t${x}-${y}`} className={i === 2 ? 'token foe' : 'token'} cx={x} cy={y} r={0.38} />
      ))}
    </svg>
  );
};
