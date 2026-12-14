import React, { useCallback, useEffect, useRef, useState } from 'react';
import { trackPointerGlow } from '../utils/pointerGlow';
import { emitPortalPulse, playDiceLand, playStoneClick } from '../utils/portalAudio';
import {
  DiceFiveIcon,
  DownloadSimpleIcon,
  EyeSlashIcon,
  ScrollIcon,
} from './PhosphorIcons';

/**
 * Palco 3D interativo do Hero: o ponteiro inclina o tabuleiro em perspectiva,
 * abre a neblina de guerra como uma lanterna, dispara pings com onda WebGL no clique
 * e permite rolar o d20 ao vivo.
 */
export const InteractiveBoardHero: React.FC = () => {
  const tiltRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [torch, setTorch] = useState({ x: 420, y: 155 });
  const targetRef = useRef({ x: 420, y: 155 });
  const currentRef = useRef({ x: 420, y: 155 });
  const [ping, setPing] = useState<{ x: number; y: number; id: number } | null>(null);
  const [dieVal, setDieVal] = useState(20);
  const [dieRolling, setDieRolling] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    const tick = () => {
      const dx = targetRef.current.x - currentRef.current.x;
      const dy = targetRef.current.y - currentRef.current.y;
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        currentRef.current.x += dx * 0.16;
        currentRef.current.y += dy * 0.16;
        setTorch({
          x: Math.round(currentRef.current.x * 10) / 10,
          y: Math.round(currentRef.current.y * 10) / 10,
        });
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const el = stageRef.current;
    const tilt = tiltRef.current;
    if (!el) return;

    const onPointerMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;

      targetRef.current = {
        x: Math.max(40, Math.min(600, nx * 640)),
        y: Math.max(40, Math.min(320, ny * 360)),
      };

      if (tilt) {
        tilt.style.setProperty('--ry', `${((nx - 0.5) * 6).toFixed(2)}deg`);
        tilt.style.setProperty('--rx', `${(-(ny - 0.5) * 5).toFixed(2)}deg`);
      }

      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerLeave = () => {
      if (tilt) {
        tilt.style.setProperty('--ry', '0deg');
        tilt.style.setProperty('--rx', '0deg');
      }
    };

    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerleave', onPointerLeave);
    return () => {
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 640;
    const y = ((e.clientY - rect.top) / rect.height) * 360;
    playStoneClick();
    emitPortalPulse(
      e.clientX / Math.max(window.innerWidth, 1),
      e.clientY / Math.max(window.innerHeight, 1),
      0.85,
    );
    setPing({ x, y, id: Date.now() });
  };

  const handleRollDie = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (dieRolling) return;
    playStoneClick();
    setDieRolling(true);
    const btnRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    window.setTimeout(() => {
      const next = 1 + Math.floor(Math.random() * 20);
      setDieVal(next);
      setDieRolling(false);
      playDiceLand(next);
      emitPortalPulse(
        (btnRect.left + btnRect.width / 2) / Math.max(window.innerWidth, 1),
        (btnRect.top + btnRect.height / 2) / Math.max(window.innerHeight, 1),
        next === 20 ? 1.5 : 0.75,
      );
    }, 320);
  };

  return (
    <div ref={tiltRef} className="tp-tilt tp-rise" style={{ '--i': 3 } as React.CSSProperties}>
      <div className="tp-stage !mt-0">
        <div
          ref={stageRef}
          onClick={handleMapClick}
          role="region"
          aria-label="Tabuleiro interativo: mova o cursor para abrir a neblina de guerra ou clique para marcar o mapa"
          className="relative rounded-xl overflow-hidden bg-[#131419] cursor-crosshair select-none"
        >
          <svg viewBox="0 0 640 360" className="w-full h-auto block" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="ig-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M40 0H0V40" fill="none" stroke="rgba(197,163,106,0.16)" strokeWidth="1" />
              </pattern>
              <mask id="ig-fog">
                <rect width="640" height="360" fill="#ffffff" />
                <circle cx="150" cy="180" r="95" fill="#000000" />
                <circle cx={torch.x} cy={torch.y} r="118" fill="#000000" />
              </mask>
              <radialGradient id="ig-torch-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(216,187,134,0.16)" />
                <stop offset="100%" stopColor="rgba(216,187,134,0)" />
              </radialGradient>
            </defs>

            {/* Piso da masmorra */}
            <rect width="640" height="360" fill="#131419" />
            <rect width="640" height="360" fill="url(#ig-grid)" />

            {/* Paredes da câmara */}
            <path
              d="M40 40H600V320H40Z M280 40V145 M280 215V320 M440 40V115 M440 245V320"
              fill="none"
              stroke="rgba(197,163,106,0.38)"
              strokeWidth="2.5"
            />

            {/* Altar e runa escondida na sala leste */}
            <path
              d="M490 140L525 180L490 220L455 180Z"
              fill="rgba(197,163,106,0.14)"
              stroke="rgba(197,163,106,0.6)"
              strokeWidth="1.5"
            />
            <circle cx="490" cy="180" r="6" fill="#D8BB86" />

            {/* Inimigos ocultos pela neblina */}
            <g>
              <circle cx="380" cy="120" r="16" fill="#B5473D" stroke="#E58F84" strokeWidth="2" />
              <text x="380" y="125" textAnchor="middle" fontSize="13" fontWeight="700" fill="#F0ECE5" fontFamily="Geist, sans-serif">
                G1
              </text>
            </g>
            <g>
              <circle cx="520" cy="250" r="16" fill="#B5473D" stroke="#E58F84" strokeWidth="2" />
              <text x="520" y="255" textAnchor="middle" fontSize="13" fontWeight="700" fill="#F0ECE5" fontFamily="Geist, sans-serif">
                G2
              </text>
            </g>

            {/* Névoa de guerra controlada pelo cursor */}
            <rect width="640" height="360" fill="#0C0C10" fillOpacity="0.93" mask="url(#ig-fog)" />

            {/* Luz quente da lanterna */}
            <circle cx={torch.x} cy={torch.y} r="118" fill="url(#ig-torch-glow)" />
            <circle
              cx={torch.x}
              cy={torch.y}
              r="118"
              fill="none"
              stroke="rgba(216,187,134,0.3)"
              strokeDasharray="6 6"
              strokeWidth="1.2"
            />

            {/* Peões dos jogadores */}
            <g>
              <circle cx="145" cy="180" r="18" fill="#C5A36A" stroke="#F1DDB0" strokeWidth="2" />
              <text x="145" y="185" textAnchor="middle" fontSize="14" fontWeight="700" fill="#151412" fontFamily="Geist, sans-serif">
                K
              </text>
              <circle cx="195" cy="125" r="16" fill="#5C7FA3" stroke="#A9C3DE" strokeWidth="2" />
              <text x="195" y="130" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F1620" fontFamily="Geist, sans-serif">
                L
              </text>
            </g>

            {/* Ping tático no clique */}
            {ping && (
              <g key={ping.id}>
                <circle
                  cx={ping.x}
                  cy={ping.y}
                  r="26"
                  fill="none"
                  stroke="#D8BB86"
                  strokeWidth="2.2"
                  className="animate-ping"
                  style={{ transformOrigin: `${ping.x}px ${ping.y}px`, animationIterationCount: 1 }}
                />
                <circle cx={ping.x} cy={ping.y} r="4" fill="#D8BB86" />
              </g>
            )}
          </svg>

          {/* Botão flutuante de dado ao vivo dentro do tabuleiro */}
          <button
            type="button"
            onClick={handleRollDie}
            aria-label="Rolar d20 de demonstração no tabuleiro"
            className="absolute bottom-3 right-3 inline-flex items-center gap-2 py-2 px-3 rounded-full bg-[#17181D]/90 backdrop-blur-md border border-[rgba(197,163,106,0.45)] text-[#F0ECE5] text-xs font-mono hover:border-[#D4B47D] active:scale-[0.97] transition-[border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B47D]"
          >
            <span
              className={`inline-block w-2 h-2 rounded-full bg-[#D4B47D] ${
                dieRolling ? 'animate-pulse' : ''
              }`}
            />
            <span>1d20 →</span>
            <span className="text-sm font-semibold text-[#D4B47D] tabular-nums">
              {dieRolling ? '...' : dieVal}
            </span>
          </button>

          {/* Dica discreta no topo esquerdo */}
          <div className="pointer-events-none absolute top-3 left-3 py-1 px-3 rounded-full bg-[#17181D]/80 backdrop-blur-md border border-[rgba(240,236,229,0.12)] text-xs text-[#F0ECE5]/80">
            Mova o cursor para abrir a névoa · Clique para marcar
          </div>
        </div>
      </div>
    </div>
  );
};

