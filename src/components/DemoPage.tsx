import React, { useMemo, useRef, useState } from 'react';
import { THEMES } from '../shared/themes';
import { bumpExpr } from '../shared/macro';

const COLS = 21, ROWS = 12;
type Tool = 'move' | 'ruler' | 'fog';
interface Pawn { id: string; name: string; color: string; col: number; row: number }
interface Roll { id: number; label: string; total: number; detail: string; tag?: 'crit' | 'fumble' }

const START: Pawn[] = [
  { id: 'a', name: 'Aria', color: '#E74C3C', col: 4, row: 6 },
  { id: 'k', name: 'Kael', color: '#3498DB', col: 5, row: 8 },
  { id: 'g1', name: 'Goblin', color: '#7FB069', col: 12, row: 5 },
  { id: 'g2', name: 'Goblin', color: '#7FB069', col: 13, row: 7 },
];
// neblina inicial: a metade direita do mapa ainda não foi explorada
const START_FOG = (): Set<number> => { const s = new Set<number>(); for (let r = 0; r < ROWS; r++) for (let c = 15; c < COLS; c++) s.add(r * COLS + c); return s; };

// salas da masmorra, desenhadas como contornos em células
const ROOMS: [number, number, number, number][] = [[1, 2, 8, 8], [9, 5, 1, 1], [10, 3, 8, 7]];
const MISSIONS = [['move', 'Mova um peão'], ['ruler', 'Meça uma distância'], ['fog', 'Revele a neblina'], ['roll', 'Role um d20'], ['turn', 'Passe o turno']] as const;
type Mission = typeof MISSIONS[number][0];

const rnd = (n: number): number => { const b = new Uint32Array(1); crypto.getRandomValues(b); return (b[0] % n) + 1; };
const diag = (a: [number, number], b: [number, number]) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); return Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2); };

interface Props { onGoSignUp: () => void; isAuthenticated: boolean; onGoDashboard: () => void; compact?: boolean }

