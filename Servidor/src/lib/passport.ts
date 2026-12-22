import passport from 'passport';
import { Strategy as JwtStrategy, ExtractJwt } from 'passport-jwt';
import type { StrategyOptions } from 'passport-jwt';
import prisma from './prisma.js';

/**
 * Estrategia JWT de Passport.
 *
 * passport-jwt se encarga de:
 *   - Extraer el token del header `Authorization: Bearer <token>`.
 *   - Verificar la firma con JWT_SECRET y comprobar la expiración.
 *
 * Del token solo se usa el id. El rol, el bloqueo y la verificación se leen de
 * la base de datos en cada petición: si viajaran en el token, bloquear una
 * cuenta no tendría efecto hasta que caducara. El coste es una consulta por
 * clave primaria en cada petición autenticada.
 */
const jwtOptions: StrategyOptions = {
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  secretOrKey: process.env.JWT_SECRET!,
};

passport.use(
  new JwtStrategy(jwtOptions, async (payload: { id: number }, done) => {
    try {
      const usuario = await prisma.usuario.findUnique({
        where: { id: payload.id },
        select: {
          id: true,
          rol: true,
          bloqueada: true,
          empresa: { select: { verificacion: true } },
        },
      });

      if (!usuario) {
        return done(null, false, { message: 'La cuenta ya no existe' });
      }

      return done(null, {
        id: usuario.id,
        rol: usuario.rol,
        bloqueado: usuario.bloqueada,
        validada: usuario.rol === 'EMPRESA' ? (usuario.empresa?.verificacion ?? false) : true,
      });
    } catch (error) {
      return done(error, false);
    }
  })
);

export default passport;
