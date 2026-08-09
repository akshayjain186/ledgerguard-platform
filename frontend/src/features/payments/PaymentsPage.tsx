import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  RotateCcw,
  Radio,
  CheckCircle,
  AlertTriangle,
  Send,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { addToast } from '../../store/slices/uiSlice';
import { PaymentStatus } from '../../types';

export const PaymentsPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  const [activeTab, setActiveTab] = useState<'payments' | 'webhooks'>('payments');
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<any>(null);
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundReason, setRefundReason] = useState('Customer requested refund');

  const { data: paymentsResponse, isLoading, refetch } = useQuery({
    queryKey: ['paymentsList', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/payments?limit=50');
      return res.data;
    },
  });

  const { data: webhooksResponse } = useQuery({
    queryKey: ['webhooksList', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/payments/webhooks/logs?limit=50');
      return res.data;
    },
    enabled: activeTab === 'webhooks',
  });

  const refundMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiClient.post('/payments/refund', payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['paymentsList'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['ledgerEntries'] });
      setRefundModalOpen(false);
      dispatch(
        addToast({
          type: 'success',
          title: 'Refund Processed & Balanced',
          message: `Refund of $${data.payment?.amountRefunded} processed. Ledger contra-entry posted.`,
        })
      );
    },
    onError: (err: any) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Refund Aborted',
          message: err.response?.data?.message || 'Refund transaction rolled back.',
        })
      );
    },
  });

  const openRefund = (payment: any) => {
    setSelectedPayment(payment);
    const available = payment.amount - (payment.amountRefunded || 0);
    setRefundAmount(available);
    setRefundModalOpen(true);
  };

  const handleRefundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayment) return;
    refundMutation.mutate({
      paymentId: selectedPayment.paymentId,
      amount: Number(refundAmount),
      reason: refundReason,
    });
  };

  const payments = paymentsResponse?.data || [];
  const webhooks = webhooksResponse?.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Payments & Webhook Gateway</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Idempotent payment transactions, partial/full refunds, and cryptographic webhook dispatch.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'payments' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Payment Transactions
          </button>
          <button
            onClick={() => setActiveTab('webhooks')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'webhooks' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Webhook Delivery Logs
          </button>
        </div>
      </div>

      {activeTab === 'payments' ? (
        <Card className="p-0 overflow-hidden">
          {isLoading ? (
            <LoadingSpinner message="Scanning payment transaction registry..." />
          ) : payments.length === 0 ? (
            <div className="text-center py-16 text-slate-500 text-xs">No payments recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0f172a] border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Payment ID</th>
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Gateway / Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Idempotency Key</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {payments.map((p: any) => {
                    const refundable = p.amount - (p.amountRefunded || 0);
                    return (
                      <tr key={p._id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-medium text-cyan-300">{p.paymentId}</td>
                        <td className="py-3.5 px-4 font-mono text-white">{p.invoiceNumber}</td>
                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">${p.amount.toFixed(2)}</td>
                        <td className="py-3.5 px-4 text-slate-300">{p.paymentMethod}</td>
                        <td className="py-3.5 px-4">
                          <Badge
                            variant={
                              p.status === PaymentStatus.SUCCEEDED
                                ? 'success'
                                : p.status === PaymentStatus.REFUNDED
                                ? 'violet'
                                : p.status === PaymentStatus.PARTIALLY_REFUNDED
                                ? 'warning'
                                : 'error'
                            }
                            size="sm"
                            dot
                          >
                            {p.status}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[10px] text-slate-400 max-w-[140px] truncate" title={p.idempotencyKey}>
                          {p.idempotencyKey}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                          {new Date(p.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {p.status === PaymentStatus.SUCCEEDED && refundable > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openRefund(p)}
                              leftIcon={<RotateCcw className="w-3.5 h-3.5 text-amber-400" />}
                            >
                              Refund
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        /* Webhook Delivery Logs Tab */
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0f172a] border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Event ID</th>
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Destination URL</th>
                  <th className="py-3 px-4">HMAC Signature</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Dispatched At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {webhooks.map((w: any) => (
                  <tr key={w.eventId} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-cyan-300">{w.eventId}</td>
                    <td className="py-3.5 px-4 font-semibold text-white">{w.eventType}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">{w.url}</td>
                    <td className="py-3.5 px-4 font-mono text-[10px] text-slate-400 max-w-[150px] truncate">{w.signature}</td>
                    <td className="py-3.5 px-4">
                      <Badge variant="success" size="sm" dot>DELIVERED (200)</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px]">{new Date(w.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Process Refund Modal */}
      <Modal
        isOpen={refundModalOpen}
        onClose={() => setRefundModalOpen(false)}
        title="Execute Multi-Document ACID Refund"
        subtitle="Credits cash account and creates contra-revenue ledger entries with instant state balancing."
      >
        {selectedPayment && (
          <form onSubmit={handleRefundSubmit} className="space-y-4">
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Original Payment ID:</span>
                <span className="font-mono text-cyan-300 font-bold">{selectedPayment.paymentId}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Total Paid:</span>
                <span className="font-mono text-white">${selectedPayment.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Max Refundable Balance:</span>
                <span className="font-mono text-emerald-400 font-bold">
                  ${(selectedPayment.amount - (selectedPayment.amountRefunded || 0)).toFixed(2)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Refund Amount ($)</label>
              <input
                type="number"
                min="0.01"
                max={selectedPayment.amount - (selectedPayment.amountRefunded || 0)}
                step="0.01"
                value={refundAmount}
                onChange={(e) => setRefundAmount(Number(e.target.value))}
                required
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-emerald-400 text-lg font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Reason for Refund</label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <Button type="button" variant="outline" size="sm" onClick={() => setRefundModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="sm" isLoading={refundMutation.isPending}>
                Execute ACID Refund
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