interface CodexChapter {
  id: string;
  label: string;
  title: string;
  accentWord: string;
  description: string;
  codeNote: string;
  icon: React.FC<{ size?: number; className?: string }>;
}

const CHAPTERS: CodexChapter[] = [
  {
    id: 'fog',
    label: 'Neblina no servidor',
    title: 'O mapa só existe onde a luz ',
    accentWord: 'alcança',
    description:
      'Diferente de tabuleiros que escondem peões apenas na tela, o Tessera filtra a visibilidade antes de enviar pacotes pela rede. Jogadores não encontram segredos inspecionando o navegador.',
    codeNote: 'visibility: server_filtered · zero vazamentos',
    icon: EyeSlashIcon,
  },
  {
    id: 'dice',
    label: 'Dados e segredos',
    title: 'Role à vista ou atrás do ',
    accentWord: 'escudo',
    description:
      'Aceita expressões como 2d20kh1, 4d6kl3 e macros pessoais por campanha. Rolagens secretas ficam ocultas até o Mestre revelar na hora ou programar contagem de 5 s a 1 min.',
    codeNote: '/r 2d20kh1+5 · revelação temporizada',
    icon: DiceFiveIcon,
  },
  {
    id: 'sheets',
    label: 'Fichas e condições',
    title: 'Atributos, perícias e 12 ',
    accentWord: 'condições',
    description:
      'Cada peão carrega ficha editável com rolagem em um clique, barra de iniciativa no topo e marcações visuais de Envenenado, Atordoado, Em chamas e outras 9 condições.',
    codeNote: '12 condições · iniciativa em tempo real',
    icon: ScrollIcon,
  },
  {
    id: 'export',
    label: 'Crônica portátil',
    title: 'Sua campanha salva em ',
    accentWord: 'arquivo aberto',
    description:
      'Exporte cenários, posições de peões, névoa, imagens, documentos e fichas em .tessera.json. Importe em qualquer conta ou rode sua própria instância sob licença MIT.',
    codeNote: 'export: campanha.tessera.json · MIT',
    icon: DownloadSimpleIcon,
  },
];

