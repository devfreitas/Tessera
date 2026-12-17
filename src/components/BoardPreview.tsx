import React from 'react';

/**
 * Miniatura estática de uma mesa (só SVG): peões em posição, névoa aberta revelando um inimigo e um d20 em 20.
 * Quem muda é o tema (cores pelas variáveis --pv-*); a animação de uma sessão de verdade fica na seção "Demonstração".
 */
export const BoardPreview: React.FC = () => (
  <div className="tp-stage" role="img" aria-label="Prévia do tabuleiro com peões, névoa de guerra aberta e um d20 em 20, mostrada em cada um dos temas da campanha.">
    <svg viewBox="0 0 640 320" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="tp-cells" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" style={{ stroke: 'color-mix(in srgb, var(--pv-acc) 16%, transparent)' }} strokeWidth="1" />
        </pattern>
        <mask id="tp-fogmask">
          <rect width="640" height="320" fill="#fff" />
          <circle className="tp-fog-hole" cx="470" cy="150" r="150" fill="#000" />
        </mask>
        <radialGradient id="tp-die-fill" cx="35%" cy="30%" r="80%">
          <stop offset="0" style={{ stopColor: 'var(--pv-acc2)' }} /><stop offset="1" style={{ stopColor: 'var(--pv-acc)' }} />
        </radialGradient>
      </defs>

      {/* sala */}
      <rect width="640" height="320" style={{ fill: 'var(--pv-bg)' }} />
      <path d="M40 40H600V280H40Z" fill="none" style={{ stroke: 'color-mix(in srgb, var(--pv-acc) 40%, transparent)' }} strokeWidth="2" />
      <path d="M280 40V150M280 210V280" style={{ stroke: 'color-mix(in srgb, var(--pv-acc) 40%, transparent)' }} strokeWidth="2" />
      <rect width="640" height="320" fill="url(#tp-cells)" />
      <path d="M470 118l22 32-22 32-22-32Z" style={{ fill: 'color-mix(in srgb, var(--pv-acc) 16%, transparent)', stroke: 'color-mix(in srgb, var(--pv-acc) 60%, transparent)' }} strokeWidth="1.5" />

      {/* inimigo escondido pela névoa */}
      <g>
        <circle cx="470" cy="150" r="17" fill="#B5473D" stroke="#E58F84" strokeWidth="2" />
        <path d="M463 144l14 12M477 144l-14 12" stroke="#2a0f0c" strokeWidth="2.5" strokeLinecap="round" />
      </g>

      {/* névoa de guerra: o Mestre a abre */}
      <rect x="280" y="0" width="360" height="320" style={{ fill: 'color-mix(in srgb, var(--pv-bg) 45%, #000)' }} fillOpacity=".93" mask="url(#tp-fogmask)" />

      {/* ping onde o primeiro peão chega */}
      <circle className="tp-ring" cx="258" cy="194" r="22" fill="none" style={{ stroke: 'var(--pv-acc2)' }} strokeWidth="2.5" />

      {/* peões */}
      <g className="tk tp-tk-a">
        <circle cx="140" cy="200" r="17" style={{ fill: 'var(--pv-acc)', stroke: 'var(--pv-acc2)' }} strokeWidth="2" />
        <text x="140" y="206" textAnchor="middle" fontSize="16" fontWeight="700" fill="#151412" fontFamily="Inter, sans-serif">K</text>
      </g>
      <g className="tk tp-tk-b">
        <circle cx="110" cy="120" r="17" fill="#5C7FA3" stroke="#A9C3DE" strokeWidth="2" />
        <text x="110" y="126" textAnchor="middle" fontSize="16" fontWeight="700" fill="#0f1620" fontFamily="Inter, sans-serif">L</text>
      </g>

      {/* d20 */}
      <g transform="translate(556 246)">
        <circle className="tp-die-glow" r="40" fill="#FFD54A" fillOpacity=".35" />
        <g className="tp-die">
          <polygon points="0,-34 31,-17 31,17 0,34 -31,17 -31,-17" fill="url(#tp-die-fill)" stroke="#fff" strokeOpacity=".85" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M0 -34L31 17H-31ZM0 34L-31 -17H31Z" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="1.5" />
        </g>
        <text className="tp-die-num" y="9" textAnchor="middle" fontSize="26" fontWeight="800" fill="#FFF4C2" stroke="#3b2b0a" strokeWidth="4" paintOrder="stroke" fontFamily="Inter, sans-serif">20</text>
      </g>
    </svg>
  </div>
);
