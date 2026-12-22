import passport from 'passport';
import { Strategy as JwtStrategy, ExtractJwt } from 'passport-jwt';
import type { StrategyOptions } from 'passport-jwt';
import type { TokenPayload } from '../middleware/auth.middleware.js';

/**
 * Estrategia JWT de Passport.
 *
 * passport-jwt se encarga de:
 *   - Extraer el token del header `Authorization: Bearer <token>`.
 *   - Verificar la firma con JWT_SECRET y comprobar la expiración.
 *
 * En el callback "verify" simplemente propagamos el payload del token como
 * "user" autenticado. La comprobación de cuenta bloqueada se mantiene en el
 * middleware verificarToken (ver middleware/auth.middleware.ts), igual que
 * antes de migrar a Passport, para no añadir una consulta a BD por request.
 */
const jwtOptions: StrategyOptions = {
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  secretOrKey: process.env.JWT_SECRET!,
};

passport.use(
  new JwtStrategy(jwtOptions, (payload: TokenPayload, done) => {
    return done(null, payload);
  })
);

export default passport;
