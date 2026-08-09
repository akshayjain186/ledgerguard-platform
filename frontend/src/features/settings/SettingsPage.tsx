import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings as SettingsIcon,
  Building2,
  Percent,
  Radio,
  Save,
  CheckCircle,
  Key,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { addToast } from '../../store/slices/uiSlice';

export const SettingsPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  const [companyName, setCompanyName] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState('USD');
  const [defaultTaxRate, setDefaultTaxRate] = useState(18);
  const [taxName, setTaxName] = useState('GST');
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [invoiceFooter, setInvoiceFooter] = useState('Thank you for choosing LedgerGuard.');
  const [webhookUrl, setWebhookUrl] = useState('');

  const { data: settingsData, isLoading } = useQuery({
    queryKey: ['tenantSettings', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/customers/settings/company');
      return res.data.data;
    },
  });

  useEffect(() => {
    if (settingsData) {
      setCompanyName(settingsData.companyName || '');
      setDefaultCurrency(settingsData.defaultCurrency || 'USD');
      setDefaultTaxRate(settingsData.defaultTaxRate ?? 18);
      setTaxName(settingsData.taxName || 'GST');
      setInvoicePrefix(settingsData.invoicePrefix || 'INV');
      setInvoiceFooter(settingsData.invoiceFooter || '');
      setWebhookUrl(settingsData.webhookUrl || '');
    }
  }, [settingsData]);

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiClient.put('/customers/settings/company', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenantSettings'] });
      dispatch(
        addToast({
          type: 'success',
          title: 'Settings Saved',
          message: 'Tenant settings updated in isolated database.',
        })
      );
    },
    onError: (err: any) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Update Failed',
          message: err.response?.data?.message || 'Failed to save settings.',
        })
      );
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      companyName,
      defaultCurrency,
      defaultTaxRate: Number(defaultTaxRate),
      taxName,
      invoicePrefix,
      invoiceFooter,
      webhookUrl,
    });
  };

  if (isLoading) return <LoadingSpinner message="Retrieving isolated tenant configuration..." />;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Organization & Billing Settings</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure currency, dynamic taxes, invoice templates, and real-time webhook endpoints.
          </p>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={saveMutation.isPending}
          leftIcon={<Save className="w-4 h-4" />}
        >
          Save Changes
        </Button>
      </div>

      {/* Organization Profile */}
      <Card className="space-y-4">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Building2 className="w-3.5 h-3.5 text-emerald-400" /> Company Profile
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Company Legal Name</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Default Currency</label>
            <select
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
            >
              <option value="USD">USD - United States Dollar ($)</option>
              <option value="EUR">EUR - Euro (€)</option>
              <option value="GBP">GBP - British Pound (£)</option>
              <option value="INR">INR - Indian Rupee (₹)</option>
              <option value="CAD">CAD - Canadian Dollar ($)</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Tax & Invoicing Rules */}
      <Card className="space-y-4">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Percent className="w-3.5 h-3.5 text-cyan-400" /> Tax & Sequential Numbering
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Tax Label</label>
            <input
              type="text"
              value={taxName}
              onChange={(e) => setTaxName(e.target.value)}
              placeholder="GST / VAT / Sales Tax"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Default Tax Rate (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={defaultTaxRate}
              onChange={(e) => setDefaultTaxRate(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-cyan-300 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Invoice Prefix</label>
            <input
              type="text"
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
              placeholder="INV / ACM"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-white outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Default Invoice Footer</label>
          <textarea
            value={invoiceFooter}
            onChange={(e) => setInvoiceFooter(e.target.value)}
            rows={2}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs text-white outline-none resize-none"
          />
        </div>
      </Card>

      {/* Webhook Endpoint */}
      <Card className="space-y-4">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 text-violet-400" /> Outbound Webhook Receiver
        </h3>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Destination Webhook URL</label>
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://api.yourdomain.com/webhooks/ledgerguard"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 text-xs font-mono text-cyan-300 outline-none"
          />
          <p className="text-[10px] text-slate-400 mt-1">
            Receives cryptographically HMAC-signed JSON payloads on payment.succeeded and refund.completed events.
          </p>
        </div>
      </Card>
    </form>
  );
};
