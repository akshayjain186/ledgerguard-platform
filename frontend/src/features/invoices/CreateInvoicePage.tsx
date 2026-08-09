import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Receipt,
  Plus,
  Trash2,
  ArrowLeft,
  DollarSign,
  Percent,
  Calendar,
  User,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { addToast } from '../../store/slices/uiSlice';

interface LineItemDraft {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discountRate: number;
}

export const CreateInvoicePage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  const [customerId, setCustomerId] = useState('');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
  );
  const [currency, setCurrency] = useState('USD');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('Payment due within 30 days of invoice date.');

  const [lineItems, setLineItems] = useState<LineItemDraft[]>([
    {
      id: 'item_1',
      description: 'Enterprise Multi-Tenant Cloud Provisioning',
      quantity: 1,
      unitPrice: 5000,
      taxRate: 18,
      discountRate: 0,
    },
  ]);

  // Fetch customers
  const { data: customersData } = useQuery({
    queryKey: ['customersList', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/customers?limit=100');
      return res.data.data;
    },
  });

  const customers = customersData || [];

  // If customer not selected yet, pick first
  React.useEffect(() => {
    if (customers.length > 0 && !customerId) {
      setCustomerId(customers[0]._id);
    }
  }, [customers, customerId]);

  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      {
        id: `item_${Date.now()}`,
        description: '',
        quantity: 1,
        unitPrice: 0,
        taxRate: 18,
        discountRate: 0,
      },
    ]);
  };

  const removeLineItem = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems(lineItems.filter((_, idx) => idx !== index));
  };

  const updateLineItem = (index: number, field: keyof LineItemDraft, val: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: val };
    setLineItems(updated);
  };

  // Compute live totals
  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;

  lineItems.forEach((item) => {
    const base = item.quantity * item.unitPrice;
    const discount = (base * (item.discountRate || 0)) / 100;
    const afterDiscount = base - discount;
    const tax = (afterDiscount * (item.taxRate || 0)) / 100;

    subtotal += base;
    discountTotal += discount;
    taxTotal += tax;
  });

  const totalAmount = subtotal - discountTotal + taxTotal;

  const createInvoiceMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiClient.post('/invoices', payload);
      return res.data;
    },
    onSuccess: (data) => {
      dispatch(
        addToast({
          type: 'success',
          title: 'Invoice Created & Double-Entry Recorded',
          message: `Invoice ${data.data.invoiceNumber} ($${data.data.totalAmount}) generated.`,
        })
      );
      navigate(`/app/invoices/${data.data._id}`);
    },
    onError: (err: any) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Creation Failed',
          message: err.response?.data?.message || 'Failed to create invoice.',
        })
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      dispatch(addToast({ type: 'warning', title: 'Customer Required', message: 'Please select a customer.' }));
      return;
    }

    createInvoiceMutation.mutate({
      customerId,
      dueDate,
      currency,
      lineItems: lineItems.map((item) => ({
        description: item.description,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        taxRate: Number(item.taxRate),
        discountRate: Number(item.discountRate),
      })),
      notes,
      terms,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate('/app/invoices')}
            leftIcon={<ArrowLeft className="w-4 h-4" />}
          >
            Back
          </Button>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Create Enterprise Invoice</h2>
            <p className="text-xs text-slate-400">Dynamic tax, multi-currency, and automated ledger balancing</p>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={createInvoiceMutation.isPending}
          leftIcon={<ShieldCheck className="w-4 h-4" />}
        >
          Issue Invoice & Balance Ledger
        </Button>
      </div>

      {/* Invoice Meta Settings */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 space-y-4">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-emerald-400" /> Client Billing Information
          </h3>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Select Client Profile</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none cursor-pointer"
            >
              {customers.map((c: any) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.companyName || c.email}) - {c.taxNumber || 'No Tax ID'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Billing Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="CAD">CAD ($)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Payment Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
              />
            </div>
          </div>
        </Card>

        {/* Live Calculation Summary Card */}
        <Card glow="emerald" className="space-y-4">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <DollarSign className="w-3.5 h-3.5 text-emerald-400" /> Real-time Calculation
          </h3>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Gross Subtotal:</span>
              <span className="font-mono text-white font-semibold">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Discounts Total:</span>
              <span className="font-mono text-rose-400">-${discountTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Tax / GST (18% Avg):</span>
              <span className="font-mono text-cyan-400">+${taxTotal.toFixed(2)}</span>
            </div>
            <div className="pt-3 border-t border-slate-800 flex justify-between items-center text-sm font-bold text-white">
              <span>Total Amount Due:</span>
              <span className="text-lg font-mono text-emerald-400">${totalAmount.toFixed(2)}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Dynamic Line Items */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">Line Items & Services</h3>
          <Button type="button" variant="emerald" size="sm" onClick={addLineItem} leftIcon={<Plus className="w-3.5 h-3.5" />}>
            Add Line Item
          </Button>
        </div>

        <div className="space-y-3">
          {lineItems.map((item, idx) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
            >
              <div className="md:col-span-5">
                <label className="block text-[10px] text-slate-400 mb-1">Description</label>
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                  placeholder="Service description"
                  required
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">Qty</label>
                <input
                  type="number"
                  min="1"
                  value={item.quantity}
                  onChange={(e) => updateLineItem(idx, 'quantity', Number(e.target.value))}
                  required
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">Unit Price ($)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.unitPrice}
                  onChange={(e) => updateLineItem(idx, 'unitPrice', Number(e.target.value))}
                  required
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={item.taxRate}
                  onChange={(e) => updateLineItem(idx, 'taxRate', Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
                />
              </div>

              <div className="md:col-span-1 flex justify-end pt-4">
                <button
                  type="button"
                  onClick={() => removeLineItem(idx)}
                  disabled={lineItems.length <= 1}
                  className="text-slate-500 hover:text-rose-400 disabled:opacity-30 transition-colors p-1.5 rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Notes & Terms */}
      <Card className="space-y-4">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider">Notes & Payment Terms</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Notes to Customer</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Thank you for partnering with us."
              rows={3}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Terms & Conditions</label>
            <textarea
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              rows={3}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none resize-none"
            />
          </div>
        </div>
      </Card>
    </form>
  );
};
