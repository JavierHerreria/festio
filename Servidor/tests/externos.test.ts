import { afterEach, describe, expect, it, vi } from 'vitest';
import { obtenerModoApiExterna } from '../src/lib/env.js';
import { api, crearEmpresa } from './datos.js';
import { comprobarBaseDeTest } from './seguro.js';

describe('artistas simulados', () => {
  const pedir = async (ruta: string) => {
    const empresa = await crearEmpresa();
    return api.get(`/api/artistas/${ruta}`).auth(empresa.token, { type: 'bearer' });
  };

  it('busca por nombre sin distinguir mayúsculas ni tildes', async () => {
    const res = await pedir('buscar?q=NANDU');
    expect(res.body.map((a: { name: string }) => a.name)).toEqual(['Ñandú Atómico']);
  });

  it('busca por género y respeta el límite', async () => {
    const res = await pedir('buscar?q=electronic&limit=2');
    expect(res.body).toHaveLength(2);
    for (const artista of res.body) expect(artista.genres).toContain('electronic');
  });

  it('devuelve el detalle completo, o 404 si no existe', async () => {
    const res = await pedir('sim-01');
    expect(Object.keys(res.body).sort()).toEqual(
      ['followers', 'genres', 'id', 'images', 'name', 'popularity', 'topTracks']
    );
    expect((await pedir('no-existe')).status).toBe(404);
  });
});

describe('modo de los servicios externos', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('informa al cliente de que los pagos son simulados', async () => {
    expect((await api.get('/api/config')).body).toEqual({ pagos_simulados: true });
  });

  it('es simulada por defecto y rechaza valores desconocidos', () => {
    vi.stubEnv('EXTERNAL_API_MODE', undefined);
    expect(obtenerModoApiExterna()).toBe('simulada');
    vi.stubEnv('EXTERNAL_API_MODE', 'otra');
    expect(() => obtenerModoApiExterna()).toThrow('EXTERNAL_API_MODE');
  });
});

describe('seguro de la base de datos', () => {
  it('solo acepta bases terminadas en _test', () => {
    const url = (base: string) => `postgresql://u@localhost:5432/${base}?schema=public`;
    expect(comprobarBaseDeTest(url('festio_test'))).toBe(url('festio_test'));
    expect(() => comprobarBaseDeTest(url('festio_dev'))).toThrow('_test');
    expect(() => comprobarBaseDeTest(undefined)).toThrow('DATABASE_URL_TEST');
  });
});