/**
 * Grimório translúcido com brilho dourado reativo ao ponteiro (trackPointerGlow).
 */
export const GrimoireCodex: React.FC = () => {
  const [activeId, setActiveId] = useState<string>('fog');
  const [revealedSecret, setRevealedSecret] = useState(false);

  const active = CHAPTERS.find((c) => c.id === activeId) ?? CHAPTERS[0];

  const selectChapter = useCallback((id: string) => {
    playStoneClick();
    setActiveId(id);
    setRevealedSecret(false);
  }, []);

  return (
    <div
      onPointerMove={trackPointerGlow}
      className="tp-card !max-w-none !p-5 sm:!p-7 grid grid-cols-1 lg:grid-cols-12 gap-6"
    >
      {/* Página esquerda: capítulos do grimório */}
      <div className="lg:col-span-5 flex flex-col gap-3" role="tablist" aria-label="Capítulos do sistema">
        {CHAPTERS.map((ch) => {
          const Icon = ch.icon;
          const isSelected = ch.id === activeId;
          return (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => selectChapter(ch.id)}
              className={`w-full text-left p-4 rounded-2xl border transition-[background-color,border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B47D] ${
                isSelected
                  ? 'bg-[rgba(197,163,106,0.12)] border-[rgba(197,163,106,0.5)] text-[#F7F2E9]'
                  : 'bg-[rgba(240,236,229,0.025)] border-[rgba(240,236,229,0.08)] text-[#99969A] hover:border-[rgba(197,163,106,0.3)] hover:text-[#F0ECE5]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-xl ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#D8BB86] to-[#C5A36A] text-[#17181D]'
                      : 'bg-[rgba(240,236,229,0.05)] text-[#C5A36A]'
                  } transition-colors duration-300`}
                >
                  <Icon size={18} />
                </span>
                <span className="text-base font-semibold">{ch.label}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Página direita: prancha animada */}
      <div
        role="tabpanel"
        className="lg:col-span-7 rounded-2xl bg-[rgba(13,14,18,0.65)] border border-[rgba(240,236,229,0.08)] p-6 flex flex-col justify-between min-h-[320px]"
      >
        <div key={active.id} className="animate-[fadeSlide_420ms_cubic-bezier(0.16,1,0.3,1)]">
          <h3 className="ts-serif text-3xl sm:text-4xl font-medium leading-tight text-[#F7F2E9] [text-wrap:balance]">
            {active.title}
            <em className="italic font-semibold text-[#D4B47D]">{active.accentWord}</em>
          </h3>
          <p className="mt-3 text-base text-[#99969A] leading-relaxed [text-wrap:pretty]">
            {active.description}
          </p>

          <div className="mt-6 rounded-xl bg-[rgba(240,236,229,0.03)] border border-[rgba(240,236,229,0.08)] p-4">
            {active.id === 'fog' && (
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-[rgba(197,163,106,0.08)] border border-[rgba(197,163,106,0.35)]">
                  <div className="text-[#D4B47D] mb-1">Visão do Mestre</div>
                  <div className="text-[#F0ECE5]">3 heróis · 2 emboscadores</div>
                </div>
                <div className="p-3 rounded-lg bg-[rgba(240,236,229,0.02)] border border-[rgba(240,236,229,0.08)]">
                  <div className="text-[#99969A] mb-1">Pacote enviado ao jogador</div>
                  <div className="text-[#F0ECE5]">3 heróis · 0 ocultos</div>
                </div>
              </div>
            )}

            {active.id === 'dice' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="font-mono text-sm">
                  <span className="text-[#99969A]">Rolagem do Mestre: </span>
                  <span className="text-[#D4B47D] font-semibold tabular-nums">
                    {revealedSecret ? '2d20kh1 → 18' : 'Oculta atrás do escudo'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playStoneClick();
                    setRevealedSecret((v) => !v);
                  }}
                  className="tp-btn ghost sm"
                >
                  {revealedSecret ? 'Ocultar novamente' : 'Revelar para a mesa'}
                </button>
              </div>
            )}

            {active.id === 'sheets' && (
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                {['Envenenado', 'Atordoado', 'Em chamas', 'Invisível', 'Caído'].map((cond) => (
                  <span
                    key={cond}
                    className="py-1 px-2.5 rounded-full bg-[rgba(197,163,106,0.1)] border border-[rgba(197,163,106,0.35)] text-[#F0ECE5]"
                  >
                    {cond}
                  </span>
                ))}
                <span className="py-1 px-2 text-[#99969A]">+7 condições</span>
              </div>
            )}

            {active.id === 'export' && (
              <pre className="text-xs font-mono text-[#D4B47D]/90 overflow-x-auto leading-relaxed">
{`{
  "version": 2,
  "theme": "medieval",
  "scenes": 4,
  "tokens": 19,
  "handouts": 6
}`}
              </pre>
            )}
          </div>
        </div>

        <p className="mt-6 font-mono text-xs text-[#C5A36A]">{active.codeNote}</p>
      </div>
    </div>
  );
};

