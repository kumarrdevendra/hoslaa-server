import { env } from '@/config/env';
import { connectRedis } from '@/config/redis';
import { logger } from '@/utils/logger';

const startServer = async (): Promise<void> => {
  try {
    await connectRedis();

    const { app } = await import('./app');
    const port: number = env.PORT;

    app.listen(port, () => {
      logger.info(
        `${env.APP_NAME} running on ${env.APP_URL} (env: ${env.NODE_ENV})`
      );
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      logger.error(`Server failed to start: ${error.message}`);
    } else {
      logger.error('Server failed to start: Unknown error');
    }
    process.exit(1);
  }
};

void startServer();
