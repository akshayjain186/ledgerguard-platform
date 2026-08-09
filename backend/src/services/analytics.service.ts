import { TenantModels } from '../types';

export class AnalyticsService {
  /**
   * Computes comprehensive real-time financial KPIs using MongoDB Aggregation
   */
  public async getDashboardMetrics(tenantModels: TenantModels) {
    // 1. Overall Summary Aggregations
    const [invoiceStats] = await tenantModels.Invoice.aggregate([
      {
        $group: {
          _id: null,
          totalInvoiced: { $sum: '$totalAmount' },
          totalPaid: { $sum: '$amountPaid' },
          totalRefunded: { $sum: '$amountRefunded' },
          totalBalanceDue: { $sum: '$balanceDue' },
          totalInvoicesCount: { $sum: 1 },
          paidInvoicesCount: {
            $sum: { $cond: [{ $eq: ['$status', 'PAID'] }, 1, 0] },
          },
          pendingInvoicesCount: {
            $sum: {
              $cond: [{ $in: ['$status', ['ISSUED', 'PARTIALLY_PAID', 'PENDING']] }, 1, 0],
            },
          },
        },
      },
    ]);

    const totalInvoiced = Number((invoiceStats?.totalInvoiced || 0).toFixed(2));
    const totalPaid = Number((invoiceStats?.totalPaid || 0).toFixed(2));
    const totalRefunded = Number((invoiceStats?.totalRefunded || 0).toFixed(2));
    const totalBalanceDue = Number((invoiceStats?.totalBalanceDue || 0).toFixed(2));
    const totalInvoicesCount = invoiceStats?.totalInvoicesCount || 0;
    const paidInvoicesCount = invoiceStats?.paidInvoicesCount || 0;
    const pendingInvoicesCount = invoiceStats?.pendingInvoicesCount || 0;

    const collectionRate = totalInvoiced > 0 ? Number(((totalPaid / totalInvoiced) * 100).toFixed(1)) : 100;

    // 2. Monthly Revenue Trends (Last 6 Months)
    const monthlyRevenue = await tenantModels.Payment.aggregate([
      {
        $match: { status: 'SUCCEEDED' },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          revenue: { $sum: '$amount' },
          transactionCount: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const formattedMonthly = monthlyRevenue.map((m) => {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return {
        period: `${monthNames[m._id.month - 1]} ${m._id.year}`,
        revenue: Number(m.revenue.toFixed(2)),
        transactions: m.transactionCount,
      };
    });

    // 3. Invoice Status Distribution
    const statusDistribution = await tenantModels.Invoice.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' },
        },
      },
    ]);

    // 4. Payment Method Distribution
    const paymentMethods = await tenantModels.Payment.aggregate([
      { $match: { status: 'SUCCEEDED' } },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
    ]);

    // 5. Top 5 Customers by Revenue
    const topCustomers = await tenantModels.Customer.find()
      .sort({ totalPaid: -1 })
      .limit(5)
      .select('customerId name email totalInvoiced totalPaid outstandingBalance')
      .exec();

    // 6. Recent Transactions
    const recentPayments = await tenantModels.Payment.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .exec();

    const recentInvoices = await tenantModels.Invoice.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .exec();

    return {
      kpis: {
        totalInvoiced,
        totalPaid,
        totalRefunded,
        totalBalanceDue,
        totalInvoicesCount,
        paidInvoicesCount,
        pendingInvoicesCount,
        collectionRate,
      },
      monthlyRevenue: formattedMonthly,
      statusDistribution: statusDistribution.map((s) => ({ status: s._id, count: s.count, amount: Number(s.totalAmount.toFixed(2)) })),
      paymentMethods: paymentMethods.map((p) => ({ method: p._id, count: p.count, amount: Number(p.totalAmount.toFixed(2)) })),
      topCustomers,
      recentPayments,
      recentInvoices,
    };
  }

  /**
   * Computes Accounts Receivable (AR) Aging buckets (Current, 1-30, 31-60, 61-90, 90+ days)
   */
  public async getAgingReport(tenantModels: TenantModels) {
    const now = new Date();

    const aging = await tenantModels.Invoice.aggregate([
      {
        $match: {
          status: { $in: ['ISSUED', 'PARTIALLY_PAID', 'PENDING'] },
          balanceDue: { $gt: 0 },
        },
      },
      {
        $project: {
          invoiceNumber: 1,
          customerName: 1,
          balanceDue: 1,
          dueDate: 1,
          daysPastDue: {
            $divide: [{ $subtract: [now, '$dueDate'] }, 1000 * 60 * 60 * 24],
          },
        },
      },
      {
        $group: {
          _id: {
            $switch: {
              branches: [
                { case: { $lte: ['$daysPastDue', 0] }, then: 'Current' },
                { case: { $lte: ['$daysPastDue', 30] }, then: '1-30 Days' },
                { case: { $lte: ['$daysPastDue', 60] }, then: '31-60 Days' },
                { case: { $lte: ['$daysPastDue', 90] }, then: '61-90 Days' },
              ],
              default: '90+ Days',
            },
          },
          totalBalance: { $sum: '$balanceDue' },
          count: { $sum: 1 },
        },
      },
    ]);

    return aging.map((b) => ({
      bucket: b._id,
      totalBalance: Number(b.totalBalance.toFixed(2)),
      invoiceCount: b.count,
    }));
  }
}

export const analyticsService = new AnalyticsService();
