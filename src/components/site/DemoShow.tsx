import React, { useEffect, useRef, useState } from 'react';
import { THEMES } from '../../shared/themes';

/**
 * Demonstração automática: uma "gravação ao vivo" da mesa que se repete sozinha (só para assistir, sem interação).
 * Dois cursores (Mestre e jogadora) movem peões, medem, abrem a névoa, lançam uma área, rolam um d20 e conversam,
 * e no fim a mesa troca de tema. Tudo roda no navegador; pausa fora da tela.
 */

const COLS = 21,
  ROWS = 12;
type Tool = 'move' | 'ruler' | 'area' | 'fog' | 'dice';
interface Pawn {
  id: string;
  name: string;
  color: string;
  col: number;
  row: number;
  gone?: boolean;
}
interface Cursor {
  x: number;
  y: number;
  show: boolean;
}
interface Roll {
  id: number;
  who: string;
  label: string;
  total: number;
  detail: string;
  tag?: 'crit' | 'fumble';
}
interface Chat {
  id: number;
  who: string;
  color: string;
  text: string;
}

const START: Pawn[] = [
  { id: 'a', name: 'Aria', color: '#E74C3C', col: 4, row: 6 },
  { id: 'k', name: 'Kael', color: '#3498DB', col: 5, row: 8 },
  { id: 'g1', name: 'Goblin', color: '#7FB069', col: 12, row: 5 },
  { id: 'g2', name: 'Goblin', color: '#7FB069', col: 13, row: 7 },
  { id: 'o', name: 'Orc', color: '#C0663A', col: 17, row: 5 },
];
const START_FOG = (): Set<number> => {
  const s = new Set<number>();
  for (let r = 0; r < ROWS; r++) for (let c = 15; c < COLS; c++) s.add(r * COLS + c);
  return s;
};
const ROOMS: [number, number, number, number][] = [
  [1, 2, 8, 8],
  [9, 5, 1, 1],
  [10, 3, 8, 7],
];
const TOOLS: [Tool, string][] = [
  ['move', 'Mover'],
  ['ruler', 'Régua'],
  ['area', 'Áreas'],
  ['fog', 'Neblina'],
  ['dice', 'Dados'],
];
const ORDER = [
  { n: 'Aria', i: 17, c: '#E74C3C' },
  { n: 'Goblin', i: 14, c: '#7FB069' },
  { n: 'Kael', i: 11, c: '#3498DB' },
  { n: 'Orc', i: 8, c: '#C0663A' },
];
const THEME_CYCLE = ['cyberpunk', 'medieval', 'scifi', 'horror', 'western', 'classic'];
const D20 = [17, 20, 6, 14]; // resultados que se alternam a cada volta (um deles é crítico)

const diag = (a: [number, number], b: [number, number]) => {
  const dx = Math.abs(a[0] - b[0]),
    dy = Math.abs(a[1] - b[1]);
  return Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2);
};
const meters = (d: number) => `${d} ${d === 1 ? 'casa' : 'casas'} · ${(d * 1.5).toFixed(1).replace('.', ',')} m`;
const STOP = Symbol('stop');

interface Props {
  onGoSignUp?: () => void;
  isAuthenticated?: boolean;
  onGoDashboard?: () => void;
}

