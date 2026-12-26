import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, UP_TOK, UP_URL } from './config';

/** Armazenamento chave→texto: Upstash Redis (se configurado) ou arquivos em DATA_DIR. */
export interface Store {
  kind: 'upstash' | 'arquivo';
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
}

const fileOf = (k: string) => path.join(DATA_DIR, k.replace(/[^\w.-]/g, '_') + '.json');

function upstash(url: string, token: string): Store {
  const cmd = async (c: string[]): Promise<string | null> => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      body: JSON.stringify(c),
    });
    if (!r.ok) throw new Error('Upstash HTTP ' + r.status);
    return ((await r.json()) as { result: string | null }).result;
  };
  return {
    kind: 'upstash',
    async get(k) {
      return (await cmd(['GET', k])) ?? null;
    },
    async set(k, v) {
      await cmd(['SET', k, v]);
    },
    async del(k) {
      await cmd(['DEL', k]);
    },
  };
}

const files: Store = {
  kind: 'arquivo',
  async get(k) {
    try {
      return await fs.promises.readFile(fileOf(k), 'utf8');
    } catch {
      return null;
    }
  },
  async set(k, v) {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });
    await fs.promises.writeFile(fileOf(k), v);
  },
  async del(k) {
    try {
      await fs.promises.unlink(fileOf(k));
    } catch {
      /* já não existia */
    }
  },
};

export const store: Store = UP_URL && UP_TOK ? upstash(UP_URL, UP_TOK) : files;

export const KEY = (room: string) => `rpg:v1:${room}`;
export const IMG = (room: string, sceneId: string) => `rpg:v1:${room}:img:${sceneId}`;
