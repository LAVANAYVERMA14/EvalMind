import React from 'react'
import { LucideIcon } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  accent?: 'teal' | 'indigo' | 'emerald' | 'amber' | 'rose'
}

const ACCENT_MAP: Record<NonNullable<StatCardProps['accent']>, string> = {
  teal: 'bg-teal-500/15 text-teal-400 border-teal-500/25',
  indigo: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25',
  emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  amber: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  rose: 'bg-red-500/15 text-red-400 border-red-500/25',
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'teal',
}) => {
  return (
    <div className="card-surface p-5 flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      <div className={`rounded-lg border p-2.5 ${ACCENT_MAP[accent]}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  )
}