export const DemoShow: React.FC<Props> = () => {
  const [themeId, setThemeId] = useState('cyberpunk');
  const [tool, setTool] = useState<Tool>('move');
  const [pawns, setPawns] = useState<Pawn[]>(START);
  const [fog, setFog] = useState<Set<number>>(START_FOG);
  const [ruler, setRuler] = useState<{ a: [number, number]; b: [number, number] } | null>(null);
  const [area, setArea] = useState<{ x: number; y: number; r: number; n: number } | null>(null);
  const [die, setDie] = useState<{ face: number; rolling: boolean; total?: number; tag?: string } | null>(null);
  const [rolls, setRolls] = useState<Roll[]>([]);
  const [chat, setChat] = useState<Chat[]>([]);
  const [turn, setTurn] = useState(0);
  const [caption, setCaption] = useState('Mesa de exemplo');
  const [gm, setGm] = useState<Cursor>({ x: 8, y: 3, show: false });
  const [pl, setPl] = useState<Cursor>({ x: 4.5, y: 6.5, show: false });
  const root = useRef<HTMLDivElement>(null);
  const ids = useRef(0);

  useEffect(() => {
    const ctl = { stop: false, paused: true };
    const wait = async (ms: number) => {
      let left = ms;
      while (left > 0) {
        if (ctl.stop) throw STOP;
        const step = Math.min(80, left);
        await new Promise((r) => setTimeout(r, step));
        if (!ctl.paused) left -= step;
      }
      if (ctl.stop) throw STOP;
    };
    const io = new IntersectionObserver(
      ([e]) => {
        ctl.paused = !e.isIntersecting;
      },
      { threshold: 0.25 },
    );
    if (root.current) io.observe(root.current);
    const onVis = () => {
      if (document.hidden) ctl.paused = true;
    };
    document.addEventListener('visibilitychange', onVis);

    const move = (id: string, col: number, row: number) =>
      setPawns((ps) => ps.map((p) => (p.id === id ? { ...p, col, row } : p)));
    const say = (who: string, color: string, text: string) =>
      setChat((c) => [...c, { id: ++ids.current, who, color, text }].slice(-4));

    let lap = 0;
    const themeRef = { current: 'cyberpunk' };
    const play = async () => {
      // ---- reinício ----
      setPawns(START);
      setFog(START_FOG());
      setRuler(null);
      setArea(null);
      setDie(null);
      setRolls([]);
      setChat([]);
      setTurn(0);
      setTool('move');
      setGm({ x: 7, y: 2.5, show: false });
      setPl({ x: 4.5, y: 6.5, show: false });
      setCaption('O Mestre abre a sessão');
      await wait(1400);

      // ---- 1. mover ----
      setCaption('Aria avança até a porta');
      setPl((c) => ({ ...c, show: true }));
      await wait(900);
      move('a', 6, 6);
      setPl((c) => ({ ...c, x: 6.5, y: 6.5 }));
      await wait(750);
      move('a', 9, 5);
      setPl((c) => ({ ...c, x: 9.5, y: 5.5 }));
      await wait(900);
      setPl((c) => ({ ...c, x: 5.5, y: 8.5 }));
      await wait(900);
      move('k', 8, 6);
      setPl((c) => ({ ...c, x: 8.5, y: 6.5 }));
      await wait(1000);
      setPl((c) => ({ ...c, show: false }));
      setTurn(1);

      // ---- 2. régua ----
      setTool('ruler');
      setCaption('Medindo a distância até o goblin');
      setGm({ x: 9.5, y: 5.5, show: true });
      await wait(900);
      setRuler({ a: [9, 5], b: [9, 5] });
      for (const c of [10, 11, 12]) {
        setRuler({ a: [9, 5], b: [c, 5] });
        setGm((g) => ({ ...g, x: c + 0.5, y: 5.5 }));
        await wait(420);
      }
      await wait(1500);
      setRuler(null);
      setTurn(2);

      // ---- 3. neblina ----
      setTool('fog');
      setCaption('O Mestre revela a névoa');
      setGm((g) => ({ ...g, x: 15.5, y: 3.5 }));
      await wait(1000);
      for (let c = 15; c < 19; c++) {
        for (let r = 3; r < 9; r++)
          setFog((f) => {
            const n = new Set(f);
            n.delete(r * COLS + c);
            return n;
          });
        setGm((g) => ({ ...g, x: c + 0.5, y: 6 }));
        await wait(520);
      }
      say('Mestre', '#E5B83B', 'Um orc ruge no fundo da sala.');
      await wait(1500);
      setTurn(3);

      // ---- 4. área ----
      setTool('area');
      setCaption('Bola de fogo sobre os goblins');
      setGm((g) => ({ ...g, x: 13, y: 6 }));
      await wait(1100);
      setArea({ x: 13, y: 6, r: 0.4, n: 0 });
      for (const r of [1, 2, 3]) {
        setArea({ x: 13, y: 6, r, n: r >= 2 ? 2 : 0 });
        await wait(380);
      }
      await wait(1900);
      setPawns((ps) => ps.map((p) => (p.id === 'g1' || p.id === 'g2' ? { ...p, gone: true } : p)));
      await wait(900);
      setArea(null);
      setGm((g) => ({ ...g, show: false }));
      setTurn(0);

      // ---- 5. dados ----
      setTool('dice');
      setCaption('Aria ataca com a espada longa');
      setPl({ x: 9.5, y: 5.5, show: true });
      await wait(900);
      const v = D20[lap % D20.length];
      setDie({ face: 20, rolling: true });
      for (let i = 0; i < 12; i++) {
        setDie({ face: 1 + Math.floor(Math.random() * 20), rolling: true });
        await wait(95);
      }
      const total = v + 5,
        tag: Roll['tag'] = v === 20 ? 'crit' : v === 1 ? 'fumble' : undefined;
      setDie({ face: v, rolling: false, total, tag });
      setRolls((l) =>
        [{ id: ++ids.current, who: 'Aria', label: 'Espada longa', total, detail: `[${v}]+5`, tag }, ...l].slice(0, 4),
      );
      await wait(2300);
      setDie(null);
      setPl((c) => ({ ...c, show: false }));

      // ---- 6. conversa ----
      setCaption('Chat e rolagens para todos na mesa');
      say('Aria', '#E74C3C', v === 20 ? 'Crítico. Vai doer…' : 'Acertei. Kael, cubra a porta.');
      await wait(1500);
      say('Kael', '#3498DB', 'Pode deixar.');
      await wait(1500);
      say('Mestre', '#E5B83B', 'O orc avança. Iniciativa.');
      setTurn(3);
      await wait(2000);

      // ---- 7. tema ----
      const next = THEME_CYCLE[(THEME_CYCLE.indexOf(themeRef.current) + 1) % THEME_CYCLE.length];
      setCaption('Cada campanha tem o seu clima');
      setThemeId(next);
      themeRef.current = next;
      await wait(3600);
      lap++;
    };
    (async () => {
      try {
        while (!ctl.stop) await play();
      } catch (e) {
        if (e !== STOP) throw e;
      }
    })();
    return () => {
      ctl.stop = true;
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const th = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const vars = {
    '--d-bg': th.swatch[0],
    '--d-panel': th.swatch[1],
    '--d-acc': th.swatch[2],
    '--d-acc2': th.swatch[3],
  } as React.CSSProperties;
  const pct = (v: number, n: number) => `${(v / n) * 100}%`;
  const rl = ruler ? meters(diag(ruler.a, ruler.b)) : '';

  return (
    <div
      ref={root}
      className="tp-demo tp-show"
      style={vars}
      role="img"
      aria-label="Demonstração automática da mesa: peões se movem, o Mestre mede distâncias, abre a névoa, lança uma área de efeito, uma jogadora rola um d20, o grupo conversa e o tema da mesa muda."
    >
      <div className="tp-show-cap">
        <span className="rec">
          <i />
          Demonstração automática
        </span>
        <b key={caption}>{caption}</b>
      </div>
      <div className="tp-demo-stage">
        <div className="tp-demo-top">
          <b>A Cripta de Vael</b>
          <span>
            Sala <code>DEMO42</code>
          </span>
          <span className="who">
            <i style={{ background: '#E5B83B' }} />
            Mestre
            <i style={{ background: '#E74C3C' }} />
            Aria
            <i style={{ background: '#3498DB' }} />
            Kael
          </span>
          <em>
            <i />
            Sessão ao vivo
          </em>
        </div>
        <div className="tp-demo-init" aria-hidden="true">
          {ORDER.map((o, i) => (
            <span key={o.n} className={i === turn ? 'cur' : ''}>
              <i style={{ background: o.c }} />
              {o.n}
              <b>{o.i}</b>
            </span>
          ))}
        </div>
        <div className="tp-show-tools" aria-hidden="true">
          {TOOLS.map(([id, label]) => (
            <span key={id} className={tool === id ? 'on' : ''}>
              {label}
            </span>
          ))}
        </div>

        <div className="tp-show-main">
          <div className="tp-demo-board tp-show-board" aria-hidden="true">
            <svg className="walls" viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none">
              <defs>
                <pattern id="demo-grid" width="1" height="1" patternUnits="userSpaceOnUse">
                  <path
                    d="M 1 0 L 0 0 0 1"
                    fill="none"
                    style={{ stroke: 'var(--d-line)' }}
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                </pattern>
              </defs>
              <rect width={COLS} height={ROWS} fill="url(#demo-grid)" style={{ stroke: 'none' }} />
              {ROOMS.map(([x, y, w, h], i) => (
                <rect key={i} x={x} y={y} width={w} height={h} />
              ))}
              <line className="door" x1={9} y1={5.1} x2={9} y2={5.9} />
            </svg>
            {pawns.map((p) => (
              <span
                key={p.id}
                className="pawn-slot"
                style={{ transform: `translate(${p.col * 100}%, ${p.row * 100}%)` }}
              >
                <span
                  className={`pawn${p.name === ORDER[turn].n && !p.gone ? ' turn' : ''}${p.gone ? ' gone' : ''}`}
                  style={{ background: p.color }}
                >
                  {p.name.slice(0, 2)}
                </span>
              </span>
            ))}
            {area && (
              <>
                <svg className="ruler show-area" viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none">
                  <circle cx={area.x} cy={area.y} r={area.r} />
                  <circle className="o" cx={area.x} cy={area.y} r=".12" />
                </svg>
                {area.n > 0 && (
                  <span className="rlabel" style={{ left: pct(area.x, COLS), top: pct(area.y - area.r, ROWS) }}>
                    raio {meters(area.r)} · {area.n} alvos
                  </span>
                )}
              </>
            )}
            <div className="fogl">
              {Array.from({ length: COLS * ROWS }, (_, i) => (
                <i key={i} className={fog.has(i) ? 'on' : ''} />
              ))}
            </div>
            {ruler && (
              <>
                <svg className="ruler" viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none">
                  <line x1={ruler.a[0] + 0.5} y1={ruler.a[1] + 0.5} x2={ruler.b[0] + 0.5} y2={ruler.b[1] + 0.5} />
                </svg>
                <span
                  className="rlabel"
                  style={{
                    left: pct((ruler.a[0] + ruler.b[0] + 1) / 2, COLS),
                    top: pct((ruler.a[1] + ruler.b[1] + 1) / 2, ROWS),
                  }}
                >
                  {rl}
                </span>
              </>
            )}
            {die && (
              <div className={`show-die${die.rolling ? ' rolling' : ' done'}${die.tag ? ' ' + die.tag : ''}`}>
                <svg viewBox="-40 -40 80 80">
                  <polygon points="0,-34 31,-17 31,17 0,34 -31,17 -31,-17" />
                  <path d="M0 -34L31 17H-31ZM0 34L-31 -17H31Z" />
                  <text y="9" textAnchor="middle">
                    {die.face}
                  </text>
                </svg>
                {die.total !== undefined && <b>{die.total}</b>}
              </div>
            )}
            <span
              className={`dcur-slot${gm.show ? ' on' : ''}`}
              style={{ transform: `translate(${gm.x * 100}%, ${gm.y * 100}%)` }}
            >
              <span className="dcur gm">
                <svg viewBox="0 0 16 20">
                  <path d="M1 1l13 8.5-5.5 1.3L6 17z" />
                </svg>
                <em>Mestre</em>
              </span>
            </span>
            <span
              className={`dcur-slot${pl.show ? ' on' : ''}`}
              style={{ transform: `translate(${pl.x * 100}%, ${pl.y * 100}%)` }}
            >
              <span className="dcur pl">
                <svg viewBox="0 0 16 20">
                  <path d="M1 1l13 8.5-5.5 1.3L6 17z" />
                </svg>
                <em>Aria</em>
              </span>
            </span>
          </div>

          <aside className="tp-show-side" aria-hidden="true">
            <h4>Dados</h4>
            <ul className="log">
              {rolls.length === 0 && <li className="none">Sem rolagens ainda</li>}
              {rolls.map((r) => (
                <li key={r.id} className={r.tag}>
                  <b>{r.total}</b>
                  <span>
                    {r.who} · {r.label} <small>{r.detail}</small>
                  </span>
                  {r.tag && <em>{r.tag === 'crit' ? 'Crítico' : 'Falha'}</em>}
                </li>
              ))}
            </ul>
            <h4>Chat</h4>
            <ul className="chat">
              {chat.length === 0 && <li className="none">Ninguém falou ainda</li>}
              {chat.map((c) => (
                <li key={c.id}>
                  <i style={{ background: c.color }} />
                  <span>
                    <b>{c.who}</b> {c.text}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
};
