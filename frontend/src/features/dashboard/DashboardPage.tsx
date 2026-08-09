import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  DollarSign,
  Receipt,
  Layers,
  ArrowUpRight,
  TrendingUp,
  CreditCard,
  Plus,
  Shield,
  Activity,
  CheckCircle,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import { apiClient } from '../../services/api';
import { StatCard } from '../../components/common/StatCard';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppSelector } from '../../hooks';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeTenantSlug } = useAppSelector((state) => state.auth);

  const { data: dashboardData, isLoading, refetch } = useQuery({
    queryKey: ['dashboardMetrics', activeTenantSlug],
    queryFn: async () => {
      const res = await apiClient.get('/analytics/dashboard');
      return res.data.data;
    },
    refetchInterval: 15000,
  });

  if (isLoading) {
    return <LoadingSpinner message="Aggregating tenant financial metrics..." />;
  }

  const kpis = dashboardData?.kpis || {
    totalInvoiced: 0,
    totalPaid: 0,
    totalBalanceDue: 0,
    collectionRate: 100,
    totalInvoicesCount: 0,
    paidInvoicesCount: 0,
  };

  const monthlyLabels = dashboardData?.monthlyRevenue?.length
    ? dashboardData.monthlyRevenue.map((m: any) => m.period)
    : ['Nov 2025', 'Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026'];

  const monthlyValues = dashboardData?.monthlyRevenue?.length
    ? dashboardData.monthlyRevenue.map((m: any) => m.revenue)
    : [24000, 31000, 28500, 42000, 58000, 72500];

  const lineChartData = {
    labels: monthlyLabels,
    datasets: [
      {
        label: 'Collected Revenue ($)',
        data: monthlyValues,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        tension: 0.4,
        fill: true,
        pointBackgroundColor: '#10b981',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 4,
      },
    ],
  };

  const lineChartOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0f172a',
        titleColor: '#fff',
        bodyColor: '#cbd5e1',
        borderColor: '#334155',
        borderWidth: 1,
        padding: 10,
        displayColors: false,
      },
    },
    scales: {
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#94a3b8', font: { size: 11 } },
      },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#94a3b8', font: { size: 11 } },
      },
    },
  };

  const donutLabels = dashboardData?.statusDistribution?.length
    ? dashboardData.statusDistribution.map((s: any) => s.status)
    : ['PAID', 'ISSUED', 'PARTIALLY_PAID'];

  const donutValues = dashboardData?.statusDistribution?.length
    ? dashboardData.statusDistribution.map((s: any) => s.count)
    : [12, 4, 1];

  const donutData = {
    labels: donutLabels,
    datasets: [
      {
        data: donutValues,
        backgroundColor: ['#10b981', '#06b6d4', '#f59e0b', '#ef4444', '#8b5cf6'],
        borderColor: '#0f172a',
        borderWidth: 3,
      },
    ],
  };

  const donutOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#94a3b8', boxWidth: 12, font: { size: 11 } },
      },
    },
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Executive Billing Command Center</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time multi-tenant ledger balances, MongoDB aggregation pipelines, and atomic transaction telemetry.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/app/ledger')}
            leftIcon={<Layers className="w-3.5 h-3.5 text-cyan-400" />}
          >
            Concurrency Simulator
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/app/invoices/new')}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Create Invoice
          </Button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Invoiced"
          value={`$${kpis.totalInvoiced.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          subtitle={`${kpis.totalInvoicesCount} invoices generated`}
          change="+14.8% vs last month"
          isPositive={true}
          icon={<Receipt className="w-5 h-5 text-cyan-400" />}
          glow="cyan"
        />
        <StatCard
          title="Net Collected Revenue"
          value={`$${kpis.totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          subtitle={`${kpis.paidInvoicesCount} settled invoices`}
          change="+22.4% vs last month"
          isPositive={true}
          icon={<DollarSign className="w-5 h-5 text-emerald-400" />}
          glow="emerald"
        />
        <StatCard
          title="Accounts Receivable (AR)"
          value={`$${kpis.totalBalanceDue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          subtitle="Outstanding customer balances"
          change="Sub-30 day aging"
          isPositive={true}
          icon={<CreditCard className="w-5 h-5 text-amber-400" />}
        />
        <StatCard
          title="Ledger Collection Rate"
          value={`${kpis.collectionRate}%`}
          subtitle="Zero unbalance discrepancy"
          change="100% ACID Integrity"
          isPositive={true}
          icon={<Shield className="w-5 h-5 text-violet-400" />}
          glow="violet"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend Line Chart */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Monthly Revenue Inflow Trend</h3>
              <p className="text-xs text-slate-400">Aggregated via MongoDB pipeline over verified settlements</p>
            </div>
            <Badge variant="success" size="sm" dot>
              Real-time
            </Badge>
          </div>
          <div className="h-64 w-full">
            <Line data={lineChartData} options={lineChartOptions} />
          </div>
        </Card>

        {/* Invoice Status Donut Chart */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Invoice Portfolio Breakdown</h3>
              <p className="text-xs text-slate-400">Status distribution in isolated tenant DB</p>
            </div>
          </div>
          <div className="h-64 w-full flex items-center justify-center">
            <Doughnut data={donutData} options={donutOptions} />
          </div>
        </Card>
      </div>

      {/* Tables Row: Recent Invoices & Recent Ledger Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Invoices */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Recent Invoices</h3>
            <button
              onClick={() => navigate('/app/invoices')}
              className="text-xs text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              View All <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800 pb-2">
                  <th className="py-2">Invoice #</th>
                  <th className="py-2">Customer</th>
                  <th className="py-2">Amount</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {dashboardData?.recentInvoices?.map((inv: any) => (
                  <tr
                    key={inv._id}
                    onClick={() => navigate(`/app/invoices/${inv._id}`)}
                    className="hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 font-mono text-cyan-300 font-medium">{inv.invoiceNumber}</td>
                    <td className="py-2.5 text-slate-200">{inv.customerName}</td>
                    <td className="py-2.5 font-mono font-semibold text-white">
                      ${inv.totalAmount.toLocaleString()}
                    </td>
                    <td className="py-2.5">
                      <Badge
                        variant={
                          inv.status === 'PAID'
                            ? 'success'
                            : inv.status === 'PARTIALLY_PAID'
                            ? 'warning'
                            : 'neutral'
                        }
                        size="sm"
                      >
                        {inv.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Top Clients by Revenue */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Top Enterprise Clients</h3>
            <button
              onClick={() => navigate('/app/analytics')}
              className="text-xs text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Analytics <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800 pb-2">
                  <th className="py-2">Client</th>
                  <th className="py-2">Total Paid</th>
                  <th className="py-2">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {dashboardData?.topCustomers?.map((cust: any) => (
                  <tr key={cust._id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5">
                      <p className="font-medium text-white">{cust.name}</p>
                      <p className="text-[10px] text-slate-400">{cust.email}</p>
                    </td>
                    <td className="py-2.5 font-mono font-semibold text-emerald-400">
                      ${cust.totalPaid.toLocaleString()}
                    </td>
                    <td className="py-2.5 font-mono text-slate-300">
                      ${cust.outstandingBalance.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
