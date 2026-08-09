import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Receipt,
  ArrowLeft,
  Printer,
  CreditCard,
  CheckCircle,
  Shield,
  Layers,
  Clock,
  DollarSign,
  AlertTriangle,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { addToast } from '../../store/slices/uiSlice';
import { InvoiceStatus, PaymentMethod } from '../../types';

export const InvoiceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.STRIPE_SIMULATED);
  const [idempotencyKey, setIdempotencyKey] = useState(`idemp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`);
  const [simulateFailure, setSimulateFailure] = useState(false);

  const { data: invoiceData, isLoading } = useQuery({
    queryKey: ['invoiceDetail', id, activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get(`/invoices/${id}`);
      return res.data.data;
    },
  });

  const invoice = invoiceData?.invoice;
  const payments = invoiceData?.payments || [];
  const ledgerEntries = invoiceData?.ledgerEntries || [];
  const organization = invoiceData?.organization || {};

  React.useEffect(() => {
    if (invoice && invoice.balanceDue > 0) {
      setPaymentAmount(invoice.balanceDue);
    }
  }, [invoice]);

  const payMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiClient.post('/payments/charge', payload, {
        headers: { 'idempotency-key': payload.idempotencyKey },
      });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['invoiceDetail', id] });
      queryClient.invalidateQueries({ queryKey: ['dashboardMetrics'] });
      setPayModalOpen(false);
      dispatch(
        addToast({
          type: 'success',
          title: data.idempotentReplay ? 'Idempotent Replay Cached' : 'Payment Settled Successfully',
          message: `Payment of $${data.payment?.amount} balanced against ${invoice.invoiceNumber}.`,
        })
      );
    },
    onError: (err: any) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Payment Transaction Failed',
          message: err.response?.data?.message || 'Transaction was rolled back.',
        })
      );
    },
  });

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    payMutation.mutate({
      invoiceId: invoice._id,
      amount: Number(paymentAmount),
      paymentMethod,
      idempotencyKey,
      simulateFailure,
    });
  };

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) return <LoadingSpinner message="Retrieving invoice document and ledger trail..." />;
  if (!invoice) return <div className="text-center py-12 text-slate-400">Invoice not found.</div>;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Action Header */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/app/invoices')}
            leftIcon={<ArrowLeft className="w-4 h-4" />}
          >
            Back to Invoices
          </Button>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white font-mono">{invoice.invoiceNumber}</h2>
            <Badge
              variant={
                invoice.status === InvoiceStatus.PAID
                  ? 'success'
                  : invoice.status === InvoiceStatus.PARTIALLY_PAID
                  ? 'warning'
                  : 'neutral'
              }
              size="sm"
              dot
            >
              {invoice.status}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handlePrint} leftIcon={<Printer className="w-3.5 h-3.5" />}>
            Print / PDF
          </Button>

          {invoice.balanceDue > 0 && invoice.status !== InvoiceStatus.CANCELLED && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setIdempotencyKey(`idemp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`);
                setPayModalOpen(true);
              }}
              leftIcon={<CreditCard className="w-3.5 h-3.5" />}
            >
              Process Payment
            </Button>
          )}
        </div>
      </div>

      {/* Printable Invoice Document */}
      <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-8 print:bg-white print:text-black print:border-none print:shadow-none">
        {/* Top Branding & Meta */}
        <div className="flex justify-between items-start border-b border-slate-800 print:border-slate-300 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
                <Receipt className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-white print:text-black">{organization.companyName || 'LedgerGuard SaaS'}</h3>
            </div>
            <p className="text-xs text-slate-400 print:text-slate-600">Automated Multi-Tenant Zero-Knowledge Billing</p>
            <p className="text-xs text-slate-400 print:text-slate-600 mt-1">Tenant Database: <strong className="font-mono text-cyan-400 print:text-cyan-700">ledgerguard_tenant_{activeTenantSlug}</strong></p>
          </div>

          <div className="text-right">
            <h1 className="text-2xl font-bold text-white print:text-black font-mono tracking-tight">{invoice.invoiceNumber}</h1>
            <p className="text-xs text-slate-400 print:text-slate-600 mt-1">
              Issue Date: <strong>{new Date(invoice.issueDate || invoice.createdAt).toLocaleDateString()}</strong>
            </p>
            <p className="text-xs text-slate-400 print:text-slate-600">
              Due Date: <strong className="text-amber-400 print:text-amber-700">{new Date(invoice.dueDate).toLocaleDateString()}</strong>
            </p>
          </div>
        </div>

        {/* Bill To */}
        <div className="grid grid-cols-2 gap-6 text-xs">
          <div>
            <p className="font-bold text-slate-400 print:text-slate-600 uppercase tracking-wider mb-1">Billed To:</p>
            <p className="text-sm font-semibold text-white print:text-black">{invoice.customerName}</p>
            <p className="text-slate-300 print:text-slate-700">{invoice.customerEmail}</p>
            {invoice.billingAddress?.street && (
              <p className="text-slate-400 print:text-slate-600 mt-1">
                {invoice.billingAddress.street}, {invoice.billingAddress.city}, {invoice.billingAddress.state} {invoice.billingAddress.postalCode}
              </p>
            )}
          </div>

          <div className="text-right">
            <p className="font-bold text-slate-400 print:text-slate-600 uppercase tracking-wider mb-1">Payment Status:</p>
            <p className="text-sm font-bold text-emerald-400 print:text-emerald-700 font-mono">{invoice.status}</p>
            <p className="text-slate-300 print:text-slate-700 font-mono mt-1">Balance Due: ${invoice.balanceDue.toFixed(2)} {invoice.currency}</p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 print:bg-slate-100 border-b border-slate-800 text-slate-400 print:text-slate-700 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-center">Qty</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">Tax (GST)</th>
                <th className="py-2.5 px-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 print:divide-slate-200">
              {invoice.lineItems?.map((item: any) => (
                <tr key={item.id}>
                  <td className="py-3 px-3 font-medium text-white print:text-black">{item.description}</td>
                  <td className="py-3 px-3 text-center text-slate-300 print:text-slate-700">{item.quantity}</td>
                  <td className="py-3 px-3 text-right font-mono text-slate-300 print:text-slate-700">${item.unitPrice.toFixed(2)}</td>
                  <td className="py-3 px-3 text-right font-mono text-cyan-400 print:text-cyan-700">+${item.taxAmount.toFixed(2)} ({item.taxRate}%)</td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-white print:text-black">${item.total.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Summary */}
        <div className="flex justify-end pt-4 border-t border-slate-800 print:border-slate-200">
          <div className="w-72 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400 print:text-slate-700">
              <span>Subtotal:</span>
              <span className="font-mono text-white print:text-black font-medium">${invoice.subtotal.toFixed(2)}</span>
            </div>
            {invoice.discountTotal > 0 && (
              <div className="flex justify-between text-slate-400 print:text-slate-700">
                <span>Discount Total:</span>
                <span className="font-mono text-rose-400">-${invoice.discountTotal.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-400 print:text-slate-700">
              <span>Tax / GST:</span>
              <span className="font-mono text-cyan-400 print:text-cyan-700">+${invoice.taxTotal.toFixed(2)}</span>
            </div>
            <div className="pt-2 border-t border-slate-800 print:border-slate-300 flex justify-between text-sm font-bold text-white print:text-black">
              <span>Total Invoiced:</span>
              <span className="font-mono text-emerald-400 print:text-emerald-700">${invoice.totalAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-400 print:text-slate-700">
              <span>Amount Paid:</span>
              <span className="font-mono text-emerald-400 font-semibold">${invoice.amountPaid.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-amber-400 print:text-amber-700 pt-1">
              <span>Balance Due:</span>
              <span className="font-mono">${invoice.balanceDue.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Checksum Footer */}
        <div className="pt-4 border-t border-slate-800/80 text-[10px] text-slate-500 font-mono flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Shield className="w-3 h-3 text-emerald-500" /> Tamper-Proof Checksum: {invoice.checksum}
          </span>
          <span>Zero-Knowledge Multi-Tenant Engine</span>
        </div>
      </div>

      {/* Associated Payments and Ledger Trail */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:hidden">
        {/* Payment History */}
        <Card className="space-y-3">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <CreditCard className="w-3.5 h-3.5 text-emerald-400" /> Settlement Log
          </h4>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-500">No payment transactions recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {payments.map((p: any) => (
                <div key={p.paymentId} className="p-3 bg-slate-900/90 border border-slate-800 rounded-xl text-xs space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-cyan-300 font-medium">{p.paymentId}</span>
                    <span className="font-mono font-bold text-emerald-400">${p.amount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
                    <span>{p.paymentMethod}</span>
                    <span>{new Date(p.createdAt).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Double-Entry Ledger Trail */}
        <Card className="space-y-3">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-cyan-400" /> Double-Entry Postings
          </h4>
          {ledgerEntries.length === 0 ? (
            <p className="text-xs text-slate-500">No ledger entries for this reference.</p>
          ) : (
            <div className="space-y-2">
              {ledgerEntries.map((l: any) => (
                <div key={l.entryId} className="p-2.5 bg-slate-900/90 border border-slate-800 rounded-xl text-[11px] flex justify-between items-center">
                  <div>
                    <span className={`font-mono font-bold px-1.5 py-0.5 rounded text-[10px] mr-2 ${l.type === 'DEBIT' ? 'bg-cyan-500/20 text-cyan-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {l.type}
                    </span>
                    <span className="text-slate-300 font-medium">{l.account}</span>
                  </div>
                  <span className="font-mono font-semibold text-white">${l.amount.toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Pay Invoice Modal */}
      <Modal
        isOpen={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Execute Financial Settlement"
        subtitle="Idempotency-guarded payment processed in isolated tenant database with instant ACID rollback."
      >
        <form onSubmit={handlePaySubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Payment Amount ($)</label>
            <input
              type="number"
              min="0.01"
              max={invoice.balanceDue}
              step="0.01"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(Number(e.target.value))}
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-emerald-400 text-lg font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Payment Gateway</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
            >
              <option value="STRIPE_SIMULATED">Stripe Simulated Gateway</option>
              <option value="CREDIT_CARD">Credit Card Direct</option>
              <option value="BANK_TRANSFER">Automated Clearing House (ACH)</option>
              <option value="CRYPTO">Crypto Settlement</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Idempotency Key</label>
            <input
              type="text"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-cyan-300 outline-none"
            />
            <p className="text-[10px] text-slate-400 mt-1">Guarantees zero duplicate charges even under concurrent network retries.</p>
          </div>

          {/* Simulated Fault Toggle */}
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs text-amber-200">Inject Simulated Failure (Test ACID Rollback)</span>
            </div>
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => setSimulateFailure(e.target.checked)}
              className="rounded bg-slate-900 border-slate-700 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setPayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={payMutation.isPending}>
              Confirm & Post to Ledger
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
