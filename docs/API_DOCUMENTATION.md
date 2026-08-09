# LedgerGuard REST API Catalog

All endpoints are prefixed with `/api/v1`. Interactive OpenAPI / Swagger UI is available at `/api-docs`.

---

## 1. Authentication Endpoints

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/auth/signup` | Register user & provision isolated tenant DB | No |
| `POST` | `/auth/login` | Authenticate with bcrypt & issue RS256 JWTs | No |
| `POST` | `/auth/refresh-token` | Rotate refresh token with reuse protection | No |
| `POST` | `/auth/switch-tenant` | Switch active tenant organization context | Yes |
| `POST` | `/auth/forgot-password` | Generate password reset token | No |
| `POST` | `/auth/reset-password` | Reset password using verified token | No |
| `GET` | `/auth/me` | Fetch authenticated user profile & tenant context | Yes |

---

## 2. Multi-Tenant Database Endpoints

| Method | Endpoint | Description | Role Required |
|---|---|---|---|
| `POST` | `/tenants` | Provision new isolated tenant MongoDB database | `SUPER_ADMIN` |
| `GET` | `/tenants` | List all tenant organizations with DB metrics | Authenticated |
| `GET` | `/tenants/:idOrSlug` | Retrieve tenant details & collection stats | Authenticated |
| `PUT` | `/tenants/:id/suspend` | Suspend tenant & disconnect connection pool | `SUPER_ADMIN` |
| `PUT` | `/tenants/:id/activate` | Activate tenant organization | `SUPER_ADMIN` |
| `GET` | `/tenants/diagnostics/pools`| Real-time Mongoose connection pool diagnostics | `SUPER_ADMIN` |
| `POST` | `/tenants/audit/isolation-test`| Run Zero-Knowledge cross-tenant isolation audit | `SUPER_ADMIN` |

---

## 3. Invoices & Billing Endpoints

| Method | Endpoint | Description | Headers Required |
|---|---|---|---|
| `POST` | `/invoices` | Create invoice with automatic sequence & ledger entries | `x-tenant-id`, `Bearer` |
| `GET` | `/invoices` | List paginated invoices with search and filters | `x-tenant-id`, `Bearer` |
| `GET` | `/invoices/:id` | Get formatted invoice detail & payment history | `x-tenant-id`, `Bearer` |
| `PUT` | `/invoices/:id/cancel` | Cancel unpaid invoice and revert A/R ledger | `x-tenant-id`, `Bearer` |

---

## 4. Payments, Refunds & Ledger Endpoints

| Method | Endpoint | Description | Headers Required |
|---|---|---|---|
| `POST` | `/payments/charge` | Process idempotent payment with Redis lock | `idempotency-key`, `x-tenant-id` |
| `POST` | `/payments/refund` | Execute full or partial ACID refund | `x-tenant-id`, `Bearer` |
| `GET` | `/payments` | List payment transactions | `x-tenant-id`, `Bearer` |
| `GET` | `/payments/webhooks/logs`| Inspect dispatched webhook logs | `x-tenant-id`, `Bearer` |
| `GET` | `/ledger` | Stream immutable double-entry postings | `x-tenant-id`, `Bearer` |
| `GET` | `/ledger/integrity/verify`| Verify SHA-256 Merkle chain hash validity | `x-tenant-id`, `Bearer` |
| `POST` | `/ledger/simulate/concurrency` | Fire concurrent burst requests test bench | `x-tenant-id`, `Bearer` |

---

## 5. Security & Cryptographic Endpoints

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/security/jwks.json` | Public JWKS JSON for RS256 token verification | No |
| `GET` | `/security/public-key` | Active 2048-bit RSA SPKI public key & fingerprint | No |
| `POST` | `/security/sign-payload` | Asymmetrically sign payload with RSA private key | Yes |
| `POST` | `/security/verify-signature` | Verify cryptographic payload authenticity | Yes |
| `GET` | `/security/permissions` | Get RBAC permission matrix for session | Yes |
