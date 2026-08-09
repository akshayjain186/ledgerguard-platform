# LedgerGuard Production Deployment Guide

## Deployment Architectures Supported:
1. **Docker Compose & NGINX (On-Premises / AWS EC2)**
2. **Hybrid Cloud: Backend on AWS EC2, Frontend on Vercel, MongoDB Atlas, Redis Cloud**

---

### Option 1: One-Click Docker Compose Deployment

#### Prerequisites:
- Docker & Docker Compose installed on host
- Ports 80 (HTTP) and 443 (HTTPS) open on firewall / security group

#### Execution:
```bash
# 1. Clone repository
git clone https://github.com/your-org/ledgerguard-platform.git
cd ledgerguard-platform

# 2. Copy environment configuration
cp .env.example .env

# 3. Launch the complete containerized stack
docker compose up -d --build

# 4. Verify healthy services
docker compose ps
```

The stack automatically boots:
- NGINX Reverse Proxy on Port 80
- React 19 Frontend SPA
- Express TypeScript API Backend on Port 5000
- MongoDB 7.0 Replica-Ready Cluster
- Redis 7.2 Distributed Lock Server

---

### Option 2: AWS EC2 + MongoDB Atlas + Redis Cloud

#### 1. MongoDB Atlas Setup:
1. Create an M10+ Dedicated Cluster on MongoDB Atlas.
2. In Network Access, allow your AWS EC2 Elastic IP.
3. Configure connection string:
   ```env
   MONGODB_MASTER_URI=mongodb+srv://admin:PASSWORD@cluster.mongodb.net/ledgerguard_master?retryWrites=true&w=majority
   MONGODB_TENANT_BASE_URI=mongodb+srv://admin:PASSWORD@cluster.mongodb.net
   ```

#### 2. Redis Cloud Setup:
1. Create a Redis Cloud instance.
2. Configure credentials:
   ```env
   REDIS_HOST=redis-12345.c10.us-east-1-2.ec2.cloud.redislabs.com
   REDIS_PORT=12345
   REDIS_PASSWORD=YOUR_STRONG_PASSWORD
   ```

#### 3. Deploy Frontend on Vercel:
1. Set root directory to `frontend/`.
2. Framework preset: **Vite**.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Add Environment Variable: `VITE_API_URL=https://api.yourdomain.com`.
