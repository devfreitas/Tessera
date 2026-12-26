/** ponto de entrada do site. A ordem das folhas de estilo importa: as de baixo vencem as de cima. */
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './styles/app-shell.css';
import './styles/public.css';
import './styles/board-opening.css';
import './styles/base.css';
import './styles/portal.css';
import './styles/campaigns.css';
import './styles/demo.css';
import './styles/modals.css';
import './styles/filebox.css';

createRoot(document.getElementById('root')!).render(<App />);
