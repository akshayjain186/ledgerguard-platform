<div align="center">

# 🛡️ LedgerGuard

### Enterprise Multi-Tenant Zero-Knowledge Billing Engine

[![CI/CD Pipeline](https://img.shields.io/badge/CI%2FCD-Passing-emerald.svg)](https://github.com/your-org/ledgerguard-platform/actions)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node.js-v22+-339933.svg?logo=node.js)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-19-61dafb.svg?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg?logo=typescript)](https://www.typescriptlang.org/)
[![Security](https://img.shields.io/badge/Security-RSA--256%20%7C%20ACID-8b5cf6.svg)](docs/SECURITY.md)

</div>

---

## 🌟 Executive Overview

**LedgerGuard** is an enterprise-grade SaaS billing and financial ledger platform designed for high-concurrency, zero-knowledge multi-tenancy. Every tenant organization is provisioned with a **physically isolated MongoDB database**, preventing any cross-tenant data leakage.

Financial operations are guarded by **Redis Distributed Locks**, **Idempotency Key validation**, and **MongoDB Multi-Document ACID Transactions with instant automatic rollback on failure**.

---

## 🚀 Key Architectural Features

- **Dynamic Database Connection Pool**: Runtime connection switching and pooling to isolated per-tenant MongoDB databases (`ledgerguard_tenant_<slug>`) with idle eviction.
- **Idempotent Ledger Engine**: Prevents double-charging under high-concurrency race conditions using Redis distributed locks and unique event hash tracking.
- **Multi-Document ACID Rollback**: Automatically reverts invoice balances and customer ledgers if payment gateway timeouts or network faults occur.
- **Asymmetric Cryptography (RSA-256)**: RS256 JWT authentication, public JWKS endpoint (`/.well-known/jwks.json`), and cryptographic payload signing/verification.
- **Dynamic Invoicing Suite**: Automatic sequential invoice numbers per tenant, line items, dynamic GST/VAT taxes, discounts, and print/PDF export.
- **Payment & Refund Gateway**: Simulated payment gateway with configurable failure modes, partial/full refunds, and HMAC-signed webhook dispatch.
- **Real-Time Analytics Pipeline**: MongoDB aggregation pipelines calculating real-time revenue trends, invoice status breakdown, and AR aging buckets.
- **Tamper-Proof Audit Trail**: Complete SHA-256 chained audit logs recording all actions with actor IP, User-Agent, and payload diffs.
- **Modern React 19 Frontend**: Built with Vite, TypeScript, Tailwind CSS, Redux Toolkit, React Query, and Chart.js featuring an interactive **Concurrency & Rollback Test Bench**.

---

## ⚡ Quick Start

### Prerequisites
- Node.js v20+ or Docker & Docker Compose
- MongoDB & Redis (or runs seamlessly using embedded In-Memory servers for instant local testing!)

### Local Development Setup

```bash
# 1. Clone the repository
git clone https://github.com/your-org/ledgerguard-platform.git
cd ledgerguard-platform

# 2. Copy environment template
cp .env.example .env

# 3. Install backend & frontend dependencies
npm --prefix backend install
npm --prefix frontend install

# 4. Launch Backend & Frontend concurrently
npm run dev
```

- **Frontend Application**: `http://localhost:5173`
- **Backend API Gateway**: `http://localhost:5000/api/v1`
- **Swagger API Documentation**: `http://localhost:5000/api-docs`
- **Public JWKS Endpoint**: `http://localhost:5000/api/v1/security/jwks.json`

---

## 🔑 Demo Access Credentials

The database seeder automatically configures the following demo accounts:

| Role | Email | Password | Database Scope |
|---|---|---|---|
| **Super Admin** | `superadmin@ledgerguard.io` | `Password123!` | Global Master DB (All Tenant DBs) |
| **Acme Corp Admin** | `admin@acme.com` | `Password123!` | Isolated DB: `ledgerguard_tenant_acme_corp` |
| **Cyberdyne Admin** | `admin@cyberdyne.com` | `Password123!` | Isolated DB: `ledgerguard_tenant_cyberdyne` |

---

## 🧪 Automated Testing Suite

LedgerGuard includes comprehensive unit and integration test suites:

```bash
# Run all backend tests
npm run test:backend

# Run with test coverage
npm --prefix backend run test:coverage
```

### Test Coverage Highlights:
- Dynamic multi-tenant database isolation validation
- Redis distributed lock race condition and double-payment prevention
- MongoDB multi-document ACID rollback verification
- RSA-256 asymmetric signature and RS256 token verification

---

## 🐳 Docker Deployment

```bash
# Launch entire production stack (Mongo, Redis, API, Frontend, NGINX)
docker compose up -d --build
```

Access the unified NGINX gateway at `http://localhost`.

---

## 📖 Detailed Enterprise Documentation

- 📐 [Architecture Specification](docs/ARCHITECTURE.md)
- 🗄️ [Entity Relationship Diagram (ERD)](docs/ERD.md)
- 📡 [REST API Catalog](docs/API_DOCUMENTATION.md)
- 🔒 [Security & Cryptography Model](docs/SECURITY.md)
- ☁️ [Production Deployment Guide](docs/DEPLOYMENT_GUIDE.md)

---

## 📄 License
This project is licensed under the MIT License.
