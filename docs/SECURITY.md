# LedgerGuard Enterprise Security & Threat Model

## 1. Zero-Knowledge Multi-Tenant Data Isolation
LedgerGuard guarantees zero cross-tenant data leakage by enforcing **physical database segregation** at the database driver layer:
- Rather than relying on soft filters (e.g. `WHERE tenantId = ?`), every authenticated request binds exclusively to a dedicated Mongoose connection handle connected to `ledgerguard_tenant_<slug>`.
- Cross-tenant queries are physically impossible because each connection handle is strictly bound to that specific database namespace.

---

## 2. RSA-256 Asymmetric Cryptography & JWT Security
- **Algorithm**: RS256 (RSA Signature with SHA-256).
- **Public Key Distribution**: Public keys are exported via a standard JWKS endpoint (`/.well-known/jwks.json` and `/api/v1/security/jwks.json`).
- **Token Rotation & Reuse Detection**: Refresh tokens are stored with a cryptographic family history. If a compromised refresh token is used after rotation, the entire token family is immediately revoked, terminating all sessions.

---

## 3. Idempotency & Concurrency Security (Redlock Pattern)
- High-concurrency payment requests require an `Idempotency-Key` header.
- An atomic distributed lock (`SET NX PX`) in Redis prevents parallel threads from double-charging a customer for the same invoice.
- If concurrent requests collide, subsequent requests either receive the cached idempotent response or are safely rejected with `409 Conflict` / `423 Locked`.

---

## 4. Tamper-Evident SHA-256 Merkle Ledger
- Every financial debit/credit entry computes a SHA-256 hash chaining back to the previous entry's hash (`previousHash`).
- Any manual database tampering breaks the hash chain, immediately flagged by the `/api/v1/ledger/integrity/verify` endpoint.
