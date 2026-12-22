import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { logger } from '../src/lib/logger.js';

const prisma = new PrismaClient();

// Fecha a N días de hoy, para que los datos de prueba no caduquen.
const enDias = (dias: number, hora: number, minuto = 0): Date => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  fecha.setHours(hora, minuto, 0, 0);
  return fecha;
};

async function main() {
  // ── ADMIN ──────────────────────────────────────────────────────────────────
  const admin = await prisma.usuario.upsert({
    where: { correo: 'administrador@fest.io' },
    update: {},
    create: {
      correo: 'administrador@fest.io',
      contrasenia: await bcrypt.hash('admin1234', 10),
      telefono: '000000000',
      rol: 'ADMIN',
    },
  });

  logger.info({ correo: admin.correo }, '✔ Admin creado');

  // ── EMPRESA ────────────────────────────────────────────────────────────────
  const empresaUser = await prisma.usuario.upsert({
    where: { correo: 'empresa@festio.com' },
    update: {},
    create: {
      correo: 'empresa@festio.com',
      contrasenia: await bcrypt.hash('empresa1234', 10),
      rol: 'EMPRESA',
      telefono: '611111111',
    },
  });

  await prisma.empresa.upsert({
    where: { id_usuario: empresaUser.id },
    update: {},
    create: {
      id_usuario: empresaUser.id,
      cif: 'B99999999',
      razon_social: 'FestIO Concerts S.L.',
      domicilio: 'Calle Mayor 1, Madrid',
      persona_contacto: 'Carlos García',
      verificacion: true,
    },
  });

  logger.info({ correo: empresaUser.correo }, '✔ Empresa creada');

  // ── CLIENTE ────────────────────────────────────────────────────────────────
  const clienteUser = await prisma.usuario.upsert({
    where: { correo: 'cliente@festio.com' },
    update: {},
    create: {
      correo: 'cliente@festio.com',
      contrasenia: await bcrypt.hash('cliente1234', 10),
      rol: 'CLIENTE',
    },
  });

  await prisma.cliente.upsert({
    where: { id_usuario: clienteUser.id },
    update: {},
    create: {
      id_usuario: clienteUser.id,
      nombre: 'Ana',
      apellidos: 'Martínez López',
      dni: '99999999Z',
      fecha_nac: new Date('1995-06-15'),
    },
  });

  logger.info({ correo: clienteUser.correo }, '✔ Cliente creado');

  const idEmpresa = empresaUser.id;
  const idCliente = clienteUser.id;

  // ── LIMPIEZA PREVIA ────────────────────────────────────────────────────────
  // compra no tiene ON DELETE CASCADE desde abono, hay que borrar en orden:
  // entradas → compras (por abono) → festivales (cascada a abonos)
  const festivalesExistentes = await prisma.festival.findMany({
    where: { id_empresa: idEmpresa },
    include: { abono: true },
  });

  const abonoIds = festivalesExistentes.flatMap((festival) =>
    festival.abono.map((abono) => abono.id_tipo_abono)
  );

  if (abonoIds.length > 0) {
    const comprasIds = (
      await prisma.compra.findMany({
        where: {
          id_tipo_abono: {
            in: abonoIds,
          },
        },
        select: {
          id_compra: true,
        },
      })
    ).map((compra) => compra.id_compra);

    if (comprasIds.length > 0) {
      await prisma.entrada.deleteMany({
        where: {
          id_compra: {
            in: comprasIds,
          },
        },
      });

      await prisma.compra.deleteMany({
        where: {
          id_compra: {
            in: comprasIds,
          },
        },
      });
    }
  }

  await prisma.festival.deleteMany({
    where: {
      id_empresa: idEmpresa,
    },
  });

  logger.info('✔ Limpieza previa completada');

  // ── FESTIVAL 1: ACTIVO ─────────────────────────────────────────────────────
  const festActivo = await prisma.festival.create({
    data: {
      id_empresa: idEmpresa,
      nombre: 'Rock en el Parque',
      descripcion: 'Festival de rock al aire libre',
      ubicacion: 'Parque del Retiro, Madrid',
      aforo: 500,
      estado: 'ACTIVO',
      fecha_ini: enDias(60, 18),
      fecha_fin: enDias(62, 23, 59),
    },
  });

  const abonoGenActivo = await prisma.abono.create({
    data: {
      id_festival: festActivo.id_festival,
      tipo_abono: 'General',
      descripcion: 'Acceso completo al festival',
      precio: 50.0,
      stock: 394, // quedan 394 de 400
    },
  });

  const abonoVIPActivo = await prisma.abono.create({
    data: {
      id_festival: festActivo.id_festival,
      tipo_abono: 'VIP',
      descripcion: 'Acceso VIP con zona reservada',
      precio: 120.0,
      stock: 97, // quedan 97 de 100
    },
  });

  // General: 3 compras APROBADAS (6 abonos en total)
  for (const [i, { cantidad, total }] of [
    { cantidad: 2, total: 100.0 },
    { cantidad: 3, total: 150.0 },
    { cantidad: 1, total: 50.0 },
  ].entries()) {
    const compra = await prisma.compra.create({
      data: {
        id_cliente: idCliente,
        id_tipo_abono: abonoGenActivo.id_tipo_abono,
        fecha: new Date(),
        cantidad,
        compra_total: total,
        estado: 'APROBADA',
        id_transaccion: `TXN-ACT-GEN-${i + 1}`,
        cardlast4: '1234',
      },
    });

    for (let j = 0; j < cantidad; j += 1) {
      await prisma.entrada.create({
        data: {
          id_compra: compra.id_compra,
          codigo_qr: `QR-ACT-GEN-${i + 1}-${j + 1}`,
        },
      });
    }
  }

  // VIP: 2 compras APROBADAS (3 abonos en total)
  for (const [i, { cantidad, total }] of [
    { cantidad: 2, total: 240.0 },
    { cantidad: 1, total: 120.0 },
  ].entries()) {
    const compra = await prisma.compra.create({
      data: {
        id_cliente: idCliente,
        id_tipo_abono: abonoVIPActivo.id_tipo_abono,
        fecha: new Date(),
        cantidad,
        compra_total: total,
        estado: 'APROBADA',
        id_transaccion: `TXN-ACT-VIP-${i + 1}`,
        cardlast4: '1234',
      },
    });

    for (let j = 0; j < cantidad; j += 1) {
      await prisma.entrada.create({
        data: {
          id_compra: compra.id_compra,
          codigo_qr: `QR-ACT-VIP-${i + 1}-${j + 1}`,
        },
      });
    }
  }

  logger.info({ festival: festActivo.nombre }, '✔ Festival ACTIVO creado');

  // ── FESTIVAL 2: FINALIZADO ─────────────────────────────────────────────────
  const festFinalizado = await prisma.festival.create({
    data: {
      id_empresa: idEmpresa,
      nombre: 'Jazz Night Barcelona',
      descripcion: 'Noche de jazz en el Born',
      ubicacion: 'Palau de la Música, Barcelona',
      aforo: 1200,
      estado: 'FINALIZADO',
      fecha_ini: enDias(-70, 20),
      fecha_fin: enDias(-70, 23, 59),
    },
  });

  const abonoFinalizado = await prisma.abono.create({
    data: {
      id_festival: festFinalizado.id_festival,
      tipo_abono: 'Entrada Única',
      descripcion: 'Acceso a la jornada completa',
      precio: 35.0,
      stock: 1184, // quedan 1184 de 1200
    },
  });

  // 3 compras APROBADAS (16 abonos en total)
  for (const [i, { cantidad, total }] of [
    { cantidad: 4, total: 140.0 },
    { cantidad: 10, total: 350.0 },
    { cantidad: 2, total: 70.0 },
  ].entries()) {
    const compra = await prisma.compra.create({
      data: {
        id_cliente: idCliente,
        id_tipo_abono: abonoFinalizado.id_tipo_abono,
        fecha: new Date(),
        cantidad,
        compra_total: total,
        estado: 'APROBADA',
        id_transaccion: `TXN-FIN-${i + 1}`,
        cardlast4: '5678',
      },
    });

    for (let j = 0; j < cantidad; j += 1) {
      await prisma.entrada.create({
        data: {
          id_compra: compra.id_compra,
          codigo_qr: `QR-FIN-${i + 1}-${j + 1}`,
        },
      });
    }
  }

  logger.info({ festival: festFinalizado.nombre }, '✔ Festival FINALIZADO creado');

  // ── FESTIVAL 3: CANCELADO (con reembolsos) ─────────────────────────────────
  const festCancelado = await prisma.festival.create({
    data: {
      id_empresa: idEmpresa,
      nombre: 'Metal Fest Sevilla',
      descripcion: 'El mayor festival de metal del sur',
      ubicacion: 'Estadio Olímpico, Sevilla',
      aforo: 8000,
      estado: 'CANCELADO',
      fecha_ini: enDias(95, 16),
      fecha_fin: enDias(97, 23, 59),
    },
  });

  const abonoGenCancelado = await prisma.abono.create({
    data: {
      id_festival: festCancelado.id_festival,
      tipo_abono: 'General',
      descripcion: 'Acceso completo al festival',
      precio: 60.0,
      stock: 97, // quedan 97 de 100: las reembolsadas vuelven al stock
    },
  });

  const abonoVIPCancelado = await prisma.abono.create({
    data: {
      id_festival: festCancelado.id_festival,
      tipo_abono: 'VIP',
      descripcion: 'Acceso VIP premium',
      precio: 150.0,
      stock: 28, // quedan 28 de 30
    },
  });

  // General APROBADAS: 3 abonos, 180 € recaudados
  for (const [i, { cantidad, total }] of [
    { cantidad: 2, total: 120.0 },
    { cantidad: 1, total: 60.0 },
  ].entries()) {
    const compra = await prisma.compra.create({
      data: {
        id_cliente: idCliente,
        id_tipo_abono: abonoGenCancelado.id_tipo_abono,
        fecha: new Date(),
        cantidad,
        compra_total: total,
        estado: 'APROBADA',
        id_transaccion: `TXN-CAN-GEN-APR-${i + 1}`,
        cardlast4: '9999',
      },
    });

    for (let j = 0; j < cantidad; j += 1) {
      await prisma.entrada.create({
        data: {
          id_compra: compra.id_compra,
          codigo_qr: `QR-CAN-GEN-APR-${i + 1}-${j + 1}`,
        },
      });
    }
  }

  // General REEMBOLSADAS: 5 abonos, 300 € reembolsados (sin entradas)
  for (const [i, { cantidad, total }] of [
    { cantidad: 3, total: 180.0 },
    { cantidad: 2, total: 120.0 },
  ].entries()) {
    await prisma.compra.create({
      data: {
        id_cliente: idCliente,
        id_tipo_abono: abonoGenCancelado.id_tipo_abono,
        fecha: new Date(),
        cantidad,
        compra_total: total,
        estado: 'REEMBOLSADA',
        id_transaccion: `TXN-CAN-GEN-REM-${i + 1}`,
        cardlast4: '9999',
      },
    });
  }

  // VIP APROBADAS: 2 abonos, 300 € recaudados
  const compraVIPApr = await prisma.compra.create({
    data: {
      id_cliente: idCliente,
      id_tipo_abono: abonoVIPCancelado.id_tipo_abono,
      fecha: new Date(),
      cantidad: 2,
      compra_total: 300.0,
      estado: 'APROBADA',
      id_transaccion: 'TXN-CAN-VIP-APR-1',
      cardlast4: '9999',
    },
  });

  for (let j = 0; j < 2; j += 1) {
    await prisma.entrada.create({
      data: {
        id_compra: compraVIPApr.id_compra,
        codigo_qr: `QR-CAN-VIP-APR-1-${j + 1}`,
      },
    });
  }

  // VIP REEMBOLSADAS: 4 abonos, 600 € reembolsados (sin entradas)
  await prisma.compra.create({
    data: {
      id_cliente: idCliente,
      id_tipo_abono: abonoVIPCancelado.id_tipo_abono,
      fecha: new Date(),
      cantidad: 4,
      compra_total: 600.0,
      estado: 'REEMBOLSADA',
      id_transaccion: 'TXN-CAN-VIP-REM-1',
      cardlast4: '9999',
    },
  });

  logger.info({ festival: festCancelado.nombre }, '✔ Festival CANCELADO creado');

  // ── FESTIVAL 4: BORRADOR (no debe aparecer en /ventas) ─────────────────────
  await prisma.festival.create({
    data: {
      id_empresa: idEmpresa,
      nombre: 'Festival Borrador (invisible en ventas)',
      ubicacion: 'TBD',
      aforo: 500,
      estado: 'BORRADOR',
      fecha_ini: enDias(230, 10),
      fecha_fin: enDias(231, 23, 59),
    },
  });

  logger.info('✔ Festival BORRADOR creado, no debe aparecer en /ventas');

  // ── FESTIVALES 5 Y 6: ACTIVOS SIN VENTAS ───────────────────────────────────
  await prisma.festival.create({
    data: {
      id_empresa: idEmpresa,
      nombre: 'Indie Costa Valencia',
      descripcion: 'Música indie junto al mar',
      ubicacion: 'Marina de Valencia',
      aforo: 2000,
      estado: 'ACTIVO',
      fecha_ini: enDias(120, 18),
      fecha_fin: enDias(121, 23, 59),
      abono: {
        create: { tipo_abono: 'General', descripcion: 'Acceso completo al festival', precio: 45.0, stock: 1500 },
      },
    },
  });

  await prisma.festival.create({
    data: {
      id_empresa: idEmpresa,
      nombre: 'Electro Norte Bilbao',
      descripcion: 'Dos noches de música electrónica',
      ubicacion: 'Bilbao Exhibition Centre, Barakaldo',
      aforo: 3000,
      estado: 'ACTIVO',
      fecha_ini: enDias(180, 20),
      fecha_fin: enDias(181, 23, 59),
      abono: {
        create: { tipo_abono: 'General', descripcion: 'Acceso a las dos noches', precio: 70.0, stock: 2500 },
      },
    },
  });

  logger.info('✔ Festivales ACTIVOS sin ventas creados');

  // ── RESUMEN ESPERADO ───────────────────────────────────────────────────────
  logger.info(
    `
📊 Datos esperados en GET /festivales/ventas:

Rock en el Parque (ACTIVO):
  General  → vendidos: 6  | recaudado: 300 €  | stock: 6/394
  VIP      → vendidos: 3  | recaudado: 360 €  | stock: 3/97
  Total    → 9 abonos | 660 € | ocupación: 1.8%

Jazz Night Barcelona (FINALIZADO):
  Entrada Única → vendidos: 16 | recaudado: 560 € | stock: 16/1184
  Total         → 16 abonos | 560 € | ocupación: 1.33%

Metal Fest Sevilla (CANCELADO):
  General → vendidos: 3 | recaudado: 180 € | reembolsados: 5 | reembolsado: 300 €
            stockNeto: 3/97 | stockBruto: 8/92
  VIP     → vendidos: 2 | recaudado: 300 € | reembolsados: 4 | reembolsado: 600 €
            stockNeto: 2/28 | stockBruto: 6/24
  Total   → bruto: 1380 € | reembolsado: 900 € | recaudado neto: 480 €

Indie Costa Valencia y Electro Norte Bilbao (ACTIVOS): sin ventas

TOTAL GLOBAL → bruto: 2600 € | reembolsado: 900 € | recaudado: 1700 €
`
  );
}

main()
  .catch((error) => {
    logger.error({ error }, '[seed] Error ejecutando seed');
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });