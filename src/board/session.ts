import { $, esc, toast } from './dom';
import { RT, S, sala, send } from './state';

/** relatório da sessão: cada evento vira uma linha no painel e entra no CSV */
export function addLog(type: string, actor: string, detail: string): void {
  if (!RT.sessionActive) return;
  const entry = { time: new Date().toLocaleTimeString('pt-BR'), type, actor, detail };
  RT.sessionLog.push(entry);
  const el = document.createElement('div'); el.className = 'le';
  el.innerHTML = `<small>${entry.time} · ${esc(entry.type)}</small><b>${esc(entry.actor)}</b>: ${esc(entry.detail)}`;
  const list = $('logList');
  list.appendChild(el); list.scrollTop = list.scrollHeight;
}

export function clearSessionLog(): void {
  RT.sessionLog = [];
  $('dlog').innerHTML = ''; $('logList').innerHTML = '';
}

export function initSession(): void {
  $('sessionBtn').onclick = () => {
    if (!RT.sessionActive) {
      if (!S.master) return toast('Aguardando o Mestre iniciar a sessão.');
      send({ type: 'sessionStart' });
      const badge = document.getElementById('roomBadge');
      if (badge) badge.innerHTML = `Partida: <b>${esc(sala)}</b>`;
      return;
    }
    if (!S.master) return toast('Somente o Mestre pode finalizar a sessão.');
    $('endSummary').textContent = `${RT.sessionLog.length} evento(s) registrado(s) nesta sessão.`;
    const ok = $<HTMLButtonElement>('confirmEnd'); ok.disabled = true; ok.style.opacity = '.5';
    $('endModal').classList.add('open');
  };
  $('cancelEnd').onclick = () => $('endModal').classList.remove('open');
  $('dlCsv').onclick = () => {
    const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = ['Hora;Tipo;Personagem/Jogador;Detalhe', ...RT.sessionLog.map(e => [e.time, e.type, e.actor, e.detail].map(q).join(';'))];
    const blob = new Blob(['﻿' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `relatorio-sessao-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(a.href);
    const ok = $<HTMLButtonElement>('confirmEnd'); ok.disabled = false; ok.style.opacity = '1';
  };
  $('confirmEnd').onclick = () => { send({ type: 'sessionEnd' }); $('endModal').classList.remove('open'); };
  $('logBtn').onclick = () => $('logPanel').classList.toggle('open');
  $('logX').onclick = () => $('logPanel').classList.remove('open');
}
