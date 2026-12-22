import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js'; // Asegúrate de que esta ruta a tu cliente de Prisma sea correcta
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { logger } from '../lib/logger.js';

// ==========================================
// ESQUEMAS DE VALIDACIÓN (ZOD)
// ==========================================
const clientSchema = z.object({
  correo: z.string().email('Correo inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
  telefono: z.string().optional(),
  nombre: z.string().min(1, 'El nombre es obligatorio'),
  apellidos: z.string().min(1, 'Los apellidos son obligatorios'),
  dni: z.string().min(9, 'DNI inválido'),
  fecha_nac: z.string().refine((dateString) => {
    const age = (new Date().getTime() - new Date(dateString).getTime()) / (365.25 * 24 * 60 * 60 * 1000);
    return age >= 18;
  }, 'Debes ser mayor de edad')
});

const companySchema = z.object({
  correo: z.string().email('Correo inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
  telefono: z.string().optional(),
  cif: z.string().min(9, 'CIF inválido'),
  razon_social: z.string().min(1, 'La razón social es obligatoria'),
  domicilio: z.string().min(1, 'El domicilio es obligatorio'),
  persona_contacto: z.string().min(1, 'La persona de contacto es obligatoria'),
});

// ==========================================
// CONTROLADORES DE REGISTRO
// ==========================================

export const registerClient = async (req: Request, res: Response): Promise<any> => {
  try {
    const data = clientSchema.parse(req.body);
    const hashedPassword = await bcrypt.hash(data.password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const nuevoUsuario = await tx.usuario.create({
        data: {
          correo: data.correo,
          contrasenia: hashedPassword,
          rol: 'CLIENTE',
          telefono: data.telefono ?? null,
        }
      });

      const nuevoCliente = await tx.cliente.create({
        data: {
          id_usuario: nuevoUsuario.id,
          nombre: data.nombre,
          apellidos: data.apellidos,
          dni: data.dni,
          fecha_nac: new Date(data.fecha_nac),
        }
      });
      return { usuario: nuevoUsuario, cliente: nuevoCliente };
    });

    res.status(201).json({ message: 'Cliente registrado con éxito', id: result.usuario.id });
  } catch (error: any) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.flatten().fieldErrors });
    if (error.code === 'P2002') return res.status(400).json({ error: 'El correo o DNI ya existen' });
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

export const registerCompany = async (req: Request, res: Response): Promise<any> => {
  try {
    const data = companySchema.parse(req.body);
    const hashedPassword = await bcrypt.hash(data.password, 10);

    await prisma.$transaction(async (tx) => {
      const nuevoUsuario = await tx.usuario.create({
        data: {
          correo: data.correo,
          contrasenia: hashedPassword,
          rol: 'EMPRESA',
          telefono: data.telefono ?? null,
        }
      });

      await tx.empresa.create({
        data: {
          id_usuario: nuevoUsuario.id,
          cif: data.cif,
          razon_social: data.razon_social,
          domicilio: data.domicilio,
          persona_contacto: data.persona_contacto,
          verificacion: false
        }
      });
    });

    res.status(201).json({ message: 'Solicitud de empresa enviada. Pendiente de verificación.' });
  } catch (error: any) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.flatten().fieldErrors });
    if (error.code === 'P2002') return res.status(400).json({ error: 'El correo o CIF ya existen' });
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ==========================================
// CONTROLADOR DE LOGIN
// ==========================================

// Se compara contra este hash cuando el correo no existe, para que la respuesta
// tarde lo mismo que con una contraseña incorrecta.
const HASH_SIN_USUARIO = bcrypt.hashSync('sin-usuario', 10);

export const login = async (req: Request, res: Response): Promise<any> => {
  const { correo, password } = req.body ?? {};

  if (typeof correo !== 'string' || typeof password !== 'string' || !correo || !password) {
    return res.status(400).json({ error: 'Correo y contraseña son obligatorios' });
  }

  try {
    const user = await prisma.usuario.findUnique({ 
      where: { correo },
      include: { cliente: true, empresa: true } 
    });

    // Misma respuesta si falla el correo o la contraseña, para no revelar qué
    // cuentas existen.
    const validPassword = await bcrypt.compare(password, user?.contrasenia ?? HASH_SIN_USUARIO);
    if (!user || !validPassword) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
    }

    // El bloqueo solo se comunica a quien conoce la contraseña
    if (user.bloqueada) {
      return res.status(403).json({ error: 'Acceso denegado: Tu cuenta está bloqueada o ha sido rechazada.' });
    }
    

    // Nombre a mostrar
    let nombreMostrar = 'Admin';
    if (user.rol === 'CLIENTE') nombreMostrar = user.cliente?.nombre || 'Cliente';
    if (user.rol === 'EMPRESA') nombreMostrar = user.empresa?.razon_social || 'Empresa';

    // El token solo identifica la cuenta. El resto se consulta en cada petición.
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET!, { expiresIn: '8h' });

    res.json({
      token,
      nombre: nombreMostrar,
      rol: user.rol,
      correo: user.correo,
      validada: user.rol === 'EMPRESA' ? (user.empresa?.verificacion ?? false) : true,
    });

  } catch (error) {
    logger.error({ error }, '[login] Error al iniciar sesión');
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};