interface ThemeSpec {
  id: string;
  name: string;
  mood: string;
  boardBg: string;
  gridStroke: string;
  accent: string;
  tokenFill: string;
  sceneLabel: string;
}

const THEMES: ThemeSpec[] = [
  {
    id: 'classic',
    name: 'Clássico',
    mood: 'Pedra e latão',
    boardBg: '#17181D',
    gridStroke: 'rgba(197,163,106,0.22)',
    accent: '#C5A36A',
    tokenFill: '#C5A36A',
    sceneLabel: 'Salão das Colunas',
  },
  {
    id: 'medieval',
    name: 'Medieval',
    mood: 'Pergaminho e ferro',
    boardBg: '#181410',
    gridStroke: 'rgba(181,71,61,0.25)',
    accent: '#D47A6A',
    tokenFill: '#B5473D',
    sceneLabel: 'Torre da Vigília',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    mood: 'Neon e aço',
    boardBg: '#0E141B',
    gridStroke: 'rgba(56,189,248,0.24)',
    accent: '#38BDF8',
    tokenFill: '#38BDF8',
    sceneLabel: 'Setor 7 Subsolo',
  },
  {
    id: 'horror',
    name: 'Terror',
    mood: 'Bruma e carmim',
    boardBg: '#150E12',
    gridStroke: 'rgba(220,38,38,0.22)',
    accent: '#E11D48',
    tokenFill: '#9F1239',
    sceneLabel: 'Ala Norte do Sanatório',
  },
  {
    id: 'scifi',
    name: 'Ficção científica',
    mood: 'Painel orbital',
    boardBg: '#0D1715',
    gridStroke: 'rgba(52,211,153,0.22)',
    accent: '#34D399',
    tokenFill: '#10B981',
    sceneLabel: 'Convés de Reator',
  },
  {
    id: 'western',
    name: 'Faroeste',
    mood: 'Couro e poeira',
    boardBg: '#1A130D',
    gridStroke: 'rgba(217,119,6,0.24)',
    accent: '#F59E0B',
    tokenFill: '#D97706',
    sceneLabel: 'Estação Poeira Seca',
  },
];

