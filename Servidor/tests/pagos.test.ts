import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import prisma from '../src/lib/prisma.js';
import * as pasarela from '../src/services/externos/pagos.simulado.js';
import {
  TARJETA_APROBADA,
  TARJETA_RECHAZADA,
  TARJETA_SIN_SERVICIO,
  api,
  comprar,
  crearCliente,
  crearCompraAprobada,
  crearEmpresa,
  crearFestival,
  datosTarjeta,
  stockDe,
} from './datos.js';

// Se observan las llamadas a la pasarela sin cambiar lo que hace, salvo donde un
// test simula que falla la devolución.
const espiarCobros = () => vi.spyOn(pasarela, 'chargePayment');
const espiarDevoluciones = () => vi.spyOn(pasarela, 'refundPayment');

describe('compra de abonos', () => {
  it('aprobada: crea las entradas y descuenta el stock', async () => {
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival({ stock: 10 });

    const res = await comprar(cliente.token, idAbono, { cantidad: 3 });

    expect(res.status).toBe(201);
    const compra = await prisma.compra.findFirstOrThrow({ include: { entrada: true } });
    expect(compra).toMatchObject({ estado: 'APROBADA', cantidad: 3, cardlast4: '4242' });
    expect(compra.id_transaccion).toBeTruthy();
    expect(Number(compra.compra_total)).toBe(150);
    expect(new Set(compra.entrada.map((e) => e.codigo_qr)).size).toBe(3);
    expect(await stockDe(idAbono)).toBe(7);
  });

  it.each([
    ['rechazada', TARJETA_RECHAZADA, 402],
    ['con la pasarela caída', TARJETA_SIN_SERVICIO, 503],
  ])('%s: devuelve el stock y no crea entradas', async (_caso, tarjeta, status) => {
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival({ stock: 10 });

    const res = await comprar(cliente.token, idAbono, { cantidad: 2, tarjeta });

    expect(res.status).toBe(status);
    const compra = await prisma.compra.findFirstOrThrow({ include: { entrada: true } });
    expect(compra.estado).toBe('RECHAZADA');
    expect(compra.entrada).toHaveLength(0);
    expect(await stockDe(idAbono)).toBe(10);
  });

  it('sin stock suficiente: no cobra ni crea la compra', async () => {
    const cobros = espiarCobros();
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival({ stock: 1 });

    const res = await comprar(cliente.token, idAbono, { cantidad: 2 });

    expect(res.status).toBe(409);
    expect(cobros).not.toHaveBeenCalled();
    expect(await prisma.compra.count()).toBe(0);
    expect(await stockDe(idAbono)).toBe(1);
  });

  it.each(['BORRADOR', 'CANCELADO', 'FINALIZADO'] as const)(
    'de un festival en %s: no cobra',
    async (estado) => {
      const cobros = espiarCobros();
      const cliente = await crearCliente();
      const { idAbono } = await crearFestival({ estado });

      expect((await comprar(cliente.token, idAbono)).status).toBe(409);
      expect(cobros).not.toHaveBeenCalled();
    }
  );

  it('dos a la vez de la última entrada: un solo cobro y stock 0', async () => {
    const cobros = espiarCobros();
    const [ana, luis] = await Promise.all([crearCliente(), crearCliente()]);
    const { idAbono } = await crearFestival({ stock: 1 });

    const respuestas = await Promise.all([
      comprar(ana.token, idAbono),
      comprar(luis.token, idAbono),
    ]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(cobros).toHaveBeenCalledTimes(1);
    expect(await prisma.entrada.count()).toBe(1);
    expect(await stockDe(idAbono)).toBe(0);
  });

  it('no cuenta como venta las compras pendientes ni las rechazadas', async () => {
    const empresa = await crearEmpresa();
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival({ idEmpresa: empresa.id });
    await crearCompraAprobada(cliente.id, idAbono);
    await prisma.compra.createMany({
      data: (['PENDIENTE', 'RECHAZADA'] as const).map((estado) => ({
        id_cliente: cliente.id,
        id_tipo_abono: idAbono,
        fecha: new Date(),
        cantidad: 4,
        compra_total: 200,
        estado,
      })),
    });

    const auth = [empresa.token, { type: 'bearer' }] as const;
    const ventas = await api.get('/api/festivales/ventas').auth(...auth);
    const propios = await api.get('/api/festivales/propios').auth(...auth);

    expect(ventas.body.resumenGlobal).toMatchObject({
      totalAbonosVendidos: 1,
      totalBruto: 50,
      totalRecaudado: 50,
      totalReembolsado: 0,
    });
    expect(propios.body[0].entradas_vendidas).toBe(1);
  });
});

// Un trigger hace fallar de verdad la creación de entradas, sin simular Prisma.
describe('fallo al confirmar una compra ya cobrada', () => {
  beforeEach(async () => {
    await prisma.$executeRaw`
      CREATE OR REPLACE FUNCTION test_fallar() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'fallo provocado por el test'; END $$`;
    await prisma.$executeRaw`
      CREATE TRIGGER test_fallar_entrada BEFORE INSERT ON entrada
      FOR EACH ROW EXECUTE FUNCTION test_fallar()`;
  });

  afterEach(async () => {
    await prisma.$executeRaw`DROP TRIGGER IF EXISTS test_fallar_entrada ON entrada`;
    await prisma.$executeRaw`DROP FUNCTION IF EXISTS test_fallar()`;
  });

  it('devuelve el cobro y libera el stock', async () => {
    const devoluciones = espiarDevoluciones();
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival({ stock: 5 });

    const res = await comprar(cliente.token, idAbono);

    expect(res.status).toBe(500);
    const compra = await prisma.compra.findFirstOrThrow();
    expect(compra.estado).toBe('RECHAZADA');
    expect(devoluciones).toHaveBeenCalledExactlyOnceWith(compra.id_transaccion);
    expect(await stockDe(idAbono)).toBe(5);
  });

  it('si tampoco se puede devolver, deja la compra pendiente con su transacción', async () => {
    espiarDevoluciones().mockRejectedValue(new Error('pasarela caída'));
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival({ stock: 5 });

    const res = await comprar(cliente.token, idAbono);

    expect(res.status).toBe(500);
    const compra = await prisma.compra.findFirstOrThrow();
    expect(compra.estado).toBe('PENDIENTE');
    expect(compra.id_transaccion).toBeTruthy();
    expect(await stockDe(idAbono)).toBe(4);
  });
});

describe('devolución', () => {
  const preparar = async () => {
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival({ estado: 'CANCELADO', stock: 8 });
    const compra = await crearCompraAprobada(cliente.id, idAbono, 2);
    const devolver = () =>
      api
        .post(`/api/abonos/${compra.id_compra}/devolucion`)
        .auth(cliente.token, { type: 'bearer' });
    const estado = async () =>
      (await prisma.compra.findUniqueOrThrow({ where: { id_compra: compra.id_compra } })).estado;
    return { idAbono, devolver, estado };
  };

  it('dos a la vez de la misma compra: un solo reembolso', async () => {
    const devoluciones = espiarDevoluciones();
    const { idAbono, devolver, estado } = await preparar();

    const respuestas = await Promise.all([devolver(), devolver()]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(devoluciones).toHaveBeenCalledTimes(1);
    expect(await estado()).toBe('REEMBOLSADA');
    expect(await stockDe(idAbono)).toBe(10);
  });

  it('si falla la pasarela, la compra queda como estaba y se puede reintentar', async () => {
    espiarDevoluciones().mockRejectedValueOnce(new Error('pasarela caída'));
    const { idAbono, devolver, estado } = await preparar();

    expect((await devolver()).status).toBe(502);
    expect(await estado()).toBe('APROBADA');
    expect(await stockDe(idAbono)).toBe(8);

    expect((await devolver()).status).toBe(200);
  });
});

describe('recarga de saldo', () => {
  const preparar = async () => {
    const cliente = await crearCliente();
    const { idAbono } = await crearFestival();
    const compra = await crearCompraAprobada(cliente.id, idAbono);
    const entrada = compra.entrada[0]!;
    const recargar = (token = cliente.token, tarjeta = TARJETA_APROBADA) =>
      api
        .post(`/api/entradas/qr/${entrada.codigo_qr}/recargas`)
        .auth(token, { type: 'bearer' })
        .send({ monto: 20, ...datosTarjeta(tarjeta) });
    const saldo = async () =>
      Number(
        (await prisma.entrada.findUniqueOrThrow({ where: { id_entrada: entrada.id_entrada } })).saldo
      );
    return { entrada, recargar, saldo };
  };

  it('correcta: suma el saldo', async () => {
    const { recargar, saldo } = await preparar();
    const res = await recargar();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ saldo: 20, recargado: 20, cardlast4: '4242' });
    expect(await saldo()).toBe(20);
  });

  it('rechazada: no cambia el saldo', async () => {
    const { recargar, saldo } = await preparar();
    expect((await recargar(undefined, TARJETA_RECHAZADA)).status).toBe(402);
    expect(await saldo()).toBe(0);
  });

  it('en la entrada de otro cliente: 403 y no cobra', async () => {
    const cobros = espiarCobros();
    const { recargar, saldo } = await preparar();
    const otro = await crearCliente();
    expect((await recargar(otro.token)).status).toBe(403);
    expect(cobros).not.toHaveBeenCalled();
    expect(await saldo()).toBe(0);
  });

  it('si no se puede guardar el saldo, devuelve el cobro', async () => {
    const devoluciones = espiarDevoluciones();
    const { entrada, recargar, saldo } = await preparar();
    // La columna admite hasta 99999999.99, así que sumar 20 falla de verdad.
    const maximo = 99_999_999;
    await prisma.entrada.update({
      where: { id_entrada: entrada.id_entrada },
      data: { saldo: maximo },
    });

    expect((await recargar()).status).toBe(500);
    expect(devoluciones).toHaveBeenCalledTimes(1);
    expect(await saldo()).toBe(maximo);
  });
});
