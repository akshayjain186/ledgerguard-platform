# LedgerGuard Entity Relationship & Schema Specification

## 1. Master Database Schema (`ledgerguard_master`)

```mermaid
erDiagram
    TENANTS {
        string tenantId PK "Unique Tenant ID (ten_xxx)"
        string name "Organization Name"
        string slug "Unique URL Slug"
        string databaseName "Dedicated Mongo DB Name"
        string adminEmail "Admin Contact"
        string status "ACTIVE | SUSPENDED | DELETED"
        string plan "STARTER | PROFESSIONAL | ENTERPRISE"
        date createdAt
    }

    MASTER_USERS {
        string userId PK "Unique User ID (usr_xxx)"
        string email "Login Email"
        string passwordHash "Bcrypt Hashed Password"
        string name "Full Name"
        string role "SUPER_ADMIN | TENANT_ADMIN | MANAGER | EMPLOYEE | VIEWER"
        string tenantId FK "Assigned Tenant ID"
        string tenantSlug "Assigned Slug"
        boolean isActive
        date lastLoginAt
    }

    GLOBAL_AUDIT_LOGS {
        string _id PK
        string tenantId "Tenant Context"
        string action "Audit Action Type"
        string actorEmail "Actor Email"
        string severity "INFO | WARNING | SECURITY | CRITICAL"
        string resourceType "INVOICE | PAYMENT | TENANT"
        string resourceId "Target ID"
        json details "Event Metadata"
        date timestamp
    }

    TENANTS ||--o{ MASTER_USERS : "provisions"
    TENANTS ||--o{ GLOBAL_AUDIT_LOGS : "generates"
```

---

## 2. Isolated Tenant Database Schema (`ledgerguard_tenant_<slug>`)

```mermaid
erDiagram
    CUSTOMERS {
        string customerId PK "CUST-0001"
        string name "Company / Client Name"
        string email "Billing Email"
        string taxNumber "GSTIN / VAT / EIN"
        string currency "USD | EUR | INR"
        number totalInvoiced
        number totalPaid
        number outstandingBalance
    }

    INVOICES {
        string invoiceNumber PK "INV-2026-00001"
        objectId customerId FK
        string customerName
        string status "ISSUED | PAID | PARTIAL | REFUNDED"
        string currency
        date dueDate
        array lineItems "Description, Qty, UnitPrice, TaxRate"
        number subtotal
        number taxTotal
        number totalAmount
        number amountPaid
        number balanceDue
        string checksum "SHA-256 State Hash"
    }

    PAYMENTS {
        string paymentId PK "PAY-2026-00001"
        objectId invoiceId FK
        string idempotencyKey "Unique Lock Key"
        number amount
        string status "SUCCEEDED | FAILED | REFUNDED"
        string paymentMethod "STRIPE | ACH | CRYPTO"
        string transactionReference
        array refunds "Refund ID, Amount, Reason"
    }

    LEDGER_ENTRIES {
        string entryId PK "LED-2026-0001"
        string transactionId "Transaction Correlation Group"
        string account "CASH | A/R | REVENUE | TAX_PAYABLE"
        string type "DEBIT | CREDIT"
        number amount
        string referenceId "Invoice or Payment ID"
        string hash "SHA-256 Merkle Block Hash"
        string previousHash "Previous Block Hash"
    }

    WEBHOOK_LOGS {
        string eventId PK "evt_xxx"
        string eventType "payment.succeeded | refund.completed"
        json payload
        string signature "HMAC-SHA256"
        string status "DELIVERED | FAILED"
    }

    CUSTOMERS ||--o{ INVOICES : "receives"
    INVOICES ||--o{ PAYMENTS : "settles"
    PAYMENTS ||--o{ LEDGER_ENTRIES : "generates"
    INVOICES ||--o{ LEDGER_ENTRIES : "posts"
```
