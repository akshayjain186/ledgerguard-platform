import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Receipt,
  Layers,
  CreditCard,
  BarChart3,
  ScrollText,
  KeyRound,
  Settings,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useAppSelector } from '../../hooks';
import { UserRole } from '../../types';

export const Sidebar: React.FC = () => {
  const { user } = useAppSelector((state) => state.auth);
  const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;

  const navItems = [
    { to: '/app/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { to: '/app/invoices', label: 'Invoices & Billing', icon: <Receipt className="w-4 h-4" /> },
    {
      to: '/app/ledger',
      label: 'Ledger & Concurrency',
      icon: <Layers className="w-4 h-4" />,
      badge: 'Zero-Leakage',
    },
    { to: '/app/payments', label: 'Payments & Refunds', icon: <CreditCard className="w-4 h-4" /> },
    { to: '/app/analytics', label: 'Analytics Pipeline', icon: <BarChart3 className="w-4 h-4" /> },
    { to: '/app/audit', label: 'Audit Trail', icon: <ScrollText className="w-4 h-4" /> },
    { to: '/app/tenants', label: 'Tenant Isolation', icon: <Building2 className="w-4 h-4" />, adminOnly: true },
    { to: '/app/security', label: 'RSA & Crypto Keys', icon: <KeyRound className="w-4 h-4" /> },
    { to: '/app/settings', label: 'Company Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <aside className="w-64 bg-[#090d16] border-r border-slate-800/80 flex flex-col h-screen shrink-0 select-none z-20">
      {/* Brand Header */}
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800/80 bg-[#0c1222]/50">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-900/40">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
            Ledger<span className="text-emerald-400">Guard</span>
          </h1>
          <p className="text-[10px] text-slate-400 tracking-wide uppercase font-semibold">Zero-Knowledge SaaS</p>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 py-5 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          Enterprise Engine
        </div>

        {navItems.map((item) => {
          if (item.adminOnly && !isSuperAdmin) return null;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                }`
              }
            >
              <div className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-mono">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </div>

      {/* Engine Status Footer */}
      <div className="p-3 border-t border-slate-800/80 bg-[#0c1222]/30">
        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" /> ACID Engine
            </span>
            <span className="text-emerald-400 text-[10px] font-mono">Active</span>
          </div>
          <p className="text-[10px] text-slate-400 leading-tight">
            Redis Redlock + Mongoose Pool Isolation running on sub-5ms latency.
          </p>
        </div>
      </div>
    </aside>
  );
};