/** mesa de demonstração: roda inteira no navegador (nada é enviado a um servidor) */
export const DemoPage: React.FC<Props> = ({ onGoSignUp, isAuthenticated, onGoDashboard, compact }) => {
  const [themeId, setThemeId] = useState('cyberpunk');
  const [tool, setTool] = useState<Tool>('move');
  const [pawns, setPawns] = useState<Pawn[]>(START);
  const [fog, setFog] = useState<Set<number>>(START_FOG);
  const [ruler, setRuler] = useState<{ a: [number, number]; b: [number, number] } | null>(null);
  const [rolls, setRolls] = useState<Roll[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: 'pawn'; id: string } | { kind: 'ruler' } | { kind: 'fog'; on: boolean } | null>(null);
  const rollId = useRef(0);
  const [done, setDone] = useState<Set<Mission>>(new Set());
  const [turn, setTurn] = useState(0);
  const [atk, setAtk] = useState('1d20+5');
    const ok = (m: Mission) => setDone((d) => (d.has(m) ? d : new Set(d).add(m)));
  const order = useMemo(() => [{ id: 'a', n: 'Aria', i: 17, c: '#E74C3C' }, { id: 'g1', n: 'Goblin', i: 14, c: '#7FB069' }, { id: 'k', n: 'Kael', i: 11, c: '#3498DB' }, { id: 'g2', n: 'Goblin', i: 8, c: '#7FB069' }], []);

  const th = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const vars = { '--d-bg': th.swatch[0], '--d-panel': th.swatch[1], '--d-acc': th.swatch[2], '--d-acc2': th.swatch[3] } as React.CSSProperties;

  const cellAt = (e: React.PointerEvent): [number, number] => {
    const r = boardRef.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(COLS - 1, Math.floor(((e.clientX - r.left) / r.width) * COLS))), Math.max(0, Math.min(ROWS - 1, Math.floor(((e.clientY - r.top) / r.height) * ROWS)))];
  };
  const paint = (cell: number, on: boolean) => setFog((f) => { if (f.has(cell) === on) return f; const n = new Set(f); if (on) n.add(cell); else n.delete(cell); return n; });

  const down = (e: React.PointerEvent) => {
    const [c, r] = cellAt(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (tool === 'move') {
      const p = [...pawns].reverse().find((x) => x.col === c && x.row === r);
      if (p) { drag.current = { kind: 'pawn', id: p.id }; ok('move'); }
    } else if (tool === 'ruler') { drag.current = { kind: 'ruler' }; setRuler({ a: [c, r], b: [c, r] }); ok('ruler'); }
    else { const on = !fog.has(r * COLS + c); drag.current = { kind: 'fog', on }; if (!on) ok('fog'); paint(r * COLS + c, on); }
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const [c, r] = cellAt(e);
    if (d.kind === 'pawn') setPawns((ps) => ps.map((p) => (p.id === d.id && (p.col !== c || p.row !== r) ? { ...p, col: c, row: r } : p)));
    else if (d.kind === 'ruler') setRuler((x) => (x ? { ...x, b: [c, r] } : x));
    else paint(r * COLS + c, d.on);
  };
  const up = () => { drag.current = null; };

  const roll = (sides: number, mod = 0, label?: string) => {
    const v = rnd(sides), total = v + mod;
    const entry: Roll = { id: ++rollId.current, label: label ?? `d${sides}`, total, detail: mod ? `[${v}]${mod > 0 ? '+' : ''}${mod}` : `[${v}]`, tag: sides === 20 ? (v === 20 ? 'crit' : v === 1 ? 'fumble' : undefined) : undefined };
    if (sides === 20) ok('roll');
    setRolls((l) => [entry, ...l].slice(0, 6));
  };

  const ruleTxt = useMemo(() => {
    if (!ruler) return '';
    const d = diag(ruler.a, ruler.b);
    return `${d} ${d === 1 ? 'casa' : 'casas'} · ${(d * 1.5).toFixed(1).replace('.', ',')} m`;
  }, [ruler]);

  const tools: [Tool, string][] = [['move', 'Mover'], ['ruler', 'Régua'], ['fog', 'Neblina']];
  return (
    <div className="tp-demo" style={vars}>
      <div className="tp-demo-themes" role="group" aria-label="Tema da campanha">
        {THEMES.map((t) => (
          <button key={t.id} type="button" aria-pressed={t.id === themeId} className={t.id === themeId ? 'sel' : ''} onClick={() => setThemeId(t.id)}>
            <i style={{ background: `linear-gradient(135deg, ${t.swatch[2]}, ${t.swatch[3]})` }} />{t.label}
          </button>
        ))}
      </div>

      <ol className="tp-demo-missions" aria-label="Missões da demo">
        {MISSIONS.map(([id, label]) => <li key={id} className={done.has(id) ? 'ok' : ''}><i>{done.has(id) ? '✓' : ''}</i>{label}</li>)}
      </ol>

      <div className="tp-demo-stage">
        <div className="tp-demo-top"><b>A Cripta de Vael</b><span>Sala <code>DEMO42</code></span><em><i />Sessão ao vivo</em></div>
        <div className="tp-demo-init" aria-label="Iniciativa">
          {order.map((o, i) => <span key={i} className={i === turn ? 'cur' : ''}><i style={{ background: o.c }} />{o.n}<b>{o.i}</b></span>)}
          <button type="button" onClick={() => { setTurn((t) => (t + 1) % order.length); ok('turn'); }}>Próximo ▸</button>
        </div>
        <div className="tp-demo-bar" role="toolbar" aria-label="Ferramentas">
          {tools.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tool === id} className={tool === id ? 'on' : ''} onClick={() => { setTool(id); setRuler(null); }}>{label}</button>
          ))}
          <span className="hint">{tool === 'move' ? 'Arraste um peão' : tool === 'ruler' ? 'Arraste para medir' : 'Clique ou arraste para esconder e revelar'}</span>
          <button type="button" className="reset" onClick={() => { setPawns(START); setFog(START_FOG()); setRuler(null); setDone(new Set()); setTurn(0); }}>Reiniciar</button>
        </div>

        <div ref={boardRef} className={`tp-demo-board tool-${tool}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <svg className="walls" viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none" aria-hidden="true">
            {ROOMS.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} />)}
            <line className="door" x1={9} y1={5.1} x2={9} y2={5.9} />
          </svg>
          {pawns.map((p) => (
            <span key={p.id} className={`pawn${p.id === order[turn].id ? ' turn' : ''}`} style={{ left: `${(p.col / COLS) * 100}%`, top: `${(p.row / ROWS) * 100}%`, background: p.color }} title={p.name}>
              {p.name.slice(0, 2)}
            </span>
          ))}
          <div className="fogl">{Array.from({ length: COLS * ROWS }, (_, i) => <i key={i} className={fog.has(i) ? 'on' : ''} />)}</div>
          {ruler && (
            <>
              <svg className="ruler" viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none" aria-hidden="true">
                <line x1={ruler.a[0] + 0.5} y1={ruler.a[1] + 0.5} x2={ruler.b[0] + 0.5} y2={ruler.b[1] + 0.5} />
              </svg>
              <span className="rlabel" style={{ left: `${(((ruler.a[0] + ruler.b[0] + 1) / 2) / COLS) * 100}%`, top: `${(((ruler.a[1] + ruler.b[1] + 1) / 2) / ROWS) * 100}%` }}>{ruleTxt}</span>
            </>
          )}
        </div>

        <div className="tp-demo-dice">
          <div className="dq">
            {[4, 6, 8, 10, 12, 20].map((s) => <button key={s} type="button" onClick={() => roll(s)}>d{s}</button>)}
            <button type="button" className="atk" onClick={() => { const m = /^1d20([+-]\d+)?$/.exec(atk); roll(20, m && m[1] ? Number(m[1]) : 0, 'Espada longa'); }}>Espada longa <small>{atk}</small></button>
            <span className="adj">
              <button type="button" aria-label="Diminuir bônus" onClick={() => setAtk((a) => bumpExpr(a, -1))}>−</button>
              <button type="button" aria-label="Aumentar bônus" onClick={() => setAtk((a) => bumpExpr(a, 1))}>+</button>
            </span>
          </div>
          <ul className="log" aria-live="polite">
            {rolls.length === 0 && <li className="none">Role um dado para ver o resultado aqui.</li>}
            {rolls.map((r) => (
              <li key={r.id} className={r.tag}><b>{r.total}</b><span>{r.label} <small>{r.detail}</small></span>{r.tag && <em>{r.tag === 'crit' ? 'Crítico!' : 'Falha crítica'}</em>}</li>
            ))}
          </ul>
        </div>
      </div>

      {!compact && (
        <div className="tp-demo-cta">
          <p>{done.size === MISSIONS.length ? 'Missões cumpridas! ' : ''}Isto é só uma amostra. Na mesa de verdade, todo mundo vê o mesmo tabuleiro ao mesmo tempo, com chat, fichas, documentos e rolagens secretas do Mestre.</p>
          {isAuthenticated
            ? <button type="button" className="tp-btn primary lg" onClick={onGoDashboard}>Ir para minhas campanhas <span className="arr">→</span></button>
            : <button type="button" className="tp-btn primary lg" onClick={onGoSignUp}>Criar minha mesa <span className="arr">→</span></button>}
        </div>
      )}
    </div>
  );
};
