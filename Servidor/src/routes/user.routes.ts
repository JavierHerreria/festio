import { Router } from 'express';
import {
  getMyProfile,
  deactivateAccount,
  updateMyProfile,
} from '../controllers/user.controller.js';
import { verificarToken, soloClienteOEmpresa } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /usuarios/me:
 *   get:
 *     tags:
 *       - Usuarios
 *     summary: Obtiene el perfil del usuario autenticado
 *     description: >
 *       Devuelve los datos básicos del usuario autenticado. Si el usuario es CLIENTE,
 *       devuelve nombre y apellidos del cliente. Si es EMPRESA, devuelve la razón social
 *       y la persona de contacto. Indica también si la cuenta está validada. No devuelve contraseña ni información sensible.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Perfil obtenido correctamente
 *       401:
 *         description: Usuario no autenticado o token inválido
 *       404:
 *         description: Usuario no encontrado
 *       500:
 *         description: Error interno al obtener el perfil
 */
router.get('/me', verificarToken, getMyProfile);

/**
 * @openapi
 * /usuarios/me:
 *   put:
 *     tags:
 *       - Usuarios
 *     summary: Actualiza el perfil del usuario autenticado
 *     description: >
 *       Permite modificar datos básicos del perfil del usuario autenticado.
 *       Para CLIENTE actualiza nombre y apellidos. Para EMPRESA actualiza razón social
 *       y persona de contacto. El teléfono se actualiza en la tabla de usuario.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Ana
 *               apellidos:
 *                 type: string
 *                 example: Martínez López
 *               telefono:
 *                 type: string
 *                 example: "600123456"
 *     responses:
 *       200:
 *         description: Perfil actualizado correctamente
 *       400:
 *         description: No hay datos para actualizar
 *       401:
 *         description: Usuario no autenticado o token inválido
 *       500:
 *         description: Error interno al actualizar el perfil
 */
router.put('/me', verificarToken, soloClienteOEmpresa, updateMyProfile);

/**
 * @openapi
 * /usuarios/dar-de-baja:
 *   post:
 *     tags:
 *       - Usuarios
 *     summary: Da de baja la cuenta del usuario autenticado
 *     description: >
 *       Marca la cuenta del usuario autenticado como bloqueada. No elimina físicamente
 *       el usuario de la base de datos, manteniendo la trazabilidad de compras, festivales
 *       u operaciones asociadas.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cuenta desactivada correctamente
 *       401:
 *         description: Usuario no autenticado o token inválido
 *       500:
 *         description: Error interno al procesar la baja
 */
router.post('/dar-de-baja', verificarToken, soloClienteOEmpresa, deactivateAccount);

export default router;