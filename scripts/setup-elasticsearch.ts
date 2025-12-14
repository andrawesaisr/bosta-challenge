import { createIndex, initializeElasticsearch } from '../src/config/elasticsearch';
import { Logger } from '../src/shared/utils/logger';

const logger = new Logger('SetupElasticsearch');

async function setup() {
  try {
    logger.info('Initializing Elasticsearch...');
    await initializeElasticsearch();

    logger.info('Creating products index...');
    await createIndex();

    logger.info('Setup completed successfully!');
    process.exit(0);
  } catch (error) {
    logger.error('Setup failed', error);
    process.exit(1);
  }
}

setup();
