import Fastify from 'fastify';
import { inventoryRoutes } from './src/routes/inventory.js';

const app = Fastify({ logger: true });

async function run() {
  app.register(inventoryRoutes, { prefix: '/api/inventory' });
  
  const response = await app.inject({
    method: 'GET',
    url: '/api/inventory/categories'
  });
  
  console.log('Status Code:', response.statusCode);
  console.log('Response Body:', response.body);
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
