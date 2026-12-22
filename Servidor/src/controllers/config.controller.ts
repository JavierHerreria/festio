import type { Request, Response } from 'express';
import { obtenerModoApiExterna } from '../lib/env.js';

export const obtenerConfig = (_req: Request, res: Response): void => {
  res.status(200).json({ pagos_simulados: obtenerModoApiExterna() === 'simulada' });
};
