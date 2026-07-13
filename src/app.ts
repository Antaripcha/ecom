import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from '@config/env';
import { logger } from '@config/logger';
import routes from '@routes/index';
import { notFoundHandler, errorHandler } from '@middlewares/errorHandler';
import { globalLimiter } from '@middlewares/rateLimiter';

const app: Application = express();

// Security & core middlewares
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(globalLimiter);

// Logging
if (!env.isProd) {
  app.use(morgan('dev'));
} else {
  app.use(
    morgan('combined', {
      stream: { write: (message: string) => logger.info(message.trim()) },
    }),
  );
}

// Routes
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'EOM Backend API is running',
    docs: `${env.API_PREFIX}/health`,
  });
});

app.use(env.API_PREFIX, routes);

// 404 + error handling (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
