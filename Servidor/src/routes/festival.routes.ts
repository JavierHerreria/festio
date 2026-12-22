import { Router } from 'express';
import {
  crearFestival,
  obtenerFestivales,
  obtenerFestivalPorId,
  obtenerVentasFestivales,
  obtenerFestivalesPropios,
  modificarFestival,
  cancelFestival,
  publicarFestivalController,
  agregarArtistaAFestival,
  obtenerArtistasDeFestival,
  quitarArtistaDeFestival,
} from '../controllers/festival.controller.js';
import { verificarToken, soloEmpresa } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /festivales/ventas:
 *   get:
 *     tags:
 *       - Festivales
 *     summary: Obtiene las ventas de los festivales propios
 *     description: >
 *       Devuelve la información de ventas asociada a los festivales gestionados
 *       por la empresa autenticada. Endpoint protegido para usuarios con rol EMPRESA.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Ventas obtenidas correctamente
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a empresas
 *       500:
 *         description: Error interno del servidor
 */
router.get('/ventas', verificarToken, soloEmpresa, obtenerVentasFestivales);

/**
 * @openapi
 * /festivales/propios:
 *   get:
 *     tags:
 *       - Festivales
 *     summary: Lista los festivales propios de la empresa autenticada
 *     description: >
 *       Devuelve los festivales creados por la empresa autenticada.
 *       Esta ruta debe ir antes de /festivales/{id} para evitar conflictos
 *       con parámetros dinámicos.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Festivales propios obtenidos correctamente
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a empresas
 *       500:
 *         description: Error interno del servidor
 */
router.get('/propios', verificarToken, soloEmpresa, obtenerFestivalesPropios);

/**
 * @openapi
 * /festivales:
 *   get:
 *     tags:
 *       - Festivales
 *     summary: Lista festivales públicos
 *     description: >
 *       Devuelve el catálogo de festivales disponibles para consulta pública.
 *       No requiere autenticación.
 *     responses:
 *       200:
 *         description: Listado de festivales obtenido correctamente
 *       500:
 *         description: Error interno del servidor
 */
router.get('/', obtenerFestivales);

/**
 * @openapi
 * /festivales/{id}:
 *   get:
 *     tags:
 *       - Festivales
 *     summary: Obtiene el detalle de un festival
 *     description: >
 *       Devuelve la información detallada de un festival concreto.
 *       No requiere autenticación.
 *     parameters:
 *       - in: query
 *         name: search
 *         required: false
 *         schema:
 *           type: string
 *         description: Busca por nombre o descripción del festival
 *         example: rock
 *       - in: query
 *         name: ubicacion
 *         required: false
 *         schema:
 *           type: string
 *         description: Filtra por ubicación
 *         example: Madrid
 *       - in: query
 *         name: estado
 *         required: false
 *         schema:
 *           type: string
 *           enum: [ACTIVO, CANCELADO, FINALIZADO]
 *         description: Filtra por estado público del festival
 *         example: ACTIVO
 *       - in: query
 *         name: fechaDesde
 *         required: false
 *         schema:
 *           type: string
 *           format: date
 *         description: Filtra festivales con fecha de inicio desde esta fecha
 *         example: "2026-07-01"
 *       - in: query
 *         name: fechaHasta
 *         required: false
 *         schema:
 *           type: string
 *           format: date
 *         description: Filtra festivales con fecha de inicio hasta esta fecha
 *         example: "2026-08-31"
 *     responses:
 *       200:
 *         description: Festival obtenido correctamente
 *       400:
 *         description: Identificador inválido
 *       404:
 *         description: Festival no encontrado
 *       500:
 *         description: Error interno del servidor
 */
router.get('/:id', obtenerFestivalPorId);

/**
 * @openapi
 * /festivales:
 *   post:
 *     tags:
 *       - Festivales
 *     summary: Crea un nuevo festival
 *     description: >
 *       Permite a una empresa autenticada crear un festival. El backend valida
 *       los datos recibidos, las fechas, el aforo, el precio y la información
 *       necesaria para el abono asociado.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nombre
 *               - descripcion
 *               - ubicacion
 *               - aforo
 *               - fecha_ini
 *               - fecha_fin
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Rock en el Parque
 *               descripcion:
 *                 type: string
 *                 example: Festival de música rock al aire libre
 *               ubicacion:
 *                 type: string
 *                 example: Valladolid
 *               aforo:
 *                 type: integer
 *                 example: 5000
 *               fecha_ini:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-07-15T18:00:00.000Z"
 *               fecha_fin:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-07-17T23:59:00.000Z"
 *               tipo_abono:
 *                 type: string
 *                 example: General
 *               descripcion_abono:
 *                 type: string
 *                 example: Abono general para todos los días
 *               precio:
 *                 type: number
 *                 format: float
 *                 example: 50
 *               stock:
 *                 type: integer
 *                 example: 1000
 *     responses:
 *       201:
 *         description: Festival creado correctamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a empresas
 *       500:
 *         description: Error interno del servidor
 */
