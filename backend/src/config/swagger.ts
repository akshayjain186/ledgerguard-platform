import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env';

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'LedgerGuard Enterprise Multi-Tenant Zero-Knowledge Billing Engine API',
    version: '1.0.0',
    description: `
### LedgerGuard API Architecture
LedgerGuard provides zero-knowledge multi-tenant database isolation, Redis distributed locks, MongoDB multi-document ACID transactions, and RSA-256 asymmetric authentication.

#### Key Security Headers:
- **Authorization**: \`Bearer <RS256_JWT_TOKEN>\`
- **x-tenant-id**: Tenant slug or UUID (required for tenant-isolated data operations)
- **idempotency-key**: UUID or unique string (required for payment operations to prevent double-charging)
- **x-payload-signature**: RSA/HMAC signature for cryptographic verification
    `,
    contact: {
      name: 'LedgerGuard Engineering',
      email: 'security@ledgerguard.io',
    },
  },
  servers: [
    {
      url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
      description: 'Local Development API Gateway',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT (RS256)',
      },
      TenantHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'x-tenant-id',
        description: 'Tenant organization slug or identifier',
      },
      IdempotencyHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'idempotency-key',
        description: 'Unique idempotency key for financial safety',
      },
    },
  },
};

const options = {
  swaggerDefinition,
  apis: ['./src/routes/*.ts', './src/controllers/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
