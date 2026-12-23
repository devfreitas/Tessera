import './board.css';
import './themes.css';
import './chrome.css';
import { icons } from './dom';
import { initChat } from './chat';
import { initPresence } from './presence';
import { initMotionNote } from './motionNote';
import { initDiceUi } from './dice-ui';
import { initHandouts } from './handouts';
import { initInitiative } from './initiative';
import { initMenu } from './menu';
import { connect } from './net';
import { initPanels } from './panels';
import { initNotes } from './notes';
import { initScenes } from './scenes';
import { initSession } from './session';
import { initTools } from './tools';
import { buildGrid, initView } from './view';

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
  initMotionNote();
  initInitiative();
  initChat();
  initPresence();
  initHandouts();
  initSession();
  connect();
  icons();
}
