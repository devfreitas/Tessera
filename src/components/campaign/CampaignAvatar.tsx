import React from 'react';

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0]?.toUpperCase() ?? '')
    .join('');

/** foto de perfil da campanha; sem foto, as iniciais */
export const CampaignAvatar: React.FC<{ name: string; src?: string | null; className?: string }> = ({
  name,
  src,
  className = '',
}) =>
  src ? (
    <img className={className} src={src} alt="" />
  ) : (
    <span className={`${className} mono`} aria-hidden="true">
      {initials(name)}
    </span>
  );
