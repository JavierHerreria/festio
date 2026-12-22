import { Router } from 'express';
import {
  getPendingCompanies,
  getActiveCompanies,
  verifyCompany,
  rejectCompany,
} from '../controllers/admin.controller.js';
import { verificarToken, soloAdmin } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @openapi
 * /admin/pending-companies:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Lista empresas pendientes de verificación
 *     description: >
 *       Devuelve el listado de empresas registradas que están pendientes de verificación.
 *       Endpoint reservado para usuarios con rol ADMIN.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Listado de empresas pendientes obtenido correctamente
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a administradores
 *       500:
 *         description: Error interno del servidor
 */
router.get('/pending-companies', verificarToken, soloAdmin, getPendingCompanies);
router.get('/active-companies', verificarToken, soloAdmin, getActiveCompanies);

/**
 * @openapi
 * /admin/verify-company/{id}:
 *   patch:
 *     tags:
 *       - Admin
 *     summary: Verifica una empresa gestora
 *     description: >
 *       Marca como verificada una empresa gestora para permitirle operar normalmente
 *       en la plataforma. Endpoint reservado para usuarios con rol ADMIN.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del usuario asociado a la empresa
 *     responses:
 *       200:
 *         description: Empresa verificada correctamente
 *       400:
 *         description: Identificador inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a administradores
 *       404:
 *         description: Empresa no encontrada
 *       500:
 *         description: Error interno del servidor
 */
router.patch('/verify-company/:id', verificarToken, soloAdmin, verifyCompany);

/**
 * @openapi
 * /admin/reject-company/{id}:
 *   patch:
 *     tags:
 *       - Admin
 *     summary: Rechaza o bloquea una empresa gestora
 *     description: >
 *       Marca una empresa gestora como rechazada o bloqueada, impidiendo que pueda
 *       operar en la plataforma. Endpoint reservado para usuarios con rol ADMIN.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identificador del usuario asociado a la empresa
 *     responses:
 *       200:
 *         description: Empresa rechazada o bloqueada correctamente
 *       400:
 *         description: Identificador inválido
 *       401:
 *         description: Token no enviado, inválido o expirado
 *       403:
 *         description: Acceso restringido a administradores
 *       404:
 *         description: Empresa no encontrada
 *       500:
 *         description: Error interno del servidor
 */
router.patch('/reject-company/:id', verificarToken, soloAdmin, rejectCompany);

export default router;