import type { Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { logger } from '../lib/logger.js';

// ── Obtener perfil ──────────────────────────────────────────────
export const getMyProfile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = req.usuario?.id;
    if (!userId) return res.status(401).json({ error: 'No autenticado' });

    const user = await prisma.usuario.findUnique({
      where: { id: userId },
      include: { cliente: true, empresa: true }
    });

    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    const esCliente = user.rol === 'CLIENTE';

    res.json({
      correo:    user.correo,
      telefono:  user.telefono,
      nombre:    esCliente ? user.cliente?.nombre          : user.empresa?.razon_social,
      apellidos: esCliente ? user.cliente?.apellidos       : user.empresa?.persona_contacto,
      validada:  req.usuario?.validada,
    });
  } catch (error) {
    logger.error({ error }, '[getMyProfile]');
    res.status(500).json({ error: 'Error al obtener el perfil' });
  }
};

// ── Editar perfil ───────────────────────────────────────────────
export const updateMyProfile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = req.usuario?.id;
    const rol    = req.usuario?.rol;
    if (!userId) return res.status(401).json({ error: 'No autenticado' });

    const { nombre, apellidos, telefono } = req.body;

    if (!nombre?.trim() && !apellidos?.trim() && !telefono?.trim()) {
      return res.status(400).json({ error: 'No hay datos para actualizar' });
    }

    // Teléfono vive en la tabla usuario
    if (telefono?.trim()) {
      await prisma.usuario.update({
        where: { id: userId },
        data:  { telefono: telefono.trim() }
      });
    }

    // Nombre/apellidos según rol — clave corregida a id_usuario
    if (rol === 'CLIENTE') {
      await prisma.cliente.update({
        where: { id_usuario: userId },          // ✅ coincide con el schema
        data: {
          ...(nombre?.trim()    && { nombre:    nombre.trim() }),
          ...(apellidos?.trim() && { apellidos: apellidos.trim() }),
        }
      });
    } else if (rol === 'EMPRESA') {
      await prisma.empresa.update({
        where: { id_usuario: userId },          // ✅ coincide con el schema
        data: {
          ...(nombre?.trim()    && { razon_social:     nombre.trim() }),
          ...(apellidos?.trim() && { persona_contacto: apellidos.trim() }),
        }
      });
    }

    res.json({ message: 'Perfil actualizado correctamente' });
  } catch (error) {
    logger.error({ error }, '[updateMyProfile]');
    res.status(500).json({ error: 'Error al actualizar el perfil' });
  }
};

// ── Dar de baja ─────────────────────────────────────────────────
export const deactivateAccount = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = req.usuario?.id;
    if (!userId) return res.status(401).json({ error: 'No autenticado' });

    await prisma.usuario.update({
      where: { id: userId },
      data:  { bloqueada: true }
    });

    res.json({ message: 'Cuenta desactivada correctamente' });
  } catch (error) {
    logger.error({ error }, '[deactivateAccount]');
    res.status(500).json({ error: 'Error al procesar la baja' });
  }
};