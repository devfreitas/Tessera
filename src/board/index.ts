import { icons } from './dom';
import { initDiceUi } from './dice-ui';
import { initMenu } from './menu';
import { connect } from './net';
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
  initNotes();
  initDiceUi();
  initSession();
  connect();
  icons();
}
