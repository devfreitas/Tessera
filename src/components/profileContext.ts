import { createContext } from 'react';

/** abre a tela de perfil a partir de qualquer barra superior */
export const ProfileContext = createContext<(() => void) | null>(null);
