import React, { useContext, useEffect, useRef, useState } from 'react';
import { Info, LogOut, UserRound } from 'lucide';
import { ProfileContext } from './profileContext';
import { initials } from '../../utils/initials';
import { Icon } from './Icon';
import { TesseraMark } from './TesseraLogo';
import type { HomeUser } from '../../app/types';

export const Brand: React.FC<{ onClick?: () => void; href?: string; label?: string }> = ({
  onClick,
  href = '/',
  label = 'Tessera',
}) => (
  <a
    className="tc-brand"
    href={href}
    aria-label={label}
    onClick={
      onClick
        ? (e) => {
            e.preventDefault();
            onClick();
          }
        : undefined
    }
  >
    <TesseraMark className="" />
    <span>Tessera</span>
  </a>
);

interface AppNavProps {
  user: HomeUser;
  active: 'campaigns';
  onCampaigns: () => void;
  onAbout?: () => void;
  onLogout: () => void;
}

/** Barra única das telas de campanha: marca, seções e conta. */
export const AppNav: React.FC<AppNavProps> = ({ user, active, onCampaigns, onAbout, onLogout }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const openProfile = useContext(ProfileContext);

  return (
    <header className="tc-nav">
      <div className="tc-nav-in tc-wrap">
        <Brand onClick={onCampaigns} href="/cronicas" label="Tessera, suas campanhas" />
        <nav className="tc-links" aria-label="Principal">
          <button type="button" aria-current={active === 'campaigns' ? 'page' : undefined} onClick={onCampaigns}>
            Campanhas
          </button>
          {onAbout && (
            <button type="button" onClick={onAbout}>
              Sobre
            </button>
          )}
        </nav>
        <div className="tc-user" ref={ref}>
          <button
            type="button"
            className="tc-user-btn"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Conta de ${user.name}`}
            onClick={() => setOpen((v) => !v)}
          >
            {user.avatar ? <img src={user.avatar} alt="" /> : initials(user.name)}
          </button>
          {open && (
            <div className="tc-menu" role="menu">
              <div className="who">
                <b>{user.name}</b>
                <small>{user.email}</small>
              </div>
              {openProfile && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    openProfile();
                  }}
                >
                  <Icon node={UserRound} size="16" /> Meu perfil
                </button>
              )}
              {onAbout && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onAbout();
                  }}
                >
                  <Icon node={Info} size="16" /> Sobre o Tessera
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
              >
                <Icon node={LogOut} size="16" /> Sair da conta
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
