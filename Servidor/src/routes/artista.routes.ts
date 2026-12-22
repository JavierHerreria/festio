import { Router } from 'express';
import {
  buscarArtistas,
  obtenerDetalleArtista,
  crearArtista,
} from '../controllers/artista.controller.js';
import {
  verificarToken,
  soloEmpresa,
} from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /artistas/buscar:
 *   get:
 *     tags:
 *       - Artistas
 *     summary: Busca artistas en la API musical externa
 *     description: >
 *       Permite a una empresa autenticada buscar artistas por nombre o género en
 *       la API musical configurada en el servidor (simulada por defecto).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Texto de búsqueda del artista
 *         example: faroles
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Número máximo de resultados
 *         example: 5
 *     responses:
 *       200:
 *         description: Lista de artistas obtenida correctamente
 *       400:
 *         description: Parámetro de búsqueda inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a empresas
 *       502:
 *         description: Error al consultar la API musical externa
 *       500:
 *         description: Error interno del servidor
 */
router.get('/buscar', verificarToken, soloEmpresa, buscarArtistas);

/**
 * @openapi
 * /artistas/{spotifyId}:
 *   get:
 *     tags:
 *       - Artistas
 *     summary: Obtiene el detalle de un artista externo
 *     description: >
 *       Recupera información detallada de un artista utilizando su identificador
 *       en la API musical externa.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: spotifyId
 *         required: true
 *         schema:
 *           type: string
 *         description: Identificador del artista en la API musical externa
 *         example: sim-01
 *     responses:
 *       200:
 *         description: Detalle del artista obtenido correctamente
 *       400:
 *         description: Identificador inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a empresas
 *       404:
 *         description: Artista no encontrado
 *       502:
 *         description: Error al consultar la API musical externa
 *       500:
 *         description: Error interno del servidor
 */
router.get('/:spotifyId', verificarToken, soloEmpresa, obtenerDetalleArtista);

/**
 * @openapi
 * /artistas:
 *   post:
 *     tags:
 *       - Artistas
 *     summary: Crea o guarda un artista en la base de datos
 *     description: >
 *       Registra en la base de datos un artista obtenido desde la API musical externa
 *       para poder asociarlo posteriormente a festivales.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - id_spotify
 *               - nombre
 *             properties:
 *               id_spotify:
 *                 type: string
 *                 example: 2ye2Wgw4gimLv2eAKyk1NB
 *               nombre:
 *                 type: string
 *                 example: Metallica
 *               popularidad:
 *                 type: integer
 *                 example: 82
 *               imagen_url:
 *                 type: string
 *                 nullable: true
 *                 example: https://example.com/metallica.jpg
 *               seguidores:
 *                 type: integer
 *                 example: 30000000
 *               generos:
 *                 type: string
 *                 example: metal, hard rock
 *     responses:
 *       201:
 *         description: Artista creado correctamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a empresas
 *       409:
 *         description: El artista ya existe
 *       500:
 *         description: Error interno del servidor
 */
router.post('/', verificarToken, soloEmpresa, crearArtista);

export default router;