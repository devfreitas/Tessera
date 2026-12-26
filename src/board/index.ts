import './styles/board.css';
import './styles/themes.css';
import './styles/layout.css';
import { icons } from './dom';
import { initChat } from './table/chat';
import { initPresence } from './table/presence';
import { initDiceUi } from './dice/dice-ui';
import { initHandouts } from './documents/handouts';
import { initInitiative } from './table/initiative';
import { initMenu } from './map/menu';
import { connect } from './net';
import { initPanels } from './ui/panels';
import { initNotes } from './documents/notes';
import { initScenes } from './map/scenes';
import { initSession } from './table/session';
import { initTools } from './map/tools';
import { buildGrid, initView } from './map/view';

/** Liga todos os módulos ao markup do tabuleiro (src/board/board.html já precisa estar no DOM) e conecta. */
export function startBoard(): void {
  buildGrid();
  initView();
  initTools();
  initScenes();
  initMenu();
  initPanels();
  initNotes();
  initDiceUi();
  initInitiative();
  initChat();
  initPresence();
  initHandouts();
  initSession();
  connect();
  icons();
}
