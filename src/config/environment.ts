export const environment = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  elasticsearchUrl: process.env.ELASTICSEARCH_URL || 'http://localhost:9200'
};
