import { describe, expect, it } from 'vitest';
import prisma from '../src/lib/prisma.js';
import {
  PASSWORD,
  api,
  crearAdmin,
  crearCliente,
  crearEmpresa,
  crearFestival,
} from './datos.js';

const login = (correo: string, password: string) =>
  api.post('/api/auth/login').send({ correo, password });

describe('inicio de sesión', () => {
  it('devuelve un token que sirve para autenticarse', async () => {
    const cliente = await crearCliente();

    const res = await login(cliente.correo, PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ rol: 'CLIENTE', correo: cliente.correo });

    const perfil = await api.get('/api/usuarios/me').auth(res.body.token, { type: 'bearer' });
    expect(perfil.status).toBe(200);
    expect(perfil.body.correo).toBe(cliente.correo);
  });

  it('responde igual si el correo no existe o la contraseña es incorrecta', async () => {
    const cliente = await crearCliente();

    const sinCuenta = await login('nadie@prueba.test', PASSWORD);
    const malaClave = await login(cliente.correo, 'incorrecta');

    expect(sinCuenta.status).toBe(401);
    expect(malaClave.status).toBe(401);
    expect(sinCuenta.body).toEqual(malaClave.body);
  });

  it.each([{}, { correo: 'a@prueba.test' }, { password: 'x' }, { correo: 1, password: 2 }])(
    'rechaza datos ausentes o no válidos: %j',
    async (datos) => {
      const res = await api.post('/api/auth/login').send(datos);
      expect(res.status).toBe(400);
    }
  );

  it('solo avisa del bloqueo si la contraseña es correcta', async () => {
    const cliente = await crearCliente();
    await prisma.usuario.update({ where: { id: cliente.id }, data: { bloqueada: true } });

    expect((await login(cliente.correo, PASSWORD)).status).toBe(403);
    expect((await login(cliente.correo, 'incorrecta')).status).toBe(401);
  });
});

describe('control de acceso', () => {
  it('exige un token', async () => {
    expect((await api.get('/api/abonos/historico')).status).toBe(401);
  });

  it('rechaza un rol que no corresponde', async () => {
    const cliente = await crearCliente();
    const res = await api
      .get('/api/admin/pending-companies')
      .auth(cliente.token, { type: 'bearer' });
    expect(res.status).toBe(403);
  });

  it('corta el acceso a una cuenta bloqueada aunque su token siga siendo válido', async () => {
    const cliente = await crearCliente();
    const pedir = () => api.get('/api/abonos/historico').auth(cliente.token, { type: 'bearer' });

    expect((await pedir()).status).toBe(200);
    await prisma.usuario.update({ where: { id: cliente.id }, data: { bloqueada: true } });
    expect((await pedir()).status).toBe(403);
  });

  it('rechaza el token de una cuenta que ya no existe', async () => {
    const cliente = await crearCliente();
    await prisma.usuario.delete({ where: { id: cliente.id } });

    const res = await api.get('/api/usuarios/me').auth(cliente.token, { type: 'bearer' });
    expect(res.status).toBe(401);
  });

  it('deja trabajar a una empresa recién verificada con el mismo token', async () => {
    const admin = await crearAdmin();
    const empresa = await crearEmpresa({ verificacion: false });
    const pedir = () =>
      api.get('/api/festivales/propios').auth(empresa.token, { type: 'bearer' });

    expect((await pedir()).status).toBe(403);
    await api
      .patch(`/api/admin/verify-company/${empresa.id}`)
      .auth(admin.token, { type: 'bearer' })
      .expect(200);
    expect((await pedir()).status).toBe(200);
  });
});

describe('administración', () => {
  it('nunca devuelve contraseñas', async () => {
    const admin = await crearAdmin();
    const pendiente = await crearEmpresa({ verificacion: false });
    const activa = await crearEmpresa();

    const llamadas = [
      ['get', '/api/admin/pending-companies', pendiente.correo],
      ['get', '/api/admin/active-companies', activa.correo],
      ['patch', `/api/admin/verify-company/${pendiente.id}`, ''],
      ['patch', `/api/admin/reject-company/${activa.id}`, ''],
    ] as const;

    for (const [metodo, ruta, esperado] of llamadas) {
      const res = await api[metodo](ruta).auth(admin.token, { type: 'bearer' });
      expect(res.status).toBe(200);
      expect(res.text).toContain(esperado);
      expect(res.text).not.toContain('contrasenia');
      expect(res.text).not.toContain(activa.contrasenia);
    }
  });
});

describe('permisos entre empresas', () => {
  it('no deja modificar el festival de otra empresa', async () => {
    const festival = await crearFestival();
    const otra = await crearEmpresa();
    const auth = [otra.token, { type: 'bearer' }] as const;

    const respuestas = [
      await api.patch(`/api/festivales/${festival.id_festival}`).auth(...auth).send({ nombre: 'Robado' }),
      await api.put(`/api/festivales/${festival.id_festival}/cancelar`).auth(...auth),
      await api.patch(`/api/abonos/${festival.idAbono}`).auth(...auth).send({ precio: 1 }),
      await api.delete(`/api/abonos/${festival.idAbono}`).auth(...auth),
    ];
    expect(respuestas.map((r) => r.status)).toEqual([403, 403, 403, 403]);

    const guardado = await prisma.festival.findUniqueOrThrow({
      where: { id_festival: festival.id_festival },
      include: { abono: true },
    });
    expect(guardado.nombre).toBe(festival.nombre);
    expect(guardado.estado).toBe('ACTIVO');
    expect(Number(guardado.abono[0]!.precio)).toBe(50);
  });
});
