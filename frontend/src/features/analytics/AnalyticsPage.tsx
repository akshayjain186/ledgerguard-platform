import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  TrendingUp,
  Clock,
  PieChart,
  Users,
  CreditCard,
  CheckCircle,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppSelector } from '../../hooks';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export const AnalyticsPage: React.FC = () => {
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['analyticsDashboard', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/analytics/dashboard');
      return res.data.data;
    },
  });

  const { data: agingData } = useQuery({
    queryKey: ['analyticsAging', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/analytics/aging-report');
      return res.data.data;
    },
  });

  if (isLoading) return <LoadingSpinner message="Executing MongoDB Aggregation Pipelines..." />;

  const aging = agingData || [];
  const paymentMethods = dashboardData?.paymentMethods || [];

  const agingLabels = aging.length ? aging.map((a: any) => a.bucket) : ['Current', '1-30 Days', '31-60 Days', '61-90 Days', '90+ Days'];
  const agingValues = aging.length ? aging.map((a: any) => a.totalBalance) : [15000, 4200, 1800, 0, 0];

  const agingBarData = {
    labels: agingLabels,
    datasets: [
      {
        label: 'Outstanding AR ($)',
        data: agingValues,
        backgroundColor: ['#10b981', '#06b6d4', '#f59e0b', '#f97316', '#ef4444'],
        borderRadius: 8,
      },
    ],
  };

  const paymentMethodLabels = paymentMethods.length
    ? paymentMethods.map((p: any) => p.method)
    : ['STRIPE_SIMULATED', 'CREDIT_CARD', 'BANK_TRANSFER'];

  const paymentMethodValues = paymentMethods.length
    ? paymentMethods.map((p: any) => p.amount)
    : [45000, 12000, 8500];

  const paymentMethodData = {
    labels: paymentMethodLabels,
    datasets: [
      {
        data: paymentMethodValues,
        backgroundColor: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b'],
        borderWidth: 2,
        borderColor: '#0f172a',
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Financial Analytics & Aggregation Pipeline</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            MongoDB aggregation queries computing real-time usage, payment trends, and AR aging buckets.
          </p>
        </div>

        <Badge variant="cyan" size="md" dot>
          Pipeline Engine Live
        </Badge>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AR Aging Buckets */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Accounts Receivable Aging Report</h3>
              <p className="text-xs text-slate-400">Overdue invoice balances sorted into dynamic aging buckets</p>
            </div>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="h-64 w-full">
            <Bar
              data={agingBarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                  y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                },
              }}
            />
          </div>
        </Card>

        {/* Payment Gateway Distribution */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Payment Method Inflow Breakdown</h3>
              <p className="text-xs text-slate-400">Total settlement volume partitioned by gateway channel</p>
            </div>
            <CreditCard className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="h-64 w-full flex items-center justify-center">
            <Doughnut
              data={paymentMethodData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8' } } },
              }}
            />
          </div>
        </Card>
      </div>

      {/* Top Customers Breakdown */}
      <Card className="p-0 overflow-hidden">
        <div className="p-4 bg-[#0f172a] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Enterprise Customer Lifetime Value & Risk Profile</h3>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Customer ID</th>
                <th className="py-3 px-4">Client Name</th>
                <th className="py-3 px-4">Total Invoiced</th>
                <th className="py-3 px-4">Total Settled</th>
                <th className="py-3 px-4">Outstanding Balance</th>
                <th className="py-3 px-4">Collection Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {dashboardData?.topCustomers?.map((cust: any) => (
                <tr key={cust._id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-medium text-cyan-300">{cust.customerId}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-white">{cust.name}</p>
                    <p className="text-[11px] text-slate-400">{cust.email}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-white">${cust.totalInvoiced?.toLocaleString()}</td>
                  <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">${cust.totalPaid?.toLocaleString()}</td>
                  <td className="py-3.5 px-4 font-mono font-semibold text-amber-400">
                    ${cust.outstandingBalance?.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge variant={cust.outstandingBalance === 0 ? 'success' : 'warning'} size="sm">
                      {cust.outstandingBalance === 0 ? 'PRISTINE (0% AR)' : 'ACTIVE AR'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
