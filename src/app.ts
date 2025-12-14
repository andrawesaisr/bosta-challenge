import express from 'express';
import { errorHandler } from './shared/middleware/error-handler';
import searchRoutes from './modules/search/search.routes';
import { Logger } from './shared/utils/logger';

const logger = new Logger('App');

export const app = express();

app.use(express.json());

app.use('/api/v1/search', searchRoutes);

app.get('/health', (req, res) => {
  res.json({ success: true, data: { status: 'healthy' } });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint not found'
    }
  });
});

app.use(errorHandler);

logger.info('Express app configured');
