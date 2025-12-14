import { app } from './app';
import { environment } from './config/environment';
import { initializeElasticsearch, createIndex } from './config/elasticsearch';
import { Logger } from './shared/utils/logger';

const logger = new Logger('Server');

async function bootstrap() {
  try {
    logger.info('Initializing Elasticsearch...');
    await initializeElasticsearch();
    await createIndex();

    app.listen(environment.port, () => {
      logger.info(`Server running on port ${environment.port}`);
    });
  } catch (error) {
    logger.error('Failed to bootstrap server', error);
    process.exit(1);
  }
}

bootstrap();
