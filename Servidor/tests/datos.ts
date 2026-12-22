import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import type { EstadoFestival } from '@prisma/client';
import app from '../src/app.js';
import prisma from '../src/lib/prisma.js';

export const api = request(app);

export const PASSWORD = 'secreta1234';
// Coste bajo para que los tests sean rápidos. bcrypt lee el coste del propio hash.
const HASH = bcrypt.hashSync(PASSWORD, 4);

export const TARJETA_APROBADA = '4242424242424242';
export const TARJETA_RECHAZADA = '4000000000000002';
export const TARJETA_SIN_SERVICIO = '4000000000000119';

const DIA_MS = 24 * 60 * 60 * 1000;
export const enDias = (dias: number): Date => new Date(Date.now() + dias * DIA_MS);

let secuencia = 0;
const siguiente = (): number => (secuencia += 1);

const firmar = (id: number): string => jwt.sign({ id }, process.env.JWT_SECRET!);

export const crearAdmin = async () => {
  const usuario = await prisma.usuario.create({
    data: { correo: `admin${siguiente()}@prueba.test`, contrasenia: HASH, rol: 'ADMIN' },
  });
  return { ...usuario, token: firmar(usuario.id) };
};

export const crearCliente = async () => {
  const n = siguiente();
  const usuario = await prisma.usuario.create({
    data: {
      correo: `cliente${n}@prueba.test`,
      contrasenia: HASH,
      rol: 'CLIENTE',
      cliente: {
        create: {
          nombre: 'Eva',
          apellidos: 'Prueba',
          dni: `DNI${n}`,
          fecha_nac: new Date('1990-01-01'),
        },
      },
    },
  });
  return { ...usuario, token: firmar(usuario.id) };
};

export const crearEmpresa = async ({ verificacion = true } = {}) => {
  const n = siguiente();
  const usuario = await prisma.usuario.create({
    data: {
      correo: `empresa${n}@prueba.test`,
      contrasenia: HASH,
      rol: 'EMPRESA',
      empresa: {
        create: {
          cif: `CIF${n}`,
          razon_social: 'Prueba S.L.',
          domicilio: 'Calle Prueba 1',
          persona_contacto: 'Eva Prueba',
          verificacion,
        },
      },
    },
  });
  return { ...usuario, token: firmar(usuario.id) };
};

// Festival con un único tipo de abono de 50 €.
export const crearFestival = async ({
  estado = 'ACTIVO',
  stock = 10,
  idEmpresa,
}: { estado?: EstadoFestival; stock?: number; idEmpresa?: number } = {}) => {
  const festival = await prisma.festival.create({
    data: {
      id_empresa: idEmpresa ?? (await crearEmpresa()).id,
      nombre: 'Festival de prueba',
      ubicacion: 'Valladolid',
      aforo: 100,
      estado,
      fecha_ini: enDias(30),
      fecha_fin: enDias(32),
      abono: { create: { tipo_abono: 'General', precio: 50, stock } },
    },
    include: { abono: true },
  });
  const abono = festival.abono[0]!;
  return { ...festival, idAbono: abono.id_tipo_abono };
};

// Compra ya aprobada, con sus entradas, sin pasar por la pasarela.
export const crearCompraAprobada = async (
  idCliente: number,
  idAbono: number,
  cantidad = 1
) => {
  const transaccion = `TXN-PRUEBA-${siguiente()}`;
  return prisma.compra.create({
    data: {
      id_cliente: idCliente,
      id_tipo_abono: idAbono,
      fecha: new Date(),
      cantidad,
      compra_total: 50 * cantidad,
      estado: 'APROBADA',
      id_transaccion: transaccion,
      cardlast4: '4242',
      entrada: {
        create: Array.from({ length: cantidad }, (_, i) => ({
          codigo_qr: `${transaccion}-${i + 1}`,
        })),
      },
    },
    include: { entrada: true },
  });
};

export const datosTarjeta = (numero = TARJETA_APROBADA) => ({
  cardHolder: 'Eva Prueba',
  cardNumber: Buffer.from(numero).toString('base64'),
  expiryDate: '12/30',
  cvv: Buffer.from('123').toString('base64'),
});

export const comprar = (
  token: string,
  idAbono: number,
  { cantidad = 1, tarjeta = TARJETA_APROBADA } = {}
) =>
  api
    .post('/api/abonos')
    .auth(token, { type: 'bearer' })
    .send({ id_tipo_abono: idAbono, cantidad, ...datosTarjeta(tarjeta) });

export const stockDe = async (idAbono: number): Promise<number> =>
  (await prisma.abono.findUniqueOrThrow({ where: { id_tipo_abono: idAbono } })).stock;
