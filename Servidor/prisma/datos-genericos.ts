/**
 * Script de datos genéricos.
 *
 * Carga 100 filas en cada tabla, respetando FKs y constraints unique.
 * Asume base de datos vacía.
 *
 * Ejecutar con:
 *   node --no-warnings --import tsx prisma/datos-genericos.ts
 */

import { PrismaClient, type EstadoCompra, type EstadoFestival } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { callMusicApi } from '../src/services/musicApiService.js';

const prisma = new PrismaClient();

const N = 100;

// ── Helpers ─────────────────────────────────────────────────────────────────
const pad = (n: number, w = 3) => String(n).padStart(w, '0');
const pick = <T>(arr: T[], i: number) => arr[i % arr.length]!;

const NOMBRES = [
  'Lucas', 'Martina', 'Hugo', 'Lucía', 'Mateo', 'Sofía', 'Daniel', 'Valeria',
  'Pablo', 'Emma', 'Álvaro', 'Carla', 'Adrián', 'Daniela', 'David', 'Vega',
  'Diego', 'Alba', 'Marcos', 'Julia', 'Iván', 'Noa', 'Javier', 'Paula',
  'Mario', 'Olivia', 'Sergio', 'Sara', 'Nicolás', 'Marina',
];
const APELLIDOS = [
  'García', 'Rodríguez', 'González', 'Fernández', 'López', 'Martínez', 'Sánchez',
  'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz', 'Hernández', 'Díaz', 'Moreno',
  'Muñoz', 'Álvarez', 'Romero', 'Alonso', 'Gutiérrez',
];
const CIUDADES = [
  'Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Zaragoza', 'Málaga', 'Murcia',
  'Bilbao', 'Granada', 'Salamanca', 'Vigo', 'Gijón', 'Córdoba', 'Valladolid',
  'Alicante',
];
const GENEROS_MUSICA = [
  'rock', 'pop', 'indie', 'electronic', 'hip-hop', 'jazz', 'metal', 'reggaeton',
  'folk', 'punk', 'techno', 'house', 'flamenco', 'r&b', 'classical',
];
const TIPOS_ABONO = ['General', 'VIP', 'Premium', 'Early Bird', 'Día único'];

const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';
const dniFor = (n: number) => {
  const num = 10_000_000 + n;
  return `${num}${LETRAS_DNI[num % 23]}`;
};
const cifFor = (n: number) => `B${String(10_000_000 + n).padStart(8, '0')}`;

const ESTADOS_FESTIVAL: EstadoFestival[] = ['BORRADOR', 'ACTIVO', 'CANCELADO', 'FINALIZADO'];
const ESTADOS_COMPRA: EstadoCompra[] = ['APROBADA', 'APROBADA', 'APROBADA', 'RECHAZADA', 'REEMBOLSADA'];

