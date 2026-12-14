import path from 'node:path';

export const UP_URL = process.env.UPSTASH_REDIS_REST_URL;
export const UP_TOK = process.env.UPSTASH_REDIS_REST_TOKEN;
export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
export const PORT = Number(process.env.PORT) || 3000;
export const DIST_DIR = path.join(process.cwd(), 'dist');

export const MAX_ROOMS = 50;
export const MAX_SCENES = 10;
export const MAX_TOKENS = 60;
export const MAX_SCENE_IMG = 900_000;
export const MAX_TOKEN_IMG = 20_000;
