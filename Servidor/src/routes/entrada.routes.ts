import { Router } from 'express';
import {
  consultarSaldoController,
  recargarSaldoController,
} from '../controllers/entrada.controller.js';
import { verificarToken, soloCliente } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /entradas/qr/{codigo}/saldo:
 *   get:
 *     tags:
 *       - Entradas
 *     summary: Consulta el saldo cashless de una entrada por su QR
 *     description: >
 *       Devuelve el saldo de la entrada cuyo código de QR coincide con el
 *       parámetro. El cliente debe ser el titular de la compra asociada.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: codigo
 *         required: true
 *         schema:
 *           type: string
 *         description: Código de QR de la entrada
 *     responses:
 *       200:
 *         description: Saldo obtenido correctamente
 *       400:
 *         description: Código de QR inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: La entrada no pertenece a tu cuenta
 *       404:
 *         description: Entrada no encontrada
 *       500:
 *         description: Error interno del servidor
 */
router.get(
  '/qr/:codigo/saldo',
  verificarToken,
  soloCliente,
  consultarSaldoController
);

/**
 * @openapi
 * /entradas/qr/{codigo}/recargas:
 *   post:
 *     tags:
 *       - Entradas
 *     summary: Recarga saldo cashless en una entrada
 *     description: >
 *       Permite al cliente titular recargar saldo de la entrada cuyo código
 *       de QR coincide con el parámetro. El número de tarjeta y CVV deben
 *       enviarse codificados en Base64. La recarga se cobra contra la pasarela
 *       externa. No se permite recargar entradas cuyo festival esté
 *       CANCELADO o FINALIZADO, ni compras REEMBOLSADAS.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: codigo
 *         required: true
 *         schema:
 *           type: string
 *         description: Código de QR de la entrada
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [monto, cardHolder, cardNumber, expiryDate, cvv]
 *             properties:
 *               monto:
 *                 type: number
 *                 example: 20
 *               cardHolder:
 *                 type: string
 *                 example: Ana Martínez
 *               cardNumber:
 *                 type: string
 *                 description: Número de tarjeta codificado en Base64
 *               expiryDate:
 *                 type: string
 *                 example: "12/29"
 *               cvv:
 *                 type: string
 *                 description: CVV codificado en Base64
 *     responses:
 *       200:
 *         description: Saldo recargado correctamente
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       402:
 *         description: Pago rechazado por la pasarela
 *       403:
 *         description: La entrada no pertenece a tu cuenta
 *       404:
 *         description: Entrada no encontrada
 *       409:
 *         description: Festival cancelado/finalizado o compra reembolsada
 *       500:
 *         description: Error interno del servidor
 */
router.post(
  '/qr/:codigo/recargas',
  verificarToken,
  soloCliente,
  recargarSaldoController
);

export default router;