router.post('/', verificarToken, soloEmpresa, crearFestival);

/**
 * @openapi
 * /festivales/{id}:
 *   patch:
 *     tags:
 *       - Festivales
 *     summary: Modifica un festival propio
 *     description: >
 *       Permite a una empresa autenticada modificar uno de sus festivales.
 *       El backend aplica las reglas de negocio correspondientes, como la
 *       modificación solo cuando todavía quedan más de tres días para el inicio.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del festival
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Rock en el Parque 2026
 *               descripcion:
 *                 type: string
 *                 example: Nueva descripción del festival
 *               ubicacion:
 *                 type: string
 *                 example: Madrid
 *               aforo:
 *                 type: integer
 *                 example: 7000
 *               fecha_ini:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-07-15T18:00:00.000Z"
 *               fecha_fin:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-07-17T23:59:00.000Z"
 *     responses:
 *       200:
 *         description: Festival modificado correctamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido o festival no perteneciente a la empresa
 *       404:
 *         description: Festival no encontrado
 *       409:
 *         description: El festival no puede modificarse por reglas de negocio
 *       500:
 *         description: Error interno del servidor
 */
router.patch('/:id', verificarToken, soloEmpresa, modificarFestival);

/**
 * @openapi
 * /festivales/{id}/cancelar:
 *   put:
 *     tags:
 *       - Festivales
 *     summary: Cancela un festival propio
 *     description: >
 *       Permite a una empresa autenticada cancelar uno de sus festivales.
 *       Los festivales cancelados siguen siendo visibles, pero no deben permitir
 *       nuevas compras de abonos.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del festival
 *     responses:
 *       200:
 *         description: Festival cancelado correctamente
 *       400:
 *         description: Identificador inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido o festival no perteneciente a la empresa
 *       404:
 *         description: Festival no encontrado
 *       409:
 *         description: El festival no puede cancelarse por reglas de negocio
 *       500:
 *         description: Error interno del servidor
 */
router.put('/:id/cancelar', verificarToken, soloEmpresa, cancelFestival);

/**
 * @openapi
 * /festivales/{id}/publicar:
 *   put:
 *     tags:
 *       - Festivales
 *     summary: Publica un festival propio (BORRADOR → ACTIVO)
 *     description: >
 *       Permite a una empresa autenticada cambiar el estado de uno de sus
 *       festivales de BORRADOR a ACTIVO. Solo se puede publicar si el festival
 *       está actualmente en BORRADOR.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del festival
 *     responses:
 *       200:
 *         description: Festival publicado correctamente
 *       400:
 *         description: Identificador inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Festival no perteneciente a la empresa
 *       404:
 *         description: Festival no encontrado
 *       409:
 *         description: El festival no está en BORRADOR
 *       500:
 *         description: Error interno del servidor
 */
router.put('/:id/publicar', verificarToken, soloEmpresa, publicarFestivalController);

/**
 * @openapi
 * /festivales/{id}/artistas:
 *   post:
 *     tags:
 *       - Festivales
 *     summary: Agrega un artista a un festival
 *     description: >
 *       Permite a una empresa autenticada asociar un artista existente a uno
 *       de sus festivales.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del festival
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - id_artista
 *             properties:
 *               id_artista:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Artista agregado al festival correctamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido o festival no perteneciente a la empresa
 *       404:
 *         description: Festival o artista no encontrado
 *       409:
 *         description: El artista ya está asociado al festival
 *       500:
 *         description: Error interno del servidor
 */
router.post('/:id/artistas', verificarToken, soloEmpresa, agregarArtistaAFestival);

/**
 * @openapi
 * /festivales/{id}/artistas:
 *   get:
 *     tags:
 *       - Festivales
 *     summary: Obtiene los artistas asociados a un festival
 *     description: >
 *       Devuelve los artistas asociados a un festival concreto.
 *       No requiere autenticación.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del festival
 *     responses:
 *       200:
 *         description: Artistas del festival obtenidos correctamente
 *       400:
 *         description: Identificador inválido
 *       404:
 *         description: Festival no encontrado
 *       500:
 *         description: Error interno del servidor
 */
router.get('/:id/artistas', obtenerArtistasDeFestival);

/**
 * @openapi
 * /festivales/{id}/artistas/{artistaId}:
 *   delete:
 *     tags:
 *       - Festivales
 *     summary: Quita un artista de un festival
 *     description: >
 *       Permite a una empresa autenticada eliminar la asociación entre un artista
 *       y uno de sus festivales.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del festival
 *       - in: path
 *         name: artistaId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del artista
 *     responses:
 *       200:
 *         description: Artista eliminado del festival correctamente
 *       400:
 *         description: Identificadores inválidos
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido o festival no perteneciente a la empresa
 *       404:
 *         description: Asociación, festival o artista no encontrado
 *       500:
 *         description: Error interno del servidor
 */
router.delete(
  '/:id/artistas/:artistaId',
  verificarToken,
  soloEmpresa,
  quitarArtistaDeFestival
);

export default router;