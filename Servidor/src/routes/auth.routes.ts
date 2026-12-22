import { Router } from 'express';
import { login, registerClient, registerCompany } from '../controllers/auth.controller.js';

const router = Router();

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Inicia sesión en fest.io
 *     description: >
 *       Autentica a un usuario registrado mediante correo y contraseña.
 *       Devuelve un token JWT junto con datos básicos del usuario autenticado.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - correo
 *               - password
 *             properties:
 *               correo:
 *                 type: string
 *                 format: email
 *                 example: cliente@festio.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: cliente1234
 *     responses:
 *       200:
 *         description: Login correcto
 *       400:
 *         description: Falta el correo o la contraseña
 *       401:
 *         description: Correo o contraseña incorrectos (no se indica cuál)
 *       403:
 *         description: Cuenta bloqueada o rechazada (solo con la contraseña correcta)
 *       500:
 *         description: Error interno del servidor
 */
router.post('/login', login);

/**
 * @openapi
 * /auth/register-client:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Registra un nuevo cliente
 *     description: >
 *       Crea un usuario con rol CLIENTE y su perfil asociado.
 *       Valida correo, contraseña, DNI, datos personales y mayoría de edad.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - correo
 *               - password
 *               - nombre
 *               - apellidos
 *               - dni
 *               - fecha_nac
 *             properties:
 *               correo:
 *                 type: string
 *                 format: email
 *                 example: cliente2@festio.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: cliente1234
 *               telefono:
 *                 type: string
 *                 example: "600123456"
 *               nombre:
 *                 type: string
 *                 example: Ana
 *               apellidos:
 *                 type: string
 *                 example: Martínez López
 *               dni:
 *                 type: string
 *                 example: "12345678Z"
 *               fecha_nac:
 *                 type: string
 *                 format: date
 *                 example: "1998-06-15"
 *     responses:
 *       201:
 *         description: Cliente registrado correctamente
 *       400:
 *         description: Datos inválidos o correo/DNI ya existente
 *       500:
 *         description: Error interno del servidor
 */
router.post('/register-client', registerClient);

/**
 * @openapi
 * /auth/register-company:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Registra una nueva empresa gestora
 *     description: >
 *       Crea un usuario con rol EMPRESA y su perfil de empresa asociado.
 *       La empresa queda pendiente de verificación por parte del administrador.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - correo
 *               - password
 *               - cif
 *               - razon_social
 *               - domicilio
 *               - persona_contacto
 *             properties:
 *               correo:
 *                 type: string
 *                 format: email
 *                 example: empresa2@festio.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: empresa1234
 *               telefono:
 *                 type: string
 *                 example: "699123456"
 *               cif:
 *                 type: string
 *                 example: B12345678
 *               razon_social:
 *                 type: string
 *                 example: Festivales Norte S.L.
 *               domicilio:
 *                 type: string
 *                 example: Calle Mayor 10, Valladolid
 *               persona_contacto:
 *                 type: string
 *                 example: Laura Pérez
 *     responses:
 *       201:
 *         description: Empresa registrada correctamente y pendiente de verificación
 *       400:
 *         description: Datos inválidos o correo/CIF ya existente
 *       500:
 *         description: Error interno del servidor
 */
router.post('/register-company', registerCompany);

export default router;