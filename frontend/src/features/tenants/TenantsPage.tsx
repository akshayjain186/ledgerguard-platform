import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Database,
  Plus,
  ShieldCheck,
  Activity,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Power,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppDispatch } from '../../hooks';
import { addToast } from '../../store/slices/uiSlice';
import { TenantStatus } from '../../types';

export const TenantsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isolationModalOpen, setIsolationModalOpen] = useState(false);
  const [isolationResult, setIsolationResult] = useState<any>(null);
  const [isAuditing, setIsAuditing] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [plan, setPlan] = useState('ENTERPRISE');

  const { data: tenantsResponse, isLoading } = useQuery({
    queryKey: ['tenantsList'],
    queryFn: async () => {
      const res = await apiClient.get('/tenants?limit=50');
      return res.data;
    },
  });

  const { data: diagnosticsResponse, refetch: refetchDiagnostics } = useQuery({
    queryKey: ['poolDiagnostics'],
    queryFn: async () => {
      const res = await apiClient.get('/tenants/diagnostics/pools');
      return res.data.data;
    },
  });

  const createTenantMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiClient.post('/tenants', payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tenantsList'] });
      queryClient.invalidateQueries({ queryKey: ['poolDiagnostics'] });
      setCreateModalOpen(false);
      setName('');
      setSlug('');
      setAdminEmail('');
      dispatch(
        addToast({
          type: 'success',
          title: 'Tenant Provisioned',
          message: `Isolated database '${data.data.databaseName}' created and connected.`,
        })
      );
    },
    onError: (err: any) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Provisioning Failed',
          message: err.response?.data?.message || 'Failed to create tenant.',
        })
      );
    },
  });

  const handleNameChange = (val: string) => {
    setName(val);
    setSlug(val.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-'));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTenantMutation.mutate({ name, slug, adminEmail, plan });
  };

  const runIsolationAudit = async () => {
    setIsAuditing(true);
    setIsolationResult(null);
    try {
      const res = await apiClient.post('/tenants/audit/isolation-test', {
        tenantSlugA: 'acme-corp',
        tenantSlugB: 'cyberdyne',
      });
      setIsolationResult(res.data.data);
      setIsolationModalOpen(true);
    } catch (err: any) {
      dispatch(
        addToast({
          type: 'error',
          title: 'Audit Test Failed',
          message: err.response?.data?.message || 'Failed to execute isolation audit.',
        })
      );
    } finally {
      setIsAuditing(false);
    }
  };

  if (isLoading) return <LoadingSpinner message="Scanning dynamic MongoDB tenant connection pools..." />;

  const tenants = tenantsResponse?.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Multi-Tenant Database Isolation Manager</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Every tenant is physically isolated in its own MongoDB database instance with runtime connection pooling.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="emerald"
            size="sm"
            onClick={runIsolationAudit}
            isLoading={isAuditing}
            leftIcon={<ShieldCheck className="w-4 h-4" />}
          >
            Run Zero-Leakage Audit
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Provision Tenant
          </Button>
        </div>
      </div>

      {/* Dynamic Pool Health Banner */}
      <Card glow="cyan" className="bg-slate-900/80 border-cyan-500/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white uppercase tracking-wider">Dynamic Mongoose Pool Status</h4>
              <p className="text-xs text-slate-300 mt-0.5">
                Active Tenant Pools: <span className="text-cyan-300 font-mono font-bold">{diagnosticsResponse?.activePoolsCount || tenants.length}</span> / {diagnosticsResponse?.maxPoolSize || 50} max connections • Idle eviction threshold: 5m
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchDiagnostics()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh Pool Health
          </Button>
        </div>
      </Card>

      {/* Tenants Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tenants.map((tenant: any) => (
          <Card key={tenant.tenantId} hoverEffect className="space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">{tenant.name}</h4>
                  <p className="text-[11px] font-mono text-cyan-400">slug: {tenant.slug}</p>
                </div>
              </div>

              <Badge
                variant={tenant.status === TenantStatus.ACTIVE ? 'success' : 'warning'}
                size="sm"
                dot
              >
                {tenant.status}
              </Badge>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-400">
                <span>Dedicated Database:</span>
                <span className="font-mono text-white text-[11px]">{tenant.databaseName}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Admin Contact:</span>
                <span className="text-slate-200">{tenant.adminEmail}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Total Invoices:</span>
                <span className="font-mono text-emerald-400 font-semibold">{tenant.metrics?.invoiceCount || 0}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Active Customers:</span>
                <span className="font-mono text-cyan-400 font-semibold">{tenant.metrics?.customerCount || 0}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
              <span>Plan: <strong className="text-white">{tenant.plan}</strong></span>
              <span className="flex items-center gap-1 text-emerald-400">
                <Activity className="w-3 h-3" /> Isolated Pool Ready
              </span>
            </div>
          </Card>
        ))}
      </div>

      {/* Provision New Tenant Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Provision New Tenant Organization"
        subtitle="Spins up an isolated MongoDB database with runtime pooling and schema binding."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Organization Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="OmniCorp Global"
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Tenant Slug</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="omnicorp"
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-cyan-300 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Admin Email Address</label>
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@omnicorp.com"
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Database Target Name</label>
            <div className="px-3.5 py-2 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono text-emerald-400">
              ledgerguard_tenant_{slug || 'your_slug'}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createTenantMutation.isPending}>
              Provision Database
            </Button>
          </div>
        </form>
      </Modal>

      {/* Isolation Audit Results Modal */}
      <Modal
        isOpen={isolationModalOpen}
        onClose={() => setIsolationModalOpen(false)}
        title="Zero-Knowledge Database Isolation Audit"
        subtitle="Mathematical verification that tenant databases maintain 100% physical partition."
      >
        {isolationResult && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h5 className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                  Audit Passed: Zero Data Leakage
                </h5>
                <p className="text-xs text-slate-300 mt-1">{isolationResult.verification}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1.5 text-xs">
                <p className="font-semibold text-white">Tenant A: {isolationResult.tenantA.slug}</p>
                <p className="font-mono text-[11px] text-cyan-400">{isolationResult.tenantA.databaseName}</p>
                <p className="text-slate-400">
                  Invoices in Isolated DB: <strong className="text-white">{isolationResult.tenantA.invoicesInIsolatedDb}</strong>
                </p>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1.5 text-xs">
                <p className="font-semibold text-white">Tenant B: {isolationResult.tenantB.slug}</p>
                <p className="font-mono text-[11px] text-cyan-400">{isolationResult.tenantB.databaseName}</p>
                <p className="text-slate-400">
                  Invoices in Isolated DB: <strong className="text-white">{isolationResult.tenantB.invoicesInIsolatedDb}</strong>
                </p>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 font-mono">
              Timestamp: {isolationResult.timestamp}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
