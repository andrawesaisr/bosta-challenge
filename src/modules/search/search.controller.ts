import { Request, Response, NextFunction } from 'express';
import { SearchService } from './search.service';
import { SearchFilters } from '../../shared/types';

const searchService = new SearchService();

export class SearchController {
  async search(req: Request, res: Response, next: NextFunction) {
    try {
      const filters: SearchFilters = {
        q: req.query.q as string,
        category: req.query.category as string,
        supplier_id: req.query.supplier_id as string,
        min_price: req.query.min_price ? parseFloat(req.query.min_price as string) : undefined,
        max_price: req.query.max_price ? parseFloat(req.query.max_price as string) : undefined,
        in_stock: req.query.in_stock === 'true',
        page: req.query.page ? parseInt(req.query.page as string) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        sort_by: (req.query.sort_by as any) || 'relevance',
        attributes: this.parseAttributes(req.query)
      };

      const result = await searchService.search(filters);

      res.json({
        success: true,
        data: {
          products: result.products,
          pagination: result.pagination,
          facets: result.facets
        }
      });
    } catch (error) {
      next(error);
    }
  }

  private parseAttributes(query: any): Record<string, string> {
    const attributes: Record<string, string> = {};

    if (query.attributes && typeof query.attributes === 'object' && !Array.isArray(query.attributes)) {
      for (const [key, value] of Object.entries(query.attributes)) {
        if (typeof value === 'string' && value.length > 0) {
          attributes[key] = value;
        }
      }
    }

    for (const [key, value] of Object.entries(query)) {
      if (key.startsWith('attributes[') && key.endsWith(']')) {
        const attrKey = key.slice(11, -1);
        attributes[attrKey] = value as string;
      }
    }

    return attributes;
  }
}
