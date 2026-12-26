import { PrismaClient } from '@prisma/client';

/** instância única do Prisma, compartilhada por auth, campanhas e WebSocket */
export const prisma = new PrismaClient();
