import { Client } from '@elastic/elasticsearch';
import { environment } from './environment';
import { Logger } from '../shared/utils/logger';

const logger = new Logger('Elasticsearch');

export const elasticsearchClient = new Client({
  node: environment.elasticsearchUrl
});

export async function initializeElasticsearch() {
  try {
    const health = await elasticsearchClient.cluster.health();
    logger.info('Elasticsearch connected successfully', health);
  } catch (error) {
    logger.error('Failed to connect to Elasticsearch', error);
    process.exit(1);
  }
}

export async function createIndex() {
  try {
    const indexExists = await elasticsearchClient.indices.exists({ index: 'products' });

    if (indexExists) {
      logger.info('Products index already exists');
      return;
    }

    await elasticsearchClient.indices.create({
      index: 'products',
      body: {
        mappings: {
          properties: {
            id: { type: 'keyword' },
            name: {
              type: 'text',
              fields: { keyword: { type: 'keyword' } }
            },
            description: { type: 'text' },
            brand: { type: 'keyword' },
            category: {
              properties: {
                id: { type: 'integer' },
                name: { type: 'keyword' }
              }
            },
            supplier: {
              properties: {
                id: { type: 'keyword' },
                name: { type: 'keyword' }
              }
            },
            base_attributes: { type: 'object', dynamic: true },
            variants: {
              type: 'nested',
              properties: {
                id: { type: 'keyword' },
                sku: { type: 'keyword' },
                name: { type: 'text' },
                price: { type: 'float' },
                attributes: { type: 'object', dynamic: true },
                stock_quantity: { type: 'integer' }
              }
            },
            total_sales: { type: 'integer' },
            status: { type: 'keyword' },
            created_at: { type: 'date' }
          }
        }
      }
    });

    logger.info('Products index created successfully');
  } catch (error) {
    logger.error('Failed to create index', error);
  }
}
