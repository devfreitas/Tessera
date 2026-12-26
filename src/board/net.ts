import { BOARD_READY_EVENT } from '../components/common/BoardOpening';
import { applySettings } from './ui/settings';
import { setMacros } from './dice/macros';
import { onSheet } from './documents/sheet';
import type { ServerMsg } from '../shared/types';
import { $, esc, toast } from './dom';
import { notice } from './ui/dialog';
import { enqueueRoll } from './dice/dice-fx';
import { logRoll, updateRoll } from './dice/dice-ui';
import { addLog, clearSessionLog, slideStartButton } from './table/session';
import { addChat, setChatHistory, setPlayers } from './table/chat';
import { setHandouts } from './documents/handouts';
import { onArchiveChanged } from './documents/archive';
import { renderInit } from './table/initiative';
import { letter, RT, S, pid, sala } from './state';
import { clearLocalAreas, setAreas, showPing, showRemoteRuler } from './map/tools';
import { refreshNotesFromSync } from './documents/notes';
import { onPortalPrompt } from './map/portals';
import {
  applyGridSize,
  renderAll,
  renderRoster,
  renderScenes,
  renderTokens,
  setFog,
  setImage,
  setMaster,
  setSession,
} from './map/view';

let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

function onMessage(m: ServerMsg): void {
  switch (m.type) {
    case 'state':
      applyGridSize(m.cols, m.rows);
      S.me = m.me;
      S.scenes = m.scenes;
      S.current = m.current;
      S.tokens = m.tokens;
      S.init = m.init;
      setMaster(m.master);
      setSession(m.sessionActive);
      setImage(m.image);
      setFog(m.fog);
      setAreas(m.areas);
      renderAll();
      $('dlog').innerHTML = '';
      m.rolls.forEach((r) => logRoll(r, false));
      break;
    case 'image':
      if (m.id === S.current) setImage(m.image);
      break;
    case 'scene':
      applyGridSize(m.cols, m.rows);
      S.scenes = m.scenes;
      S.current = m.current;
      S.tokens = m.tokens || [];
      S.init = m.init || S.init;
      setImage(m.image);
      setFog(m.fog);
      clearLocalAreas();
      setAreas(m.areas);
      renderAll();
      break;
    case 'scenes':
      S.scenes = m.scenes;
      S.current = m.current;
      renderScenes();
      renderRoster();
      break;
    case 'fog':
      setFog(m.fog, true);
      break;
    case 'handout': {
      const sc = S.scenes.find((x) => x.id === m.id);
      if (sc) sc.handout = m.handout || undefined;
      if (m.id === S.current) refreshNotesFromSync();
      break;
    }
    case 'areas':
      setAreas(m.areas);
      break;
    case 'ruler':
      showRemoteRuler(m.by, m.who, m.a, m.c);
      break;
    case 'session':
      if (m.active) slideStartButton(() => setSession(true));
      else {
        setSession(false);
        clearSessionLog();
      }
      break;
    case 'tokens':
      S.tokens = m.tokens;
      if (m.init) S.init = m.init;
      renderTokens();
      renderRoster();
      renderInit();
      break;
    case 'init':
      S.init = m.init;
      renderTokens();
      renderInit();
      break;
    case 'moved': {
      const t = S.tokens.find((x) => x.id === m.id);
      if (!t) break;
      const from = `${letter(t.col)}${t.row + 1}`,
        to = `${letter(m.col)}${m.row + 1}`;
      t.col = m.col;
      t.row = m.row;
      addLog('Movimento', t.name, `${from} -> ${to}`);
      renderTokens();
      renderRoster();
      break;
    }
    case 'roll':
      addLog(
        'Dado',
        m.roll.who,
        `${m.roll.label ? m.roll.label + ': ' : ''}${m.roll.expr} = ${m.roll.total}${m.roll.secret ? ' (secreta)' : ''}`,
      );
      enqueueRoll(m.roll);
      break;
    case 'rollUpdate':
      updateRoll(m.roll);
      break;
    case 'rollReveal':
      addLog('Dado revelado', m.roll.who, `${m.roll.label ? m.roll.label + ': ' : ''}${m.roll.expr} = ${m.roll.total}`);
      if (S.master) {
        updateRoll(m.roll);
        toast(`Rolagem revelada aos jogadores: <span class="tot">${m.roll.total}</span>`);
      } else enqueueRoll(m.roll); // jogadores veem a rolagem agora: animação, aviso e histórico
      break;
    case 'chat':
      addChat(m.msg);
      break;
    case 'chatHistory':
      setChatHistory(m.msgs);
      break;
    case 'players':
      setPlayers(m.players);
      break;
    case 'handouts':
      setHandouts(m.handouts);
      break;
    case 'campaign':
      S.campaignId = m.id;
      S.userId = m.userId;
      onArchiveChanged();
      break;
    case 'archiveChanged':
      onArchiveChanged();
      break;
    case 'macros':
      setMacros(m.macros);
      break;
    case 'sheet':
      onSheet(m.id, m.sheet, m.name);
      break;
    case 'theme':
      document.documentElement.dataset.theme = m.theme;
      break;
    case 'settings':
      applySettings(m.settings);
      window.dispatchEvent(new Event(BOARD_READY_EVENT));
      break;
    case 'ping':
      showPing(m);
      break;
    case 'portalPrompt':
      void onPortalPrompt(m);
      break;
    case 'toast':
      toast(esc(m.msg));
      break;
    case 'error':
      void notice({ title: 'Algo deu errado', message: m.msg });
      break;
  }
}

/** conecta ao servidor (a sessão do login vai no cookie) e reconecta sozinho se cair */
export function connect(): void {
  const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
  const ws = new WebSocket(
    `${proto}${location.host}/ws?sala=${encodeURIComponent(sala)}&pid=${encodeURIComponent(pid)}`,
  );
  RT.ws = ws;
  ws.onclose = () => {
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 1500);
  };
  ws.onmessage = (e) => {
    onMessage(JSON.parse(e.data as string) as ServerMsg);
  };
}
