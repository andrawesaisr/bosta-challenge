import { elasticsearchClient } from '../../config/elasticsearch';
import { SearchFilters, ProductDocument } from '../../shared/types';
import { Logger } from '../../shared/utils/logger';

const logger = new Logger('SearchService');

export class SearchService {
  async search(filters: SearchFilters) {
    const page = filters.page || 1;
    const limit = Math.min(filters.limit || 20, 100);
    const offset = (page - 1) * limit;

    const must: any[] = [];
    const filterClauses: any[] = [{ term: { status: 'active' } }];

    if (filters.q) {
      must.push({
        multi_match: {
          query: filters.q,
          fields: ['name^3', 'description', 'brand^2', 'category.name'],
          type: 'best_fields',
          fuzziness: 'AUTO'
        }
      });
    }

    if (filters.category) {
      filterClauses.push({
        term: { 'category.name': { value: filters.category, case_insensitive: true } }
      });
    }

    if (filters.supplier_id) {
      filterClauses.push({
        term: { 'supplier.id': filters.supplier_id }
      });
    }

    if (filters.min_price !== undefined || filters.max_price !== undefined) {
      const priceRange: any = {};
      if (filters.min_price !== undefined) {
        priceRange.gte = filters.min_price;
      }
      if (filters.max_price !== undefined) {
        priceRange.lte = filters.max_price;
      }

      filterClauses.push({
        nested: {
          path: 'variants',
          query: {
            range: {
              'variants.price': priceRange
            }
          }
        }
      });
    }

    if (filters.in_stock) {
      filterClauses.push({
        nested: {
          path: 'variants',
          query: {
            range: {
              'variants.stock_quantity': { gt: 0 }
            }
          }
        }
      });
    }

    if (filters.attributes) {
      const attributeMust: any[] = [];
      for (const [key, value] of Object.entries(filters.attributes)) {
        attributeMust.push({
          term: {
            [`variants.attributes.${key}.keyword`]: value
          }
        });
      }

      if (attributeMust.length > 0) {
        filterClauses.push({
          nested: {
            path: 'variants',
            query: {
              bool: { must: attributeMust }
            }
          }
        });
      }
    }

    let sort: any[] = [];
    switch (filters.sort_by) {
      case 'price_asc':
        sort = [{ 'variants.price': { order: 'asc', nested: { path: 'variants' } } }];
        break;
      case 'price_desc':
        sort = [{ 'variants.price': { order: 'desc', nested: { path: 'variants' } } }];
        break;
      case 'newest':
        sort = [{ created_at: { order: 'desc' } }];
        break;
      case 'best_selling':
        sort = [{ total_sales: { order: 'desc' } }];
        break;
      default:
        sort = filters.q ? [{ _score: { order: 'desc' } }] : [{ created_at: { order: 'desc' } }];
    }

    const query: any = filters.q
      ? {
          function_score: {
            query: {
              bool: {
                must: must.length > 0 ? must : [{ match_all: {} }],
                filter: filterClauses
              }
            },
            functions: [
              {
                field_value_factor: {
                  field: 'total_sales',
                  factor: 1.2,
                  modifier: 'log1p' as const,
                  missing: 0
                }
              }
            ],
            score_mode: 'multiply' as const,
            boost_mode: 'multiply' as const
          }
        }
      : {
          bool: {
            must: must.length > 0 ? must : [{ match_all: {} }],
            filter: filterClauses
          }
        };

    try {
      const searchResult = await elasticsearchClient.search<any>({
        index: 'products',
        size: limit,
        from: offset,
        query,
        sort,
        aggs: {
          categories: {
            terms: {
              field: 'category.name',
              size: 10
            }
          },
          price_ranges: {
            range: {
              field: 'variants.price',
              ranges: [
                { to: 100 },
                { from: 100, to: 500 },
                { from: 500, to: 1000 },
                { from: 1000 }
              ]
            }
          }
        }
      });

      const products = searchResult.hits.hits.map((hit) => hit._source as ProductDocument);
      const total = (searchResult.hits.total as { value: number }).value;

      const facets = {
        categories: (searchResult.aggregations?.categories as any)?.buckets?.map((bucket: any) => ({
          name: bucket.key,
          count: bucket.doc_count
        })) || [],
        price_ranges: (searchResult.aggregations?.price_ranges as any)?.buckets?.map((bucket: any) => ({
          range: bucket.key,
          count: bucket.doc_count
        })) || [],
        attributes: {}
      };

      return {
        products,
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.ceil(total / limit)
        },
        facets
      };
    } catch (error) {
      logger.error('Search error', error);
      throw error;
    }
  }
}
