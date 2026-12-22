import { afterAll, afterEach, beforeEach, vi } from 'vitest';
import prisma from '../src/lib/prisma.js';
import { comprobarBaseDeTest } from './seguro.js';

beforeEach(async () => {
  comprobarBaseDeTest(process.env.DATABASE_URL);
  await prisma.$executeRaw`TRUNCATE usuario, artista, festival, abono, compra, entrada RESTART IDENTITY CASCADE`;
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});
