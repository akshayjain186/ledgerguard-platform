# LedgerGuard Architecture Specification

## Dynamic Multi-Tenant Zero-Knowledge Billing Engine

### 1. Architectural Philosophy
Enterprise SaaS applications require non-negotiable data isolation and fail-proof billing ledgers. Shared databases risk catastrophic data leaks between clients, while network drops during financial transactions can result in double-charging or corrupt ledger states.

LedgerGuard solves this with three core architectural pillars:
1. **Absolute Multi-Tenant Database Isolation**: Every tenant is dynamically assigned a physically distinct MongoDB database (`ledgerguard_tenant_<slug>`).
2. **Idempotency & Concurrency Guard (Redis Distributed Locks)**: Redis locks prevent race conditions, and cryptographic `Idempotency-Key` headers prevent duplicate charges under concurrent network bursts.
3. **Multi-Document ACID Rollback & Double-Entry Accounting**: Financial transactions execute inside MongoDB client sessions with automatic instant rollback on failure.

---

### 2. High-Level System Architecture

```mermaid
graph TD
    Client["React 19 + TypeScript Frontend"]
    NGINX["NGINX Gateway / SSL Termination"]
    Gateway["Express API Gateway & Security Layer"]
    RSA["RSA-256 Asymmetric Crypto Engine"]
    RedisPool[("Redis: Distributed Locks & Idempotency Cache")]
    MasterDB[("MongoDB: Master Database (Tenants, Global Auth)")]
    ConnManager["Dynamic Mongoose Connection Pool Manager"]
    TenantDbA[("MongoDB: Tenant A Database (ACM)")]
    TenantDbB[("MongoDB: Tenant B Database (CYB)")]

    Client -->|HTTPS / RS256 Auth| NGINX
    NGINX -->|Reverse Proxy| Gateway
    Gateway --> RSA
    Gateway --> RedisPool
    Gateway -->|Tenant Resolution| MasterDB
    Gateway -->|Dynamic Routing| ConnManager
    ConnManager -->|Isolated Session| TenantDbA
    ConnManager -->|Isolated Session| TenantDbB
```

---

### 3. Dynamic Database Connection Lifecycle
1. **Tenant Context Resolution**: When an incoming request reaches `resolveTenant` middleware, it extracts tenant identity from the verified RS256 JWT (`req.user.tenantSlug`) or `x-tenant-id` header.
2. **Pool Lookup**: The `TenantConnectionManager` checks its internal connection cache.
3. **Runtime Connection Bootstrapping**: If not present, a new dedicated Mongoose connection is established to the tenant's isolated MongoDB database.
4. **Schema Binding**: Tenant schemas (`Invoice`, `Payment`, `LedgerEntry`, `Customer`, `TenantSetting`, `AuditLog`, `WebhookLog`) are dynamically bound to the connection handle.
5. **Zero Data Leakage**: Operations execute exclusively against `req.tenantModels`, preventing cross-tenant querying.
6. **Idle Eviction**: Connections idle for more than 5 minutes are cleanly disconnected to conserve system resources.

---

### 4. Double-Payment Prevention & ACID Rollback Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Gateway as API Gateway
    participant Redis as Redis Lock Engine
    participant MongoDB as Tenant Isolated DB
    participant Ledger as Double-Entry Ledger

    Client->>Gateway: POST /payments/charge (Idempotency-Key: K1, Invoice: INV-01)
    Gateway->>Redis: Check Idempotency Cache for K1
    alt Idempotency Hit (Completed)
        Redis-->>Gateway: Return Cached Response
        Gateway-->>Client: 200 OK (idempotentReplay: true)
    else In-Flight Duplicate
        Redis-->>Gateway: State: PROCESSING
        Gateway-->>Client: 409 Conflict (IDEMPOTENCY_CONFLICT)
    else New Request
        Gateway->>Redis: Acquire Lock (lock:tenant:T1:invoice:INV-01)
        alt Lock Failed (Concurrency Race)
            Gateway-->>Client: 423 Locked (CONCURRENCY_LOCK_FAILED)
        else Lock Acquired
            Gateway->>MongoDB: Start Multi-Document Session & Transaction
            Gateway->>MongoDB: Update Invoice Balance & Paid Amount
            Gateway->>MongoDB: Create Payment Record
            Gateway->>Ledger: Append Debit/Credit Entries with SHA-256 Hash
            alt Transaction Error / Simulated Fault
                Gateway->>MongoDB: Abort Transaction & Instant Rollback
                Gateway->>Redis: Del Idempotency Marker & Release Lock
                Gateway-->>Client: 400 Rollback (TRANSACTION_ROLLBACK)
            else Success
                Gateway->>MongoDB: Commit Transaction
                Gateway->>Redis: Store Completed Idempotency Payload
                Gateway->>Redis: Release Lock (Lua Script)
                Gateway-->>Client: 200 OK (Payment Succeeded)
            end
        end
    end
```