async function main() {
  console.log('⏳ Cargando datos genéricos...');

  // ── ADMIN ─────────────────────────────────────────────────────────────────
  const admin = await prisma.usuario.create({
    data: {
      correo: 'admin@fest.io',
      contrasenia: await bcrypt.hash('admin1234', 10),
      rol: 'ADMIN',
      telefono: '600000000',
    },
  });
  console.log(`✔ Admin creado (id=${admin.id})`);

  // ── EMPRESAS (100) ────────────────────────────────────────────────────────
  // La empresa #0 es la fija: empresa@demo.com / empresa1234
  const empresaIds: number[] = [];
  for (let i = 0; i < N; i += 1) {
    const esDemo = i === 0;
    const correo = esDemo ? 'empresa@demo.com' : `empresa${pad(i)}@empresas.fest.io`;
    const password = esDemo ? 'empresa1234' : `empresa${pad(i)}`;

    const u = await prisma.usuario.create({
      data: {
        correo,
        contrasenia: await bcrypt.hash(password, 10),
        rol: 'EMPRESA',
        telefono: `61${String(1_000_0000 + i).padStart(8, '0')}`,
      },
    });
    await prisma.empresa.create({
      data: {
        id_usuario: u.id,
        cif: esDemo ? 'B12345678' : cifFor(i + 1),
        razon_social: esDemo
          ? 'Festivales Demo S.L.'
          : `${pick(['Eventos', 'Promotora', 'Productora', 'Música', 'Festivales'], i)} ${pick(APELLIDOS, i)} S.L.`,
        domicilio: `Calle ${pick(APELLIDOS, i + 3)} ${i + 1}, ${pick(CIUDADES, i)}`,
        persona_contacto: `${pick(NOMBRES, i + 5)} ${pick(APELLIDOS, i + 7)}`,
        verificacion: i % 3 !== 0,
      },
    });
    empresaIds.push(u.id);
  }
  console.log(`✔ ${N} empresas creadas`);

  // ── CLIENTES (100) ────────────────────────────────────────────────────────
  // El cliente #0 es el fijo: cliente@demo.com / cliente1234
  const clienteIds: number[] = [];
  for (let i = 0; i < N; i += 1) {
    const esDemo = i === 0;
    const correo = esDemo ? 'cliente@demo.com' : `cliente${pad(i)}@clientes.fest.io`;
    const password = esDemo ? 'cliente1234' : `cliente${pad(i)}`;

    const u = await prisma.usuario.create({
      data: {
        correo,
        contrasenia: await bcrypt.hash(password, 10),
        rol: 'CLIENTE',
        telefono: `62${String(2_000_0000 + i).padStart(8, '0')}`,
      },
    });
    const year = 1970 + (i % 35);
    const month = ((i % 12) + 1);
    const day = ((i % 27) + 1);
    await prisma.cliente.create({
      data: {
        id_usuario: u.id,
        nombre: esDemo ? 'Cliente' : pick(NOMBRES, i),
        apellidos: esDemo ? 'Demo' : `${pick(APELLIDOS, i)} ${pick(APELLIDOS, i + 1)}`,
        dni: esDemo ? '12345678Z' : dniFor(i + 1),
        fecha_nac: new Date(`${year}-${pad(month, 2)}-${pad(day, 2)}T00:00:00Z`),
      },
    });
    clienteIds.push(u.id);
  }
  console.log(`✔ ${N} clientes creados`);

  // ── ARTISTAS (100) ────────────────────────────────────────────────────────
  // Buscamos artistas en la API musical (simulada o real) para tener id_spotify
  // válidos que el frontend pueda enriquecer.
  const artistaIds: number[] = [];
  const vistos = new Set<string>();
  const queries = [
    'rock', 'pop', 'indie', 'metal', 'jazz', 'hip hop', 'electronic',
    'punk', 'reggaeton', 'flamenco', 'techno', 'house', 'folk', 'soul',
    'blues', 'classical', 'r&b', 'latin', 'country', 'reggae',
  ];

  for (const q of queries) {
    if (artistaIds.length >= N) break;
    try {
      const resp = await callMusicApi(`/music/search?q=${encodeURIComponent(q)}&limit=10`);
      const items = Array.isArray(resp.data) ? resp.data : (resp.data as any)?.items ?? [];

      for (const raw of items) {
        if (artistaIds.length >= N) break;
        const r = raw as Record<string, any>;
        const id_spotify: string | undefined =
          r.id_spotify ?? r.spotify_id ?? r.spotifyId ?? r.id;
        if (!id_spotify || vistos.has(id_spotify)) continue;
        vistos.add(id_spotify);

        const nombre: string = r.nombre ?? r.name ?? `Artista ${id_spotify}`;

        let imagen_url: string | null = null;
        if (typeof r.imagen_url === 'string') imagen_url = r.imagen_url;
        else if (typeof r.image_url === 'string') imagen_url = r.image_url;
        else if (Array.isArray(r.images) && r.images[0]?.url) imagen_url = r.images[0].url;

        const popularidad: number | null =
          typeof r.popularidad === 'number' ? r.popularidad
            : typeof r.popularity === 'number' ? r.popularity
              : null;

        const seguidores: number | null =
          typeof r.seguidores === 'number' ? r.seguidores
            : typeof r.followers === 'number' ? r.followers
              : typeof r.followers?.total === 'number' ? r.followers.total
                : null;

        let generos: string | null = null;
        if (typeof r.generos === 'string') generos = r.generos;
        else if (Array.isArray(r.genres)) generos = r.genres.join(', ');

        try {
          const a = await prisma.artista.create({
            data: { id_spotify, nombre, imagen_url, popularidad, seguidores, generos },
          });
          artistaIds.push(a.id_artista);
        } catch (e: any) {
          // Si el id_spotify ya existía por colisión en otra query, lo saltamos.
          if (e?.code !== 'P2002') throw e;
        }
      }
    } catch (e: any) {
      console.warn(`⚠ Fallo buscando "${q}" en API musical: ${e?.message ?? e}`);
    }
  }

  // Si la API no nos devolvió 100, completamos con artistas manuales para
  // no romper la relación festival_artista posterior.
  let manualIdx = 0;
  while (artistaIds.length < N) {
    const a = await prisma.artista.create({
      data: {
        // sin id_spotify para evitar colisiones con IDs de la API
        nombre: `${pick(NOMBRES, manualIdx)} ${pick(APELLIDOS, manualIdx + 2)} Band`,
        popularidad: (manualIdx * 7) % 100,
        imagen_url: `https://picsum.photos/seed/artista${manualIdx}/300/300`,
        seguidores: 1000 + manualIdx * 137,
        generos: pick(GENEROS_MUSICA, manualIdx),
      },
    });
    artistaIds.push(a.id_artista);
    manualIdx += 1;
  }
  console.log(`✔ ${artistaIds.length} artistas creados (${artistaIds.length - manualIdx} de la API musical + ${manualIdx} manuales)`);

  // ── FESTIVALES (100) ──────────────────────────────────────────────────────
  // Reparto: 1 festival por empresa, asegura uso de todas las FK.
  const festivalIds: number[] = [];
  for (let i = 0; i < N; i += 1) {
    const empresaId = empresaIds[i % empresaIds.length]!;
    // Mezcla estados, pero el festival 0 (empresa de demo) ACTIVO para tener datos visibles.
    const estado: EstadoFestival = i === 0 ? 'ACTIVO' : pick(ESTADOS_FESTIVAL, i);
    // Fechas relativas a hoy: los finalizados en el pasado y el resto en el futuro.
    const dias = 30 + ((i * 7) % 300);
    const ini = new Date();
    ini.setUTCDate(ini.getUTCDate() + (estado === 'FINALIZADO' ? -dias : dias));
    ini.setUTCHours(18, 0, 0, 0);
    const baseYear = ini.getUTCFullYear();
    const fin = new Date(ini.getTime() + 1000 * 60 * 60 * 24 * 2);

    const f = await prisma.festival.create({
      data: {
        id_empresa: empresaId,
        nombre: `Festival ${pick(GENEROS_MUSICA, i)} ${pick(CIUDADES, i)} ${baseYear} #${i + 1}`,
        descripcion: `Edición del festival en ${pick(CIUDADES, i)} con artistas de ${pick(GENEROS_MUSICA, i)}.`,
        ubicacion: `${pick(['Estadio', 'Recinto Ferial', 'Parque', 'Plaza Mayor', 'Pabellón'], i)} de ${pick(CIUDADES, i)}`,
        aforo: 500 + (i % 20) * 250,
        estado,
        fecha_ini: ini,
        fecha_fin: fin,
      },
    });
    festivalIds.push(f.id_festival);
  }
  console.log(`✔ ${N} festivales creados`);

  // ── ABONOS (100) ──────────────────────────────────────────────────────────
  // 1 abono por festival, garantiza FK válida en todas las compras posteriores.
  const abonoIds: number[] = [];
  const abonoPrecios = new Map<number, number>();
  for (let i = 0; i < N; i += 1) {
    const festivalId = festivalIds[i]!;
    const precio = 30 + ((i * 13) % 200);
    const a = await prisma.abono.create({
      data: {
        id_festival: festivalId,
        tipo_abono: pick(TIPOS_ABONO, i),
        descripcion: `Abono ${pick(TIPOS_ABONO, i)} para el festival #${i + 1}`,
        precio,
        stock: 100 + (i % 10) * 50,
      },
    });
    abonoIds.push(a.id_tipo_abono);
    abonoPrecios.set(a.id_tipo_abono, precio);
  }
  console.log(`✔ ${N} abonos creados`);

  // ── FESTIVAL_ARTISTA (100) ────────────────────────────────────────────────
  // PK compuesta (id_festival, id_artista). Generamos 100 parejas únicas
  // emparejando artista[i] con festival[i].
  for (let i = 0; i < N; i += 1) {
    await prisma.festival_artista.create({
      data: {
        id_festival: festivalIds[i]!,
        id_artista: artistaIds[i]!,
      },
    });
  }
  console.log(`✔ ${N} relaciones festival_artista creadas`);

  // ── COMPRAS (100) ─────────────────────────────────────────────────────────
  // Asignadas a clientes rotando, sobre abonos rotando.
  const compras: { id: number; estado: EstadoCompra; cantidad: number }[] = [];
  for (let i = 0; i < N; i += 1) {
    const clienteId = clienteIds[i % clienteIds.length]!;
    const abonoId = abonoIds[i % abonoIds.length]!;
    const estado: EstadoCompra = pick(ESTADOS_COMPRA, i);
    const cantidad = (i % 4) + 1;
    const precioUnit = abonoPrecios.get(abonoId)!;
    const total = precioUnit * cantidad;

    const c = await prisma.compra.create({
      data: {
        id_cliente: clienteId,
        id_tipo_abono: abonoId,
        fecha: new Date(Date.UTC(2026, i % 12, (i % 27) + 1, 12, 0, 0)),
        cantidad,
        compra_total: total,
        estado,
        id_transaccion: `TXN-GEN-${pad(i, 4)}`,
        cardlast4: String(1000 + (i % 9000)),
      },
    });
    compras.push({ id: c.id_compra, estado, cantidad });

    // El stock son las unidades que quedan. Las rechazadas no lo gastan y las
    // reembolsadas lo devuelven.
    if (estado === 'APROBADA') {
      await prisma.abono.update({
        where: { id_tipo_abono: abonoId },
        data: { stock: { decrement: cantidad } },
      });
    }
  }
  console.log(`✔ ${N} compras creadas`);

  // ── ENTRADAS (100) ────────────────────────────────────────────────────────
  // Solo las compras APROBADAS deberían generar entradas; pero necesitamos
  // exactamente 100 entradas. Estrategia: iteramos sobre compras APROBADAS
  // generando entradas hasta llegar a 100. Si no llegamos, completamos con
  // las primeras compras (resto), pero en la práctica habrá suficientes.
  const aprobadas = compras.filter((c) => c.estado === 'APROBADA');
  let creadas = 0;
  let qrSeq = 0;
  outer: for (const c of aprobadas) {
    for (let j = 0; j < c.cantidad; j += 1) {
      if (creadas >= N) break outer;
      await prisma.entrada.create({
        data: {
          id_compra: c.id,
          codigo_qr: `QR-GEN-${pad(qrSeq, 5)}`,
          saldo: ((qrSeq * 7) % 50),
        },
      });
      creadas += 1;
      qrSeq += 1;
    }
  }
  // Si por casualidad no hay 100 entradas todavía, las completamos sobre
  // cualquier compra (aunque no sea APROBADA) para llegar a 100 exactas.
  if (creadas < N) {
    for (const c of compras) {
      if (creadas >= N) break;
      await prisma.entrada.create({
        data: {
          id_compra: c.id,
          codigo_qr: `QR-GEN-${pad(qrSeq, 5)}`,
          saldo: ((qrSeq * 7) % 50),
        },
      });
      creadas += 1;
      qrSeq += 1;
    }
  }
  console.log(`✔ ${creadas} entradas creadas`);

  console.log('\n✅ Datos genéricos cargados correctamente.\n');
  console.log('Cuentas fijas:');
  console.log('  ADMIN    → admin@fest.io      / admin1234');
  console.log('  EMPRESA  → empresa@demo.com   / empresa1234');
  console.log('  CLIENTE  → cliente@demo.com   / cliente1234');
}

main()
  .catch((e) => {
    console.error('❌ Error cargando datos genéricos:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