/**
 * Seletor interativo dos 6 temas nativos do Tessera com pulso WebGL e prévia ao vivo.
 */
export const ThemeAltar: React.FC = () => {
  const [selected, setSelected] = useState<ThemeSpec>(THEMES[0]);

  return (
    <div
      onPointerMove={trackPointerGlow}
      className="tp-card !max-w-none !p-6 sm:!p-7"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="max-w-[460px]">
          <h3 className="ts-serif text-3xl font-medium text-[#F7F2E9] [text-wrap:balance]">
            Seis atmosferas trocáveis <em className="italic font-semibold text-[#D4B47D]">ao vivo</em>
          </h3>
          <p className="mt-2 text-base text-[#99969A] [text-wrap:pretty]">
            Mude o clima da campanha sem interromper o combate. Todos os jogadores recebem a transição na mesma hora.
          </p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {THEMES.map((t) => {
              const active = t.id === selected.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={(e) => {
                    playStoneClick();
                    setSelected(t);
                    const rect = e.currentTarget.getBoundingClientRect();
                    emitPortalPulse(
                      (rect.left + rect.width / 2) / Math.max(window.innerWidth, 1),
                      (rect.top + rect.height / 2) / Math.max(window.innerHeight, 1),
                      0.7,
                    );
                  }}
                  className={`p-3 rounded-xl border text-left transition-[background-color,border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B47D] ${
                    active
                      ? 'bg-[rgba(197,163,106,0.14)] border-[#C5A36A]'
                      : 'bg-[rgba(240,236,229,0.025)] border-[rgba(240,236,229,0.08)] hover:border-[rgba(197,163,106,0.38)]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: t.accent }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[#F0ECE5]">{t.name}</span>
                  </div>
                  <span className="block mt-1 text-xs text-[#99969A]">{t.mood}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Prévia ao vivo do tema selecionado */}
        <div
          className="flex-1 rounded-2xl border p-4 transition-colors duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{
            backgroundColor: selected.boardBg,
            borderColor: selected.accent,
          }}
        >
          <div className="flex items-center justify-between text-xs font-mono mb-3">
            <span style={{ color: selected.accent }}>{selected.sceneLabel}</span>
            <span className="text-[#99969A]">{selected.name}</span>
          </div>
          <svg viewBox="0 0 360 160" className="w-full h-auto rounded-xl" aria-hidden="true">
            <defs>
              <pattern id="ta-grid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M30 0H0V30" fill="none" stroke={selected.gridStroke} strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="360" height="160" fill={selected.boardBg} />
            <rect width="360" height="160" fill="url(#ta-grid)" />
            <path
              d="M30 30H330V130H30Z"
              fill="none"
              stroke={selected.accent}
              strokeOpacity="0.48"
              strokeWidth="1.5"
            />
            <circle cx="110" cy="80" r="14" fill={selected.tokenFill} stroke="#F0ECE5" strokeWidth="1.8" />
            <circle cx="240" cy="80" r="14" fill="none" stroke={selected.accent} strokeWidth="1.8" strokeDasharray="4 4" />
            <line x1="126" y1="80" x2="224" y2="80" stroke={selected.accent} strokeWidth="1.5" strokeDasharray="4 4" />
          </svg>
        </div>
      </div>
    </div>
  );
};
