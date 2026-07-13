import app from './app';
import { env } from '@config/env';
import { connectDB, disconnectDB } from '@config/db';
import { logger } from '@config/logger';

let server: ReturnType<typeof app.listen>;

const start = async (): Promise<void> => {
  await connectDB();

  server = app.listen(env.PORT, () => {
    logger.info(`Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
    logger.info(`API base: http://localhost:${env.PORT}${env.API_PREFIX}`);
  });
};

const shutdown = async (signal: string): Promise<void> => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      logger.info('Server closed. Process exiting.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled Rejection: ${reason}`);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err.stack ?? err.message}`);
  process.exit(1);
});

start();
