import type { Request, Response } from 'express';
import prisma from '../lib/prisma.js'; 
import { logger } from '../lib/logger.js';

// Listar empresas pendientes (no verificadas y no bloqueadas)
export const getPendingCompanies = async (_req: Request, res: Response): Promise<any> => {
  try {
    const companies = await prisma.empresa.findMany({
      where: {
        verificacion: false,
        usuario: { bloqueada: false }
      },
      include: { usuario: { select: { id: true, correo: true, telefono: true, bloqueada: true } } }
    });
    res.json(companies);
  } catch (error) {
  logger.error({ error }, '[getPendingCompanies]');
  res.status(500).json({ error: 'Error al obtener solicitudes' });
}
};

// Autorizar (Cambia verificacion a true en la tabla EMPRESA)
export const verifyCompany = async (req: Request, res: Response): Promise<any> => {
  const { id } = req.params;
  try {
    await prisma.empresa.update({
      where: { id_usuario: Number(id) },
      data: { verificacion: true }
    });
    res.json({ message: 'Empresa autorizada' });
 } catch (error) {
  logger.error({ error }, '[verifyCompany]');
  res.status(500).json({ error: 'Error al autorizar' });
}
};

// Listar empresas activas (verificadas y no bloqueadas)
export const getActiveCompanies = async (_req: Request, res: Response): Promise<any> => {
  try {
    const companies = await prisma.empresa.findMany({
      where: {
        verificacion: true,
        usuario: { bloqueada: false },
      },
      include: { usuario: { select: { id: true, correo: true, telefono: true, bloqueada: true } } },
    });
    res.json(companies);
  } catch (error) {
    logger.error({ error }, '[getActiveCompanies]');
    res.status(500).json({ error: 'Error al obtener empresas activas' });
  }
};

// Rechazar (Cambia bloqueada a true en la tabla USUARIO)
export const rejectCompany = async (req: Request, res: Response): Promise<any> => {
  const { id } = req.params;
  try {
    await prisma.usuario.update({
      where: { id: Number(id) },
      data: { bloqueada: true }
    });
    res.json({ message: 'Empresa rechazada y cuenta bloqueada' });
  } catch (error) {
  logger.error({ error }, '[rejectCompany]');
  res.status(500).json({ error: 'Error al rechazar' });
}
};