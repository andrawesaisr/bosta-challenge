# Product Catalog Search Service – System Design

## 1. Overview
Single responsibility: expose `/api/v1/search` so storefronts can search a large catalog and see best-selling items first. The service is stateless (Node.js + Express) and delegates all search work to Elasticsearch. Product data—variants included—is already indexed, either by an external pipeline or by loading the provided sample dataset.

## 2. Architecture

```
Clients → API Gateway / LB → Search Service (Node.js)
                                   │
                                   └─► Elasticsearch (products index)
```

- The search service handles HTTP, validates query params, builds Elasticsearch DSL, and returns a normalized response (products + pagination + facets).
- No other components exist in this scope; we assume ingest/sync is handled elsewhere.
- Scaling the API is as simple as adding more instances behind the load balancer.

## 3. Database Design (Elasticsearch Index)

Products live in a single Elasticsearch index named `products`. Each document contains the base product and all of its variants:

```json
{
  "id": "product-2",
  "name": "Running Shoes",
  "description": "Comfortable and durable running shoes",
  "brand": "Nike",
  "category": { "id": 4, "name": "Sports" },
  "supplier": { "id": "supplier-3", "name": "SportsGear" },
  "base_attributes": {},
  "variants": [
    {
      "id": "variant-2a",
      "sku": "RS-001-7",
      "name": "Size 7",
      "price": 89.99,
      "attributes": { "size": "7" },
      "stock_quantity": 100
    }
  ],
  "total_sales": 12000,
  "status": "active",
  "created_at": "2024-02-04T09:15:00.000Z"
}
```

Key mapping decisions (`scripts/setup-elasticsearch.ts`):
- `name`, `description`, `brand` → `text` fields with keyword sub-fields for filtering.
- `category.name`, `supplier.name` → `keyword` for exact filters/aggregations.
- `variants` → `nested` type so price and attribute filters stay scoped to each variant.
- `variants.attributes.*` → dynamic text + keyword fields so arbitrary attributes (color, size…) are filterable.
- `total_sales` → integer used for ranking (function score boost).
- `created_at` → date to support `sort_by=newest`.

## 4. Infrastructure

**Local / Dev**
- Docker Compose spins up two containers: the search service and a single-node Elasticsearch (`docker-compose.yml`).  
- `npm run setup:elasticsearch` creates the index/mapping, and `scripts/sample-data.json` can be bulk-loaded for quick testing.

**Production**
- Run multiple instances of the search service (Docker/Kubernetes/ECS) behind a load balancer or API gateway.  
- Configure via environment variables (`ELASTICSEARCH_URL`, `PORT`, `NODE_ENV`).  
- Elasticsearch should be a managed or self-managed cluster (≥3 data nodes, replication factor ≥1, snapshots enabled).  
- Network policy: API ↔ Elasticsearch over a private network; Elasticsearch should not be internet-facing.  
- Monitoring: capture request metrics on the API, watch Elasticsearch cluster health, shard status, and query latency.

That's the entire design: one stateless service, one well-defined index, and infrastructure sized for horizontal growth as catalog volume or search traffic increases.

## 5. Database Schema

The products index stores each product as a document with its variants nested inside:

```
Product Document
├── id (keyword)
├── name (text + keyword)
├── description (text)
├── brand (keyword)
├── category
│   ├── id (integer)
│   └── name (keyword)
├── supplier
│   ├── id (keyword)
│   └── name (keyword)
├── base_attributes (object, dynamic)
├── variants [] (nested)
│   ├── id (keyword)
│   ├── sku (keyword)
│   ├── name (text)
│   ├── price (float)
│   ├── attributes (object, dynamic)
│   │   ├── color (text + keyword)
│   │   ├── size (text + keyword)
│   │   └── ... (any custom attributes)
│   └── stock_quantity (integer)
├── total_sales (integer)
├── status (keyword)
└── created_at (date)
```

**Key design decisions:**
- Nested variants allow querying across variant-specific fields (price, attributes) while maintaining relationship to parent product
- Dynamic attributes support arbitrary product properties without schema changes
- Text fields with keyword sub-fields enable both full-text search and exact filtering
- total_sales field powers best-selling ranking via function_score boost

## 6. Assumptions

The following assumptions were made during the design:

1. **Read-heavy workload** - Search operations vastly outnumber writes, so optimizing for read performance is the priority

2. **Pre-indexed data** - Products are already indexed in Elasticsearch by an external ingestion pipeline. This service only handles search, not product creation/updates

3. **Single language** - All product data is in English. Internationalization (i18n) is not in scope

4. **Active products only** - Search results only show products with `status: "active"`. Inactive products are filtered out

5. **Eventual consistency** - Small delays (1-2 seconds) between product updates and search visibility are acceptable due to Elasticsearch's refresh interval

6. **Supplier management** - Each supplier manages their own product catalog. Products from different suppliers are treated as separate entities even if they're similar

7. **Variant independence** - When filtering by price or attributes, if any variant matches the criteria, the entire product is returned

8. **Category structure** - Categories are flat (no hierarchy). If nested categories are needed, the schema would need category.path or similar

9. **Authentication handled upstream** - API gateway or load balancer handles authentication/authorization. This service assumes requests are already authenticated

10. **No personalization** - Search results are the same for all users. User-specific ranking (based on history, preferences) is not implemented

11. **Scale expectations** - 50M products, 10M MAU, ~100M searches/month (~40 QPS average, ~200 QPS peak)

12. **Data freshness** - Product data updates (price changes, stock) can take up to 5 seconds to appear in search results

## 7. Questions & Answers

### Q1: What would you change if ranking was based on most viewed items or best reviewed?

For views, add a `view_count` field with time decay so recent views matter more, and set up a separate service to track and sync view events to Elasticsearch.

For reviews, add `average_rating` and `review_count` fields, then score using something like `rating * log(review_count + 1)` to balance quality vs quantity.

### Q2: How would you link relevant products together?

Best approach is tracking user behavior—"people who viewed X also viewed Y"—and building product relationships from session data with a nightly batch job.

For new products without behavioral data, fall back to content similarity using Elasticsearch's "More Like This" query or embeddings-based semantic search.

### Q3: How would you secure this service?

Use API Gateway with JWT auth, rate limiting per API key, and keep Elasticsearch in a private subnet with no public access. Sanitize all query inputs to prevent injection attacks.

Add WAF/CloudFlare for DDoS protection, store secrets in Vault or Secrets Manager, and log everything with alerts on suspicious patterns.

### Q4: What type of servers would be needed? RAM or CPU optimized?

API layer needs CPU-optimized instances (like AWS c7g)—it's lightweight work and mostly waiting on Elasticsearch anyway.

Elasticsearch needs RAM-optimized instances (like AWS r7g, 32GB+ each)—it relies heavily on heap and filesystem cache to avoid disk I/O.

