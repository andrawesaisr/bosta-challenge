# Product Catalog Search Service

A product catalog microservice for e-commerce platforms with powerful search and filtering capabilities. Built with Node.js, TypeScript, Express, and Elasticsearch.

## What does it do?

This service handles product search with support for:
- Full-text search across product details
- Filtering by category, price, supplier, and custom attributes
- Ranking by best-selling products
- Product variants (like different sizes, colors, etc.)
- Faceted search results

Designed to handle large catalogs (50M+ products) with efficient search performance.

## Tech Stack

- Node.js + TypeScript
- Express.js
- Elasticsearch 8.x
- Docker

## Getting Started

### Prerequisites

You'll need:
- Docker and Docker Compose
- Node.js 18+ (if running locally)

### Running with Docker

1. Clone the repo and navigate to the directory

2. Start everything with docker-compose:
```bash
docker-compose up -d
```

3. Wait about 30 seconds for Elasticsearch to be ready, then initialize the index:
```bash
docker-compose exec product-catalog npm run setup:elasticsearch
```

4. Load some sample data:
```bash
curl -X POST "http://localhost:9200/_bulk" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary "@scripts/sample-data.json"
```

5. Test it out:
```bash
curl "http://localhost:3000/api/v1/search?q=laptop"
```

That's it! The service should be running on port 3000.

## Running Locally (without Docker)

If you prefer to run the service locally:

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file:
```env
PORT=3000
ELASTICSEARCH_URL=http://localhost:9200
NODE_ENV=development
```

3. Start Elasticsearch in Docker:
```bash
docker-compose up -d elasticsearch
```

4. Run the app:
```bash
npm run dev
```

## API Usage

### Search Endpoint

`GET /api/v1/search`

**Common parameters:**
- `q` - Search query (e.g., `q=laptop`)
- `category` - Filter by category (e.g., `category=Electronics`)
- `supplier_id` - Filter by supplier
- `min_price` / `max_price` - Price range filtering
- `attributes[key]` - Filter by variant attributes (e.g., `attributes[color]=Red`)
- `in_stock` - Only show in-stock items (`in_stock=true`)
- `sort_by` - Sort results: `best_selling`, `price_asc`, `price_desc`, `newest`
- `page` / `limit` - Pagination (limit max is 100)

**Response:**
```json
{
  "products": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "total_pages": 8
  },
  "facets": {
    "categories": [...],
    "price_ranges": [...]
  }
}
```

### Examples

Basic search:
```bash
curl "http://localhost:3000/api/v1/search?q=headphones"
```

Get best-selling products:
```bash
curl "http://localhost:3000/api/v1/search?sort_by=best_selling&limit=10"
```

Filter by category and price:
```bash
curl "http://localhost:3000/api/v1/search?category=Electronics&min_price=100&max_price=500"
```

Search with attributes (e.g., red shirts in medium):
```bash
curl "http://localhost:3000/api/v1/search?q=shirt&attributes[color]=Red&attributes[size]=M"
```

## Project Structure

```
src/
  config/          # Elasticsearch client and environment config
  modules/search/  # Search controller, service, and routes
  shared/          # Middleware, types, and utilities
  app.ts           # Express app setup
  server.ts        # Entry point
scripts/           # Setup scripts and sample data
```

## Environment Variables

- `PORT` - Server port (default: 3000)
- `ELASTICSEARCH_URL` - Elasticsearch URL (default: http://elasticsearch:9200)
- `NODE_ENV` - Environment mode

## Troubleshooting

**Can't connect to Elasticsearch?**
```bash
# Check if it's running
curl http://localhost:9200/_cluster/health

# Restart if needed
docker-compose restart elasticsearch
```

**No search results?**
```bash
# Check if products are indexed
curl http://localhost:9200/products/_count

# Re-run setup if needed
docker-compose exec product-catalog npm run setup:elasticsearch
```

**Port already in use?**

Change the port in docker-compose.yml or your .env file.

## Testing

Check out `tests.md` for manual test scenarios you can run to verify everything works.

## Architecture

See `SYSTEM_DESIGN.md` for detailed architecture, database design, and scaling considerations.

## Notes

This was built as part of a technical assessment. The focus was on:
- Clean, maintainable code structure
- Proper TypeScript types
- Scalable architecture
- Production-ready containerization
- Comprehensive search capabilities

The implementation prioritizes search performance and flexibility while keeping the codebase simple and easy to understand.
