import { Router } from 'express';
import {
  crearTipoAbonoController,
  listarTiposAbonoController,
  actualizarTipoAbonoController,
  eliminarTipoAbonoController,
} from '../controllers/tipoAbono.controller.js';
import { verificarToken, soloEmpresa } from '../middleware/auth.middleware.js';

/**
 * Router anidado: se monta en /api/festivales/:id/abonos.
 * - POST /  → crea un tipo de abono para el festival :id
 * - GET  /  → lista los tipos de abono del festival :id (vista de empresa)
 */
export const tipoAbonoNestedRouter = Router({ mergeParams: true });

/**
 * @openapi
 * /festivales/{id}/abonos:
 *   post:
 *     tags: [Abonos - Gestión]
 *     summary: Crea un tipo de abono para un festival propio
 *     description: >
 *       Solo se permite si el festival está en estado BORRADOR o ACTIVO.
 *       El stock son las unidades a la venta. Sumadas a las ya vendidas, no pueden superar el aforo del festival.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tipo_abono, precio, stock]
 *             properties:
 *               tipo_abono: { type: string, example: General }
 *               descripcion: { type: string, example: Acceso general al festival }
 *               precio: { type: number, example: 75 }
 *               stock: { type: integer, example: 500 }
 *     responses:
 *       201: { description: Tipo de abono creado correctamente }
 *       400: { description: Datos inválidos }
 *       401: { description: Token no enviado o inválido }
 *       403: { description: Festival no perteneciente a la empresa }
 *       404: { description: Festival no encontrado }
 *       409: { description: Festival no gestionable o stock excede aforo }
 */
tipoAbonoNestedRouter.post(
  '/',
  verificarToken,
  soloEmpresa,
  crearTipoAbonoController
);

/**
 * @openapi
 * /festivales/{id}/abonos:
 *   get:
 *     tags: [Abonos - Gestión]
 *     summary: Lista los tipos de abono de un festival propio
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Listado obtenido correctamente }
 *       401: { description: Token no enviado o inválido }
 *       403: { description: Festival no perteneciente a la empresa }
 *       404: { description: Festival no encontrado }
 */
tipoAbonoNestedRouter.get(
  '/',
  verificarToken,
  soloEmpresa,
  listarTiposAbonoController
);

/**
 * Router directo: se monta en /api/abonos.
 * - PATCH  /:idAbono  → modifica un tipo de abono
 * - DELETE /:idAbono  → elimina un tipo de abono (si no tiene compras)
 */
export const tipoAbonoDirectRouter = Router();

/**
 * @openapi
 * /abonos/{idAbono}:
 *   patch:
 *     tags: [Abonos - Gestión]
 *     summary: Modifica un tipo de abono propio
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: idAbono
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               tipo_abono: { type: string }
 *               descripcion: { type: string }
 *               precio: { type: number }
 *               stock: { type: integer }
 *     responses:
 *       200: { description: Tipo de abono modificado correctamente }
 *       400: { description: Datos inválidos }
 *       401: { description: Token no enviado o inválido }
 *       403: { description: Abono no perteneciente a la empresa }
 *       404: { description: Tipo de abono no encontrado }
 *       409: { description: Festival no gestionable o stock excede aforo }
 */
tipoAbonoDirectRouter.patch(
  '/:idAbono',
  verificarToken,
  soloEmpresa,
  actualizarTipoAbonoController
);

/**
 * @openapi
 * /abonos/{idAbono}:
 *   delete:
 *     tags: [Abonos - Gestión]
 *     summary: Elimina un tipo de abono propio
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: idAbono
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204: { description: Tipo de abono eliminado correctamente }
 *       401: { description: Token no enviado o inválido }
 *       403: { description: Abono no perteneciente a la empresa }
 *       404: { description: Tipo de abono no encontrado }
 *       409: { description: Festival no gestionable o el abono tiene compras }
 */
tipoAbonoDirectRouter.delete(
  '/:idAbono',
  verificarToken,
  soloEmpresa,
  eliminarTipoAbonoController
);
