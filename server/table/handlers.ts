import { COND_OK, dimsOf, migrateCond } from '../../src/shared/constants';
import { toolOn } from '../../src/shared/settings';
import type { Area, ClientMsg, Portal, RollEntry, Scene, ServerMsg, Token } from '../../src/shared/types';
import { MAX_SCENE_IMG, MAX_SCENES, MAX_TOKEN_IMG, MAX_TOKENS } from '../core/config';
import { rollDice } from './dice';
import { clamp, clean, okColor, okImg } from '../core/validate';
import {
  broadcast,
  canControl,
  isMaster,
  send,
  sendInit,
  sendScene,
  sendScenes,
  sendTokens,
  syncVisibility,
} from './net';
import { type Client, type Room, type UndoAction, loadImage, save, sceneOf, sceneTokens, uid } from './room';
import { cancelReveal, scheduleReveal } from './reveal';
import { IMG, store } from '../core/store';
import { handleChat, handleHandout } from './social';
import { handleSheet } from './sheet';
import { handleMacros } from './macros';
import { recordSessionEnd } from '../campaigns/sessionLog';
import { sendSessionFeedback, sessionMailNotice, sessionParticipants } from '../email/sessionMail';

const tokSize = (t: Token) => t.size || 1;

const pushUndo = (r: Room, ws: Client, e: UndoAction) => {
  r.undo.push({ actor: ws.pidHash, ...e });
  if (r.undo.length > 80) r.undo.shift();
};

function removeInit(r: Room, id: string): void {
  const L = r.init.list,
    i = L.findIndex((e) => e.id === id);
  if (i < 0) return;
  L.splice(i, 1);
  if (r.init.turnId === id) r.init.turnId = L.length ? L[i % L.length].id : null;
  if (!L.length) {
    r.init.round = 1;
    r.init.started = false;
  }
}

/** Passa uma rodada: abate 1 de cada condição com duração e remove as que chegaram a zero. Devolve true se algo mudou. */
export function tickConds(r: Room): boolean {
  let changed = false;
  for (const sc of r.scenes)
    for (const t of sc.tokens) {
      if (!t.condT) continue;
      for (const c of Object.keys(t.condT)) {
        t.condT[c] -= 1;
        changed = true;
        if (t.condT[c] <= 0) {
          delete t.condT[c];
          t.conds = (t.conds || []).filter((x) => x !== c);
        }
      }
      if (!Object.keys(t.condT).length) delete t.condT;
      if (t.conds && !t.conds.length) delete t.conds;
    }
  return changed;
}

