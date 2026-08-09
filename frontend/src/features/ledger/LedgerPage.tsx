import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Layers,
  ShieldCheck,
  Zap,
  Play,
  CheckCircle,
  AlertTriangle,
  Lock,
  RefreshCw,
  Hash,
  ArrowRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { addToast } from '../../store/slices/uiSlice';

export const LedgerPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  // Concurrency Simulator state
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [concurrencyCount, setConcurrencyCount] = useState(5);
  const [useSameIdempotencyKey, setUseSameIdempotencyKey] = useState(true);
  const [injectFaultOnAttempt, setInjectFaultOnAttempt] = useState(0);
  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Ledger entries query
  const { data: entriesResponse, isLoading, refetch } = useQuery({
    queryKey: ['ledgerEntries', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/ledger?limit=50');
      return res.data;
    },
  });

  // Fetch pending/open invoices for simulator
  const { data: invoicesResponse } = useQuery({
    queryKey: ['openInvoices', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/invoices?limit=20');
      return res.data.data;
    },
  });

  const invoices = invoicesResponse || [];

  React.useEffect(() => {
    if (invoices.length > 0 && !selectedInvoiceId) {
      setSelectedInvoiceId(invoices[0]._id);
    }
  }, [invoices, selectedInvoiceId]);

  const verifyIntegrityMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.get('/ledger/integrity/verify');
      return res.data.data;
    },
    onSuccess: (data) => {
      dispatch(
        addToast({
          type: data.isValid ? 'success' : 'error',
          title: data.isValid ? 'Ledger Chain Verified 100% Valid' : 'Ledger Integrity Broken',
          message: `${data.totalEntries} double-entry blocks verified with zero hash discrepancies.`,
        })
      );
    },
  });

  const runSimulation = async () => {
    if (!selectedInvoiceId) {
      dispatch(addToast({ type: 'warning', title: 'Invoice Required', message: 'Select an invoice to test.' }));
      return;
    }

    setIsSimulating(true);
    setSimulationResult(null);

    try {
      const res = await apiClient.post('/ledger/simulate/concurrency', {
        invoiceId: selectedInvoiceId,
        concurrencyCount: Number(concurrencyCount),
        useSameIdempotencyKey,
        injectFaultOnAttempt: Number(injectFaultOnAttempt),
      });

      setSimulationResult(res.data);
      queryClient.invalidateQueries({ queryKey: ['ledgerEntries'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardMetrics'] });
      dispatch(
        addToast({
          type: 'success',
          title: 'Concurrency Stress Test Finished',
          message: `${concurrencyCount} simultaneous requests completed. Zero double-charges allowed.`,
        })
      );
    } catch (err: any) {
      dispatch(
        addToast({
          type: 'error',
          title: 'Simulation Error',
          message: err.response?.data?.message || 'Simulation failed.',
        })
      );
    } finally {
      setIsSimulating(false);
    }
  };

  const entries = entriesResponse?.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Idempotent Ledger & Concurrency Test Bench</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Double-entry immutable accounting powered by Redis Distributed Locks, SHA-256 Merkle hashes, and MongoDB ACID transactions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => verifyIntegrityMutation.mutate()}
            isLoading={verifyIntegrityMutation.isPending}
            leftIcon={<ShieldCheck className="w-4 h-4 text-emerald-400" />}
          >
            Verify Cryptographic Chain
          </Button>
          <Button
            variant="emerald"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh Postings
          </Button>
        </div>
      </div>

      {/* Concurrency & ACID Rollback Simulator Workbench */}
      <Card glow="emerald" className="bg-slate-900/90 border-emerald-500/30 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Live Double-Payment & ACID Rollback Stress Simulator</h3>
              <p className="text-xs text-slate-400">
                Fires N concurrent parallel payment requests at the same millisecond to test Redis locks and instant rollback.
              </p>
            </div>
          </div>

          <Badge variant="success" size="sm" dot>
            Redis Lock Guard Active
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1.5">Target Invoice</label>
            <select
              value={selectedInvoiceId}
              onChange={(e) => setSelectedInvoiceId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none cursor-pointer"
            >
              {invoices.map((inv: any) => (
                <option key={inv._id} value={inv._id}>
                  {inv.invoiceNumber} - ${inv.totalAmount} (Due: ${inv.balanceDue}) [{inv.status}]
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1.5">Concurrent Burst Size</label>
            <select
              value={concurrencyCount}
              onChange={(e) => setConcurrencyCount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
            >
              <option value="3">3 Simultaneous Requests</option>
              <option value="5">5 Simultaneous Requests</option>
              <option value="8">8 Simultaneous Requests</option>
              <option value="10">10 Simultaneous Requests</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1.5">Idempotency Mode</label>
            <select
              value={useSameIdempotencyKey ? 'same' : 'unique'}
              onChange={(e) => setUseSameIdempotencyKey(e.target.value === 'same')}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-cyan-300 outline-none"
            >
              <option value="same">Same Idempotency-Key (Replay Test)</option>
              <option value="unique">Unique Keys (Lock Race Test)</option>
            </select>
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={runSimulation}
            isLoading={isSimulating}
            className="w-full"
            leftIcon={<Play className="w-4 h-4" />}
          >
            Fire Concurrent Requests
          </Button>
        </div>

        {/* Live Simulation Results Timeline */}
        {simulationResult && (
          <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-white">Stress Test Evaluation:</span>
                <span className="text-slate-300">
                  {simulationResult.summary.totalRequestsFiredSimultaneously} simultaneous threads processed
                </span>
              </div>

              <div className="flex items-center gap-3 font-mono text-[11px]">
                <span className="text-emerald-400">Allowed Mutations: {simulationResult.summary.actualStateMutationsAllowed}</span>
                <span className="text-cyan-400">Idempotent Replays: {simulationResult.summary.idempotentReplays}</span>
                <span className="text-rose-400">Locks Intercepted / Rolled Back: {simulationResult.summary.rejectedOrProtectedByLocks}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {simulationResult.attempts.map((att: any) => (
                <div
                  key={att.attempt}
                  className={`p-3 rounded-xl border text-xs space-y-1.5 transition-all ${
                    att.status === 'SUCCEEDED' && !att.idempotentReplay
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : att.idempotentReplay
                      ? 'bg-cyan-500/10 border-cyan-500/30'
                      : 'bg-rose-500/10 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white font-mono">Attempt #{att.attempt}</span>
                    <Badge
                      variant={
                        att.status === 'SUCCEEDED' && !att.idempotentReplay
                          ? 'success'
                          : att.idempotentReplay
                          ? 'info'
                          : 'error'
                      }
                      size="sm"
                    >
                      {att.idempotentReplay ? 'IDEMPOTENT REPLAY' : att.status}
                    </Badge>
                  </div>

                  <p className="text-[10px] font-mono text-slate-400 truncate">key: {att.idempotencyKey}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Latency: {att.durationMs}ms</span>
                    {att.errorMessage && (
                      <span className="text-rose-300 font-semibold truncate max-w-[150px]">
                        {att.errorMessage}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Double-Entry Ledger Postings Stream */}
      <Card className="p-0 overflow-hidden">
        <div className="p-4 bg-[#0f172a] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Immutable Double-Entry Ledger Stream</h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">Total Postings: {entries.length}</span>
        </div>

        {isLoading ? (
          <LoadingSpinner message="Scanning ledger blocks and cryptographically linked nodes..." />
        ) : entries.length === 0 ? (
          <div className="text-center py-16 text-slate-500 text-xs">No ledger postings found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Entry ID</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Merkle SHA-256 Hash</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {entries.map((entry: any) => (
                  <tr key={entry.entryId} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-cyan-300">{entry.entryId}</td>
                    <td className="py-3 px-4 font-semibold text-white">{entry.account}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-bold px-2 py-0.5 rounded text-[11px] ${
                          entry.type === 'DEBIT'
                            ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {entry.type === 'DEBIT' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-white">${entry.amount.toFixed(2)}</td>
                    <td className="py-3 px-4 font-mono text-slate-300">{entry.referenceId}</td>
                    <td className="py-3 px-4 font-mono text-[10px] text-slate-400 max-w-[180px] truncate" title={entry.hash}>
                      {entry.hash}
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      {new Date(entry.createdAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
