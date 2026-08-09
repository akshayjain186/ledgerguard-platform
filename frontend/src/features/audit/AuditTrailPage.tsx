import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ScrollText,
  Shield,
  Search,
  Filter,
  Eye,
  Activity,
  AlertTriangle,
  CheckCircle,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppSelector } from '../../hooks';

export const AuditTrailPage: React.FC = () => {
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [selectedAudit, setSelectedAudit] = useState<any>(null);

  const { data: response, isLoading } = useQuery({
    queryKey: ['auditLogs', activeTenantSlug, severityFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (severityFilter) params.append('severity', severityFilter);
      params.append('limit', '50');

      const res = await apiClient.get(`/audit?${params.toString()}`);
      return res.data;
    },
  });

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return <Badge variant="error" size="sm" dot>CRITICAL</Badge>;
      case 'SECURITY':
      case 'WARNING':
        return <Badge variant="warning" size="sm" dot>WARNING</Badge>;
      default:
        return <Badge variant="info" size="sm">INFO</Badge>;
    }
  };

  const logs = response?.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Tamper-Evident Audit Trail</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable forensic record of all logins, database switches, invoice generations, payments, and rollbacks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 focus:border-emerald-500 outline-none cursor-pointer"
          >
            <option value="">All Severities</option>
            <option value="INFO">INFO</option>
            <option value="WARNING">WARNING</option>
            <option value="CRITICAL">CRITICAL / SECURITY</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <Card className="p-0 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner message="Scanning tamper-evident audit ledger..." />
        ) : logs.length === 0 ? (
          <div className="text-center py-16 text-slate-500 text-xs">No audit records found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0f172a] border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Action Event</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Resource</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">IP / Origin</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {logs.map((log: any) => (
                  <tr key={log._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-white">{log.action}</td>
                    <td className="py-3.5 px-4 text-slate-300">{log.actorEmail}</td>
                    <td className="py-3.5 px-4 font-mono text-[10px] text-cyan-400">{log.actorRole}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">
                      {log.resourceType}:{log.resourceId}
                    </td>
                    <td className="py-3.5 px-4">{getSeverityBadge(log.severity)}</td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400">{log.ipAddress || '127.0.0.1'}</td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedAudit(log)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Audit Detail Modal */}
      <Modal
        isOpen={!!selectedAudit}
        onClose={() => setSelectedAudit(null)}
        title="Audit Event Forensics"
        subtitle={`Action: ${selectedAudit?.action} • Resource: ${selectedAudit?.resourceType}`}
      >
        {selectedAudit && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-900 border border-slate-800 rounded-xl">
              <div>
                <p className="text-slate-400 font-semibold">Actor Email:</p>
                <p className="text-white font-mono">{selectedAudit.actorEmail}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold">Actor Role:</p>
                <p className="text-emerald-400 font-mono">{selectedAudit.actorRole}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold">Origin IP Address:</p>
                <p className="text-slate-200 font-mono">{selectedAudit.ipAddress || '127.0.0.1'}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold">Timestamp:</p>
                <p className="text-slate-200">{new Date(selectedAudit.timestamp).toISOString()}</p>
              </div>
            </div>

            <div>
              <p className="font-semibold text-white mb-1.5">Event Payload & Metadata (JSON):</p>
              <pre className="p-3 bg-slate-950 border border-slate-800 rounded-xl font-mono text-[11px] text-cyan-300 overflow-x-auto max-h-60">
                {JSON.stringify(selectedAudit.details, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
