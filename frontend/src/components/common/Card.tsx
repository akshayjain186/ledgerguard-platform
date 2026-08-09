import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  glow?: 'emerald' | 'cyan' | 'violet' | 'none';
  hoverEffect?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  glow = 'none',
  hoverEffect = false,
  ...props
}) => {
  const glowClasses = {
    none: '',
    emerald: 'border-emerald-500/30 shadow-glow',
    cyan: 'border-cyan-500/30 shadow-glow-cyan',
    violet: 'border-violet-500/30 shadow-glow-violet',
  };

  return (
    <div
      className={twMerge(
        clsx(
          'glass-card rounded-xl p-5 transition-all duration-200',
          hoverEffect && 'hover:border-slate-600 hover:-translate-y-0.5',
          glowClasses[glow],
          className
        )
      )}
      {...props}
    >
      {children}
    </div>
  );
};
