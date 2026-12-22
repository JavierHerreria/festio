import type { Request, Response, NextFunction } from 'express';
import passport from '../lib/passport.js';

// Datos de la cuenta leídos de la base de datos en cada petición (ver lib/passport.ts).
export interface UsuarioAutenticado {
  id: number;
  rol: 'ADMIN' | 'EMPRESA' | 'CLIENTE';
  bloqueado: boolean;
  validada: boolean;
}

declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado;
    }
    // Passport tipa req.user con esta interfaz. Lo igualamos a UsuarioAutenticado
    // para que cualquier acceso vía req.user también esté tipado correctamente,
    // aunque en el código del proyecto se sigue usando req.usuario.
    interface User extends UsuarioAutenticado {}
  }
}

/**
 * Middleware de autenticación basado en Passport (estrategia JWT).
 *
 * Internamente delega en `passport.authenticate('jwt', { session: false })` y
 * usa un callback personalizado para:
 *   - Devolver 401 con mensaje claro cuando el token falta, está mal firmado,
 *     ha expirado o su cuenta ya no existe.
 *   - Devolver 403 si la cuenta está bloqueada en la base de datos, aunque el
 *     token siga siendo válido.
 *   - Mantener la convención del proyecto: la cuenta se asigna a `req.usuario`
 *     (no a `req.user`) para que los controllers existentes no necesiten
 *     cambios.
 */
export function verificarToken(req: Request, res: Response, next: NextFunction): void {
  passport.authenticate(
    'jwt',
    { session: false },
    (err: Error | null, user: UsuarioAutenticado | false, info: unknown) => {
      if (err) {
        return next(err);
      }

      if (!user) {
        // info puede ser un TokenExpiredError, JsonWebTokenError, o un objeto
        // con `message`. Devolvemos algo legible al cliente.
        const message =
          (info && typeof info === 'object' && 'message' in info && typeof (info as { message: unknown }).message === 'string')
            ? (info as { message: string }).message
            : 'Token inválido o expirado';
        res.status(401).json({ error: message === 'No auth token' ? 'Token requerido' : message });
        return;
      }

      if (user.bloqueado) {
        res.status(403).json({ error: 'Acceso denegado: Cuenta bloqueada' });
        return;
      }

      req.usuario = user;
      next();
    }
  )(req, res, next);
}

// ==========================================
// MIDDLEWARES DE ROLES
// ==========================================

export function soloAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.usuario?.rol !== 'ADMIN') {
    res.status(403).json({ error: 'Acceso restringido a administradores' });
    return;
  }
  next();
}

export function soloEmpresa(req: Request, res: Response, next: NextFunction): void {
  if (req.usuario?.rol !== 'EMPRESA') {
    res.status(403).json({ error: 'Acceso restringido a empresas' });
    return;
  }

  // Evita que una empresa cree festivales si el admin aún no la ha verificado
  if (!req.usuario.validada) {
    res.status(403).json({ error: 'Tu cuenta de empresa está pendiente de verificación' });
    return;
  }

  next();
}

export function soloCliente(req: Request, res: Response, next: NextFunction): void {
  if (req.usuario?.rol !== 'CLIENTE') {
    res.status(403).json({ error: 'Acceso restringido a clientes' });
    return;
  }
  next();
}

// Restringe a usuarios "operativos" (no-admin). Usado en endpoints de perfil:
// los administradores no tienen perfil editable ni opción de darse de baja por
// esta vía, ya que no son ni cliente ni empresa en la base de datos.
export function soloClienteOEmpresa(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const rol = req.usuario?.rol;
  if (rol !== 'CLIENTE' && rol !== 'EMPRESA') {
    res.status(403).json({ error: 'Acceso restringido a clientes y empresas' });
    return;
  }
  next();
}
