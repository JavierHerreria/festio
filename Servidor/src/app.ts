import express from 'express';
import cors from 'cors';
import { httpLogger } from './middleware/logger.middleware.js';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './lib/swagger.js';
import passport from './lib/passport.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import festivalRoutes from './routes/festival.routes.js';
import userRoutes from './routes/user.routes.js';
import artistaRoutes from './routes/artista.routes.js';
import abonoRoutes from './routes/abono.routes.js';
import entradaRoutes from './routes/entrada.routes.js';
import configRoutes from './routes/config.routes.js';
import {
  tipoAbonoNestedRouter,
  tipoAbonoDirectRouter,
} from './routes/tipoAbono.routes.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use(passport.initialize());
app.use(httpLogger);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Montamos las rutas
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/festivales/:id/abonos', tipoAbonoNestedRouter);
app.use('/api/festivales', festivalRoutes);
app.use('/api/usuarios', userRoutes);
app.use('/api/artistas', artistaRoutes);
app.use('/api/abonos', abonoRoutes);
app.use('/api/abonos', tipoAbonoDirectRouter);
app.use('/api/entradas', entradaRoutes);
app.use('/api/config', configRoutes);

export default app;
