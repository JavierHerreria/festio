import { Router } from 'express';
import {
  comprarAbonoController,
  obtenerHistoricoAbonosController,
  solicitarDevolucionAbonoController,
} from '../controllers/abono.controller.js';
import {
  verificarToken,
  soloCliente,
} from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /abonos:
 *   post:
 *     tags:
 *       - Abonos
 *     summary: Compra uno o varios abonos
 *     description: >
 *       Permite a un cliente autenticado comprar abonos de un festival activo.
 *       El número completo de tarjeta y el CVV deben recibirse codificados en Base64. El backend los decodifica únicamente en memoria para enviarlos a la pasarela externa y nunca los persiste en la base de datos.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CompraAbonoRequest'
 *     responses:
 *       201:
 *         description: Compra aprobada y entradas generadas correctamente
 *       400:
 *         description: Datos de entrada inválidos
 *       401:
 *         description: Token no enviado o inválido
 *       402:
 *         description: Pago rechazado por la pasarela
 *       403:
 *         description: Acceso restringido a clientes
 *       404:
 *         description: Abono no encontrado
 *       409:
 *         description: Festival no activo o stock insuficiente. No se cobra nada
 *       503:
 *         description: Pasarela de pago no disponible
 *       500:
 *         description: Error interno
 */
router.post('/', verificarToken, soloCliente, comprarAbonoController);

/**
 * @openapi
 * /abonos/historico:
 *   get:
 *     tags:
 *       - Abonos
 *     summary: Obtiene el histórico de abonos comprados
 *     description: >
 *       Devuelve todas las compras de abonos realizadas por el cliente autenticado,
 *       incluyendo el tipo de abono, festival asociado y entradas generadas con código QR.
 *       No devuelve datos sensibles de tarjeta.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Histórico obtenido correctamente
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a clientes
 *       500:
 *         description: Error interno
 */
router.get('/historico', verificarToken, soloCliente, obtenerHistoricoAbonosController);
/**
 * @openapi
 * /abonos/{id}/devolucion:
 *   post:
 *     tags:
 *       - Abonos
 *     summary: Solicita la devolución de una compra de abonos
 *     description: >
 *       Permite a un cliente solicitar la devolución de una compra propia,
 *       siempre que esté aprobada y corresponda a un festival cancelado.
 *       La devolución se tramita mediante la pasarela externa usando el id_transaccion.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador de la compra que se desea devolver
 *     responses:
 *       200:
 *         description: Devolución tramitada correctamente
 *       400:
 *         description: Identificador inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Compra no perteneciente al cliente autenticado
 *       404:
 *         description: Compra no encontrada
 *       409:
 *         description: La compra no se puede devolver
 *       502:
 *         description: La pasarela no ha podido tramitar la devolución
 *       500:
 *         description: Error interno
 */
router.post(
  '/:id/devolucion',
  verificarToken,
  soloCliente,
  solicitarDevolucionAbonoController
);

export default router;