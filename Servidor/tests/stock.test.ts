import { describe, expect, it } from 'vitest';
import prisma from '../src/lib/prisma.js';
import {
  TARJETA_RECHAZADA,
  api,
  comprar,
  crearCliente,
  crearEmpresa,
  crearFestival,
} from './datos.js';

// Festival de 100 de aforo con 10 abonos a la venta, y lo que ve su empresa.
const preparar = async () => {
  const empresa = await crearEmpresa();
  const cliente = await crearCliente();
  const { id_festival, idAbono } = await crearFestival({ idEmpresa: empresa.id, stock: 10 });
  const auth = [empresa.token, { type: 'bearer' }] as const;

  const informe = async () => {
    const res = await api.get('/api/festivales/ventas').auth(...auth);
    const { stockNeto, stockBruto } = res.body.festivales[0].abonos[0];
    return { stockNeto, stockBruto };
  };
  const vendidas = async () => {
    const res = await api.get('/api/festivales/propios').auth(...auth);
    const { entradas_vendidas, stock_total } = res.body[0];
    return `${entradas_vendidas} / ${stock_total}`;
  };
  const cambiarStock = (stock: number) =>
    api.patch(`/api/abonos/${idAbono}`).auth(...auth).send({ stock });
  const crearTipo = (stock: number) =>
    api
      .post(`/api/festivales/${id_festival}/abonos`)
      .auth(...auth)
      .send({ tipo_abono: 'VIP', precio: 90, stock });

  return { cliente, id_festival, idAbono, informe, vendidas, cambiarStock, crearTipo };
};

describe('unidades vendidas y restantes', () => {
  it('tras una compra', async () => {
    const { cliente, idAbono, informe, vendidas } = await preparar();
    await comprar(cliente.token, idAbono, { cantidad: 3 }).expect(201);

    expect(await informe()).toEqual({ stockNeto: '3/7', stockBruto: '3/7' });
    expect(await vendidas()).toBe('3 / 10');
  });

  it('tras una devolución', async () => {
    const { cliente, id_festival, idAbono, informe, vendidas } = await preparar();
    await comprar(cliente.token, idAbono, { cantidad: 1 }).expect(201);
    const { body } = await comprar(cliente.token, idAbono, { cantidad: 3 }).expect(201);
    await prisma.festival.update({ where: { id_festival }, data: { estado: 'CANCELADO' } });
    await api
      .post(`/api/abonos/${body.compra.id_compra}/devolucion`)
      .auth(cliente.token, { type: 'bearer' })
      .expect(200);

    expect(await informe()).toEqual({ stockNeto: '1/9', stockBruto: '4/6' });
    expect(await vendidas()).toBe('1 / 10');
  });

  it('tras una compra rechazada', async () => {
    const { cliente, idAbono, informe, vendidas } = await preparar();
    await comprar(cliente.token, idAbono, { cantidad: 3, tarjeta: TARJETA_RECHAZADA }).expect(402);

    expect(await informe()).toEqual({ stockNeto: '0/10', stockBruto: '0/10' });
    expect(await vendidas()).toBe('0 / 10');
  });

  it('una compra en curso cuenta en el total, pero no como vendida', async () => {
    const { cliente, idAbono, vendidas } = await preparar();
    await prisma.abono.update({ where: { id_tipo_abono: idAbono }, data: { stock: 8 } });
    await prisma.compra.create({
      data: {
        id_cliente: cliente.id,
        id_tipo_abono: idAbono,
        fecha: new Date(),
        cantidad: 2,
        compra_total: 100,
        estado: 'PENDIENTE',
      },
    });

    expect(await vendidas()).toBe('0 / 10');
  });
});

describe('límite de aforo', () => {
  it('cuenta las entradas ya vendidas al cambiar el stock', async () => {
    const { cliente, idAbono, cambiarStock } = await preparar();
    await comprar(cliente.token, idAbono, { cantidad: 3 }).expect(201);

    expect((await cambiarStock(98)).status).toBe(409);
    expect((await cambiarStock(97)).status).toBe(200);
  });

  it('cuenta las entradas ya vendidas al crear otro tipo de abono', async () => {
    const { cliente, idAbono, crearTipo } = await preparar();
    await comprar(cliente.token, idAbono, { cantidad: 3 }).expect(201);

    expect((await crearTipo(91)).status).toBe(409);
    expect((await crearTipo(90)).status).toBe(201);
  });
});
