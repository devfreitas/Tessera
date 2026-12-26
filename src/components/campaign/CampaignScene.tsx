import React from 'react';

/** Ilustração de cada tema (arquivos em public/temas), usada na capa dos cartões de campanha. */
const KNOWN = ['classic', 'medieval', 'cyberpunk', 'horror', 'scifi', 'western'];

export const CampaignScene: React.FC<{ theme: string }> = ({ theme }) => (
  <img
    className="tp-camp-scene"
    src={`/temas/${KNOWN.includes(theme) ? theme : 'classic'}.jpg`}
    alt=""
    loading="lazy"
    decoding="async"
    width={960}
    height={720}
  />
);
