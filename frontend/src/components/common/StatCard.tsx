import React from 'react';
import { Card } from './Card';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  isPositive?: boolean;
  icon: React.ReactNode;
  subtitle?: string;
  glow?: 'emerald' | 'cyan' | 'violet' | 'none';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  change,
  isPositive = true,
  icon,
  subtitle,
  glow = 'none',
}) => {
  return (
    <Card glow={glow} hoverEffect className="relative overflow-hidden group">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{title}</p>
          <h4 className="text-2xl font-bold text-white mt-1.5 font-mono tracking-tight">{value}</h4>
          
          <div className="flex items-center gap-2 mt-2">
            {change && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  isPositive ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {change}
              </span>
            )}
            {subtitle && <span className="text-xs text-slate-400">{subtitle}</span>}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-200 group-hover:scale-110 transition-transform duration-200">
          {icon}
        </div>
      </div>
    </Card>
  );
};
