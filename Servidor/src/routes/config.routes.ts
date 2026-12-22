import { Router } from 'express';
import { obtenerConfig } from '../controllers/config.controller.js';

const router = Router();

/**
 * @openapi
 * /config:
 *   get:
 *     tags:
 *       - Config
 *     summary: Devuelve la configuración pública del servidor
 *     description: >
 *       Indica al cliente si los pagos son simulados, para que muestre el aviso
 *       con la tarjeta de prueba.
 *     responses:
 *       200:
 *         description: Configuración obtenida correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 pagos_simulados:
 *                   type: boolean
 *                   example: true
 */
router.get('/', obtenerConfig);

export default router;
