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

That’s the entire design: one stateless service, one well-defined index, and infrastructure sized for horizontal growth as catalog volume or search traffic increases.

