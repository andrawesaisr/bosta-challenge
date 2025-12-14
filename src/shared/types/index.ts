export interface ProductDocument {
  id: string;
  name: string;
  description: string | null;
  brand: string | null;
  category: {
    id: number;
    name: string;
  } | null;
  supplier: {
    id: string;
    name: string;
  } | null;
  base_attributes: Record<string, unknown>;
  variants: Array<{
    id: string;
    sku: string;
    name: string;
    price: number;
    attributes: Record<string, string>;
    stock_quantity: number;
  }>;
  total_sales: number;
  status: string;
  created_at: string;
}

export interface SearchFilters {
  q?: string;
  category?: string;
  supplier_id?: string;
  min_price?: number;
  max_price?: number;
  attributes?: Record<string, string>;
  in_stock?: boolean;
  page?: number;
  limit?: number;
  sort_by?: 'relevance' | 'price_asc' | 'price_desc' | 'newest' | 'best_selling';
}

export interface SearchResponse {
  success: boolean;
  data: {
    products: ProductDocument[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
    };
    facets: {
      categories: Array<{ name: string; count: number }>;
      price_ranges: Array<{ range: string; count: number }>;
      attributes: Record<string, Record<string, number>>;
    };
  };
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
  };
}