export async function handle(r: Room, ws: Client, m: ClientMsg): Promise<void> {
  const master = isMaster(ws);
  const { cols, rows } = dimsOf(sceneOf(r));
  const find = (id: string) => sceneTokens(r).find((t) => t.id === id);

  switch (m.type) {
    case 'sessionStart':
      if (!master) return;
      if (!r.sessionActive) {
        r.sessionStartedAt = Date.now();
        r.sessionUsers = new Set([...r.clients].map((c) => c.userId));
      }
      r.sessionActive = true;
      broadcast(r, { type: 'session', active: true });
      return;

    case 'sessionEnd':
      if (!master) return;
      if (r.sessionActive) {
        // o e-mail sai em todo encerramento, mesmo de sessão curta; lido antes do registro, que zera o início
        const secs = r.sessionStartedAt ? Math.round((Date.now() - r.sessionStartedAt) / 1000) : 0;
        void sendSessionFeedback(r.name, sessionParticipants(r), secs).then((result) => {
          const msg = sessionMailNotice(result);
          if (msg)
            r.clients.forEach((c) => {
              if (isMaster(c)) send(c, { type: 'toast', msg });
            });
        });
        void recordSessionEnd(r);
      }
      r.sessionUsers = undefined;
      r.sessionActive = false;
      r.tokens = [];
      r.undo = [];
      r.scenes.forEach((s) => {
        s.fog = [];
        s.tokens = [];
      });
      save(r);
      broadcast(r, { type: 'session', active: false });
      sendTokens(r);
      broadcast(r, { type: 'fog', fog: [] });
      return;

    // ---------- peões ----------
    case 'addToken': {
      const toks = sceneTokens(r);
      if (!master && toks.some((t) => t.owner === ws.pidHash))
        return send(ws, { type: 'error', msg: 'Você já possui um personagem neste cenário.' });
      if (toks.length >= MAX_TOKENS) return send(ws, { type: 'error', msg: 'Limite de personagens atingido.' });
      const id = uid();
      const t: Token = {
        id,
        gid: id,
        name: clean(m.name) || '?',
        color: okColor(m.color) ? m.color : '#e74c3c',
        col: clamp(m.col, 0, cols - 1),
        row: clamp(m.row, 0, rows - 1),
        size: 1,
        owner: ws.pidHash,
        ownerName: clean(ws.displayName) || 'Jogador',
        staged: true,
        by: ws.pidHash, // vai para a bandeja de quem criou; só aparece no mapa quando for enviado
      };
      if (okImg(m.img, MAX_TOKEN_IMG)) t.img = m.img;
      if (Number(m.hp) > 0) t.hp = t.maxHp = clamp(m.hp, 1, 9999);
      if (Number(m.pe) > 0) t.pe = t.maxPe = clamp(m.pe, 1, 9999);
      toks.push(t);
      sendTokens(r);
      save(r);
      return;
    }
    case 'placeToken': {
      const t = find(m.id);
      if (!t || !t.staged || t.by !== ws.pidHash) return;
      delete t.staged;
      delete t.by;
      t.col = clamp(m.col, 0, cols - tokSize(t));
      t.row = clamp(m.row, 0, rows - tokSize(t));
      sendTokens(r);
      save(r); // quem pode ver (área clara) recebe o peão; sob neblina só quem tem permissão
      return;
    }
    case 'moveToken': {
      const t = find(m.id);
      if (!t || t.staged || !canControl(ws, t)) return;
      const pc = t.col,
        pr = t.row;
      t.col = clamp(m.col, 0, cols - tokSize(t));
      t.row = clamp(m.row, 0, rows - tokSize(t));
      if (pc !== t.col || pr !== t.row) pushUndo(r, ws, { t: 'move', id: t.id, col: pc, row: pr });
      syncVisibility(r, t);
      save(r);
      const sc = sceneOf(r),
        z = tokSize(t),
        hit = (px: number, py: number, p: Portal) => p.col >= px && p.col < px + z && p.row >= py && p.row < py + z;
      const p = (sc.portals || []).find((q) => hit(t.col, t.row, q) && !hit(pc, pr, q));
      if (p)
        r.clients.forEach((c) => {
          if (isMaster(c)) send(c, { type: 'portalPrompt', portalId: p.id, tokenId: t.id });
        });
      return;
    }
    case 'editToken': {
      const t = find(m.id);
      if (!t || !canControl(ws, t)) return;
      if (m.name !== undefined) t.name = clean(m.name) || t.name;
      if (okColor(m.color)) t.color = m.color;
      if ('img' in m) {
        if (m.img === null) delete t.img;
        else if (okImg(m.img, MAX_TOKEN_IMG)) t.img = m.img;
      }
      if ('hp' in m) {
        pushUndo(r, ws, { t: 'hp', id: t.id, hp: t.hp, maxHp: t.maxHp });
        if (m.hp === null) {
          delete t.hp;
          delete t.maxHp;
        } else {
          t.hp = clamp(m.hp, -999, 9999);
          if (m.maxHp != null) t.maxHp = clamp(m.maxHp, 1, 9999);
          if (t.maxHp == null) t.maxHp = Math.max(1, t.hp);
        }
      }
      if ('pe' in m) {
        pushUndo(r, ws, { t: 'pe', id: t.id, pe: t.pe, maxPe: t.maxPe });
        if (m.pe === null) {
          delete t.pe;
          delete t.maxPe;
        } else {
          t.pe = clamp(m.pe, 0, 9999);
          if (m.maxPe != null) t.maxPe = clamp(m.maxPe, 1, 9999);
          if (t.maxPe == null) t.maxPe = Math.max(1, t.pe);
        }
      }
      if (Array.isArray(m.conds)) {
        t.conds = [...new Set((m.conds as unknown[]).map(migrateCond))]
          .filter((c) => (COND_OK as readonly string[]).includes(c))
          .slice(0, 6);
        // durações só valem para condições ativas; as já existentes continuam contando
        const next: Record<string, number> = {};
        for (const c of t.conds) {
          const n = Math.round(Number(m.condT?.[c] ?? t.condT?.[c]));
          if (master && m.condT && c in m.condT) {
            if (n >= 1) next[c] = Math.min(99, n);
          } else if (t.condT?.[c] && t.condT[c] >= 1) next[c] = t.condT[c];
        }
        if (Object.keys(next).length) t.condT = next;
        else delete t.condT;
      }
      if ('size' in m) {
        t.size = clamp(m.size, 1, 3) || 1;
        t.col = clamp(t.col, 0, cols - t.size);
        t.row = clamp(t.row, 0, rows - t.size);
      }
      sendTokens(r);
      save(r);
      return;
    }
    case 'hideToken': {
      if (!master) return;
      const t = find(m.id);
      if (!t) return;
      t.hidden = !!m.hidden;
      if (!t.hidden) delete t.hidden;
      sendTokens(r);
      save(r);
      return;
    }
    case 'freeToken': {
      if (!master) return;
      const t = find(m.id);
      if (!t) return;
      t.owner = null;
      t.ownerName = null;
      sendTokens(r);
      save(r);
      return;
    }
    case 'removeToken': {
      if (!master) return;
      const sc = sceneOf(r);
      sc.tokens = sc.tokens.filter((t) => t.id !== m.id);
      removeInit(r, m.id);
      sendTokens(r);
      save(r);
      return;
    }
    case 'undo': {
      for (let i = r.undo.length - 1; i >= 0; i--) {
        const u = r.undo[i];
        if (u.actor !== ws.pidHash) continue;
        r.undo.splice(i, 1);
        if (u.t === 'fog') {
          const sc = r.scenes.find((x) => x.id === u.sid);
          if (!sc) continue;
          sc.fog = u.fog;
          if (sc.id === r.current) {
            broadcast(r, { type: 'fog', fog: sc.fog });
            syncVisibility(r);
          }
          save(r);
          return;
        }
        const t = find(u.id);
        if (!t || !canControl(ws, t)) continue;
        if (u.t === 'move') {
          t.col = u.col;
          t.row = u.row;
          syncVisibility(r, t);
          save(r);
          return;
        }
        if (u.t === 'pe') {
          if (u.pe === undefined) {
            delete t.pe;
            delete t.maxPe;
          } else {
            t.pe = u.pe;
            t.maxPe = u.maxPe;
          }
          sendTokens(r);
          save(r);
          return;
        }
        if (u.t === 'hp') {
          if (u.hp === undefined) {
            delete t.hp;
            delete t.maxHp;
          } else {
            t.hp = u.hp;
            t.maxHp = u.maxHp;
          }
          sendTokens(r);
          save(r);
          return;
        }
      }
      return send(ws, { type: 'toast', msg: 'Nada para desfazer.' });
    }

    // ---------- dados e ping ----------
    case 'roll': {
      const res = rollDice(m.expr);
      if (!res) return send(ws, { type: 'error', msg: 'Expressão inválida. Exemplos: 1d20+5, 2d6+3, 2d20kh1' });
      const secret = !!m.secret && master;
      const entry: RollEntry = {
        id: uid(),
        who: clean(m.name) || 'Jogador',
        expr: String(m.expr).slice(0, 60),
        detail: res.detail,
        total: res.total,
        dice: res.dice,
        mod: res.mod,
        secret,
        ts: Date.now(),
      };
      const label = String(m.label ?? '')
        .trim()
        .slice(0, 30);
      if (label) entry.label = label;
      r.rolls.push(entry);
      if (r.rolls.length > 40) r.rolls.shift();
      r.clients.forEach((c) => {
        if (!secret || isMaster(c)) send(c, { type: 'roll', roll: entry });
      });
      return;
    }
    case 'revealRoll':
      if (master) scheduleReveal(r, String(m.id), Number(m.delay));
      return;
    case 'cancelReveal':
      if (master) cancelReveal(r, String(m.id));
      return;
    case 'ping': {
      const now = Date.now();
      if (now - (ws.lastPing || 0) < 400) return;
      ws.lastPing = now;
      const fx = Math.max(0, Math.min(1, Number(m.fx) || 0)),
        fy = Math.max(0, Math.min(1, Number(m.fy) || 0));
      broadcast(r, { type: 'ping', fx, fy, who: clean(m.name) || 'Jogador' });
      return;
    }

    // ---------- imagem e cenários (só mestre) ----------
    case 'setImage': {
      if (!master) return;
      if (!okImg(m.image, MAX_SCENE_IMG)) return send(ws, { type: 'error', msg: 'Imagem muito grande.' });
      r.images.set(r.current, m.image);
      broadcast(r, { type: 'image', id: r.current, image: m.image });
      try {
        await store.set(IMG(r.name, r.current), m.image);
      } catch (e) {
        console.error((e as Error).message);
        send(ws, { type: 'error', msg: 'Não consegui salvar a imagem (ela some se o servidor reiniciar).' });
      }
      return;
    }
    case 'clearImage': {
      if (!master) return;
      r.images.set(r.current, null);
      broadcast(r, { type: 'image', id: r.current, image: null });
      try {
        await store.set(IMG(r.name, r.current), '');
      } catch {
        /* sem imagem salva: nada a fazer */
      }
      return;
    }
    case 'addScene': {
      if (!master) return;
      if (r.scenes.length >= MAX_SCENES) return send(ws, { type: 'error', msg: 'Limite de cenários atingido.' });
      const s: Scene = { id: uid(), name: clean(m.name) || 'Cenário ' + (r.scenes.length + 1), fog: [], tokens: [] };
      if (r.settings?.map) {
        s.cols = r.settings.map.cols;
        s.rows = r.settings.map.rows;
      }
      r.scenes.push(s);
      r.current = s.id;
      r.images.clear();
      r.images.set(s.id, null);
      sendScene(r);
      save(r);
      return;
    }
    case 'renameScene': {
      if (!master) return;
      const s = r.scenes.find((x) => x.id === m.id);
      if (!s) return;
      s.name = clean(m.name) || s.name;
      sendScenes(r);
      save(r);
      return;
    }
    case 'deleteScene': {
      if (!master || r.scenes.length <= 1) return;
      const i = r.scenes.findIndex((s) => s.id === m.id);
      if (i < 0) return;
      r.scenes.splice(i, 1);
      for (const o of r.scenes)
        if (o.portals) {
          o.portals = o.portals.filter((p) => p.to !== m.id);
          if (!o.portals.length) delete o.portals;
        }
      try {
        await store.set(IMG(r.name, m.id), '');
      } catch {
        /* idem */
      }
      if (r.current === m.id) {
        r.current = r.scenes[Math.max(0, i - 1)].id;
        r.images.clear();
        await loadImage(r, r.current);
        sendScene(r);
      } else sendScenes(r);
      save(r);
      return;
    }
    case 'switchScene': {
      if (!master) return;
      const s = r.scenes.find((x) => x.id === m.id);
      if (!s || s.id === r.current) return;
      r.current = s.id;
      await loadImage(r, s.id);
      for (const k of [...r.images.keys()]) if (k !== r.current) r.images.delete(k);
      sendScene(r);
      save(r);
      return;
    }
    case 'setNotes': {
      if (!master) return;
      const s = r.scenes.find((x) => x.id === m.id);
      if (!s) return;
      s.notes = String(m.notes || '').slice(0, 16000);
      if (!s.notes) delete s.notes;
      save(r);
      return;
    }
    case 'setHandout': {
      if (!master) return;
      const s = r.scenes.find((x) => x.id === m.id);
      if (!s) return;
      s.handout = String(m.handout || '').slice(0, 8000);
      if (!s.handout) delete s.handout;
      save(r);
      broadcast(r, { type: 'handout', id: s.id, handout: s.handout || '' });
      return;
    }
    case 'importTokens': {
      if (!master) return;
      const src = r.scenes.find((s) => s.id === m.fromSceneId),
        dst = sceneOf(r);
      if (!src || src.id === dst.id) return;
      const wanted = Array.isArray(m.ids) && m.ids.length ? new Set(m.ids) : null;
      const picked = wanted ? src.tokens.filter((t) => wanted.has(t.id)) : [...src.tokens];
      if (!picked.length) return send(ws, { type: 'toast', msg: 'Nenhum personagem selecionado para trazer.' });
      const mode = (['duplicate', 'replace', 'move'] as const).includes(m.mode) ? m.mode : 'duplicate';
      // a mesma persona (gid) nunca aparece duas vezes no mesmo cenário
      for (const t of src.tokens) t.gid ||= t.id;
      for (const t of dst.tokens) t.gid ||= t.id;
      const cloneTok = (t: Token): Token => ({
        ...t,
        id: uid(),
        conds: Array.isArray(t.conds) ? [...t.conds] : undefined,
        condT: t.condT ? { ...t.condT } : undefined,
      });
      let added = 0,
        updated = 0,
        skipped = 0;
      const movedIds = new Set<string>();
      for (const t of picked) {
        const ex = dst.tokens.find((x) => x.gid === t.gid);
        if (ex) {
          if (mode === 'replace') {
            Object.assign(ex, { ...cloneTok(t), id: ex.id });
            updated++;
          } else skipped++;
          continue;
        }
        if (dst.tokens.length >= MAX_TOKENS) {
          skipped++;
          continue;
        }
        dst.tokens.push(mode === 'move' ? t : cloneTok(t));
        if (mode === 'move') movedIds.add(t.id);
        added++;
      }
      if (mode === 'move') src.tokens = src.tokens.filter((t) => !movedIds.has(t.id));
      sendTokens(r);
      save(r);
      const parts = [
        added && `${added} trazido(s)`,
        updated && `${updated} atualizado(s)`,
        skipped && `${skipped} já estava(m) neste cenário`,
      ].filter(Boolean);
      send(ws, { type: 'toast', msg: `${parts.join(' · ')} (de "${src.name}")` });
      return;
    }

    // ---------- áreas de efeito ----------
    case 'addArea': {
      if (!toolOn(r.settings, 'areas')) return;
      if (!r.sessionActive && !master) return;
      const sc = sceneOf(r),
        list = (sc.areas ||= []);
      if (!(['circle', 'cone', 'line', 'square'] as const).includes(m.shape)) return;
      const num = (v: unknown, lo: number, hi: number) =>
        Math.max(lo, Math.min(hi, Math.round(Number(v) * 100) / 100 || 0));
      const a: Area = {
        id: uid(),
        shape: m.shape,
        x: num(m.x, 0, cols),
        y: num(m.y, 0, rows),
        color: okColor(m.color) ? m.color : '#ff5c5c',
        owner: ws.pidHash,
        who: clean(m.who),
      };
      if (m.shape === 'square') {
        a.w = num(m.w, -cols, cols);
        a.h = num(m.h, -rows, rows);
        if (!a.w || !a.h) return;
      } else {
        a.len = num(m.len, 1, 30);
        if (!a.len) return;
        if (m.shape !== 'circle') a.a = num(m.a, -7, 7);
      }
      if (list.length >= 40) list.shift();
      if (m.ttl) {
        const n = Number(m.ttlSec),
          secs = Number.isFinite(n) && n > 0 ? Math.max(3, Math.min(120, Math.round(n))) : 8;
        a.exp = Date.now() + secs * 1000;
        a.ttl = secs;
        setTimeout(() => {
          const i = list.findIndex((x) => x.id === a.id);
          if (i >= 0) {
            list.splice(i, 1);
            if (sc.id === r.current) broadcast(r, { type: 'areas', areas: list });
          }
        }, secs * 1000);
      }
      list.push(a);
      broadcast(r, { type: 'areas', areas: list });
      if (!m.ttl) save(r);
      return;
    }
    case 'removeArea': {
      const sc = sceneOf(r),
        i = sc.areas ? sc.areas.findIndex((a) => a.id === m.id) : -1;
      if (!sc.areas || i < 0) return;
      if (!master && sc.areas[i].owner !== ws.pidHash) return; // jogador só apaga as suas
      sc.areas.splice(i, 1);
      broadcast(r, { type: 'areas', areas: sc.areas });
      save(r);
      return;
    }
    case 'ruler': {
      // régua "Para todos": só retransmite (nada é guardado)
      if (!toolOn(r.settings, 'ruler')) return;
      if (!r.sessionActive && !master) return;
      const pt = (p: unknown) => {
        const q = p as { col?: number; row?: number } | null;
        return q && Number.isFinite(q.col) && Number.isFinite(q.row)
          ? { col: clamp(q.col, 0, cols - 1), row: clamp(q.row, 0, rows - 1) }
          : null;
      };
      const a = pt(m.a),
        c = pt(m.c);
      const out: ServerMsg = {
        type: 'ruler',
        by: ws.pidHash,
        who: clean(ws.displayName) || 'Jogador',
        a: a && c ? a : null,
        ...(a && c ? { c } : {}),
      };
      r.clients.forEach((cl) => {
        if (cl !== ws) send(cl, out);
      });
      return;
    }
    // ---------- portais entre cenários ----------
    case 'addPortal': {
      if (!master) return;
      const sc = sceneOf(r),
        dst = r.scenes.find((x) => x.id === m.to);
      if (!dst || dst.id === sc.id) return send(ws, { type: 'toast', msg: 'Escolha outro cenário como destino.' });
      const list = (sc.portals ||= []),
        d = dimsOf(dst);
      if (list.length >= 30) return send(ws, { type: 'toast', msg: 'Limite de 30 portais por cenário.' });
      const col = clamp(m.col, 0, cols - 1),
        row = clamp(m.row, 0, rows - 1);
      const portal: Portal = {
        id: uid(),
        name: clean(m.name) || `Para ${dst.name}`,
        col,
        row,
        to: dst.id,
        tc: clamp(m.tc, 0, d.cols - 1),
        tr: clamp(m.tr, 0, d.rows - 1),
      };
      const i = list.findIndex((p) => p.col === col && p.row === row);
      if (i >= 0) list[i] = portal;
      else list.push(portal);
      sendScenes(r);
      save(r);
      return;
    }
    case 'delPortal': {
      if (!master) return;
      const sc = sceneOf(r);
      if (!sc.portals) return;
      sc.portals = sc.portals.filter((p) => p.id !== m.id);
      if (!sc.portals.length) delete sc.portals;
      sendScenes(r);
      save(r);
      return;
    }
    case 'usePortal': {
      if (!master) return;
      const sc = sceneOf(r),
        p = (sc.portals || []).find((q) => q.id === m.portalId),
        dst = p && r.scenes.find((x) => x.id === p.to);
      const t = find(m.tokenId);
      if (!p || !dst || !t || t.staged) return;
      const who = m.group ? sc.tokens.filter((x) => !x.staged && (x.owner || x.id === t.id)) : [t];
      if (!who.some((x) => x.id === t.id)) who.unshift(t);
      for (const x of dst.tokens) x.gid ||= x.id;
      const dd = dimsOf(dst),
        taken = new Set<string>(dst.tokens.map((x) => `${x.col},${x.row}`));
      // casa de chegada livre mais próxima (em espiral simples)
      const spot = (z: number): { col: number; row: number } => {
        for (let d = 0; d < 8; d++)
          for (let dx = -d; dx <= d; dx++)
            for (let dy = -d; dy <= d; dy++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
              const c = p.tc + dx,
                rr = p.tr + dy;
              if (c < 0 || rr < 0 || c > dd.cols - z || rr > dd.rows - z || taken.has(`${c},${rr}`)) continue;
              return { col: c, row: rr };
            }
        return { col: clamp(p.tc, 0, dd.cols - z), row: clamp(p.tr, 0, dd.rows - z) };
      };
      let moved = 0;
      for (const x of who) {
        x.gid ||= x.id;
        const ex = dst.tokens.find((y) => y.gid === x.gid);
        sc.tokens = sc.tokens.filter((y) => y.id !== x.id);
        if (ex) {
          const s2 = spot(tokSize(ex));
          ex.col = s2.col;
          ex.row = s2.row;
          taken.add(`${s2.col},${s2.row}`);
          moved++;
          continue;
        }
        if (dst.tokens.length >= MAX_TOKENS) {
          sc.tokens.push(x);
          continue;
        }
        const s2 = spot(tokSize(x));
        x.col = s2.col;
        x.row = s2.row;
        taken.add(`${s2.col},${s2.row}`);
        dst.tokens.push(x);
        moved++;
      }
      r.undo = r.undo.filter((u) => u.t !== 'move');
      r.current = dst.id;
      await loadImage(r, dst.id);
      for (const k of [...r.images.keys()]) if (k !== r.current) r.images.delete(k);
      sendScene(r);
      save(r);
      send(ws, { type: 'toast', msg: `${moved} personagem(ns) levado(s) para "${dst.name}".` });
      return;
    }
    case 'clearAreas': {
      const sc = sceneOf(r);
      if (!sc.areas) return;
      sc.areas = sc.areas.filter((a) => !master && a.owner !== ws.pidHash); // mestre limpa tudo; jogador só as suas
      broadcast(r, { type: 'areas', areas: sc.areas });
      save(r);
      return;
    }

    // ---------- neblina ----------
    case 'fog': {
      if (!toolOn(r.settings, 'fog')) return;
      if (!master || !Array.isArray(m.cells)) return;
      const sc = sceneOf(r);
      pushUndo(r, ws, { t: 'fog', sid: r.current, fog: [...sc.fog] });
      const set = new Set(sc.fog);
      for (const c of m.cells.slice(0, cols * rows)) {
        const i = clamp(c, 0, cols * rows - 1);
        if (m.hidden) set.add(i);
        else set.delete(i);
      }
      sc.fog = [...set];
      broadcast(r, { type: 'fog', fog: sc.fog });
      syncVisibility(r);
      save(r);
      return;
    }
    case 'fogAll': {
      if (!toolOn(r.settings, 'fog')) return;
      if (!master) return;
      const sc = sceneOf(r);
      pushUndo(r, ws, { t: 'fog', sid: r.current, fog: [...sc.fog] });
      sc.fog = m.hidden ? Array.from({ length: cols * rows }, (_, i) => i) : [];
      broadcast(r, { type: 'fog', fog: sc.fog });
      syncVisibility(r);
      save(r);
      return;
    }

    case 'chat':
      handleChat(r, ws, m);
      return;
    case 'handoutSave':
    case 'handoutDelete':
      handleHandout(r, ws, m);
      return;
    case 'macrosSave':
      handleMacros(r, ws, m);
      return;
    case 'sheetGet':
    case 'sheetSave':
      handleSheet(r, ws, m);
      return;

    // ---------- iniciativa (só mestre) ----------
    case 'initAdd': {
      if (!master || !find(m.id)) return;
      const v = Number(m.v);
      if (!Number.isFinite(v)) return;
      const L = r.init.list,
        e = L.find((x) => x.id === m.id);
      if (e) e.v = v;
      else L.push({ id: m.id, v });
      L.sort((a, b) => b.v - a.v);
      if (!r.init.started || !r.init.turnId || !L.some((x) => x.id === r.init.turnId)) r.init.turnId = L[0].id;
      sendInit(r);
      save(r);
      return;
    }
    case 'initRemove':
      if (!master) return;
      removeInit(r, m.id);
      sendInit(r);
      save(r);
      return;
    case 'initNext': {
      if (!master) return;
      const L = r.init.list;
      if (!L.length) return;
      const i = L.findIndex((e) => e.id === r.init.turnId),
        n = (i + 1) % L.length;
      const newRound = i >= 0 && n === 0;
      if (newRound) r.init.round++;
      r.init.started = true;
      r.init.turnId = L[n].id;
      sendInit(r);
      if (newRound && tickConds(r)) sendTokens(r);
      save(r);
      return;
    }
    case 'initClear':
      if (!master) return;
      r.init = { list: [], turnId: null, round: 1, started: false };
      sendInit(r);
      save(r);
      return;
  }
}
