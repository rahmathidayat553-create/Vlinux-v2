import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildModuleProgressData, type ModuleProgressPoint } from '../engine/scoring';
import type { LevelDef, LevelScore } from '../engine/types';

interface ServiceProgressChartProps {
  levels: LevelDef[];
  scores: Record<number, LevelScore>;
  theme: 'dark' | 'light';
}

type ChartMetric = 'score' | 'stars';

interface TooltipPayloadItem {
  payload?: ModuleProgressPoint;
}

function CustomChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1520] px-3.5 py-2.5 shadow-lg text-xs space-y-1">
      <div className="font-display font-bold text-slate-900 dark:text-white">
        Level {item.levelId} · {item.serviceLabel}
      </div>
      <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
        <span>Status</span>
        <span
          className={
            item.completed
              ? 'font-semibold text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }
        >
          {item.completed ? 'Tuntas' : 'Belum Dikerjakan'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
        <span>Skor Terbaik</span>
        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
          {item.score} / {item.maxScore}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
        <span>Bintang</span>
        <span className="font-mono tabular-nums font-semibold text-amber-500">
          {item.stars} / 3 ★
        </span>
      </div>
    </div>
  );
}

export function ServiceProgressChart({ levels, scores, theme }: ServiceProgressChartProps) {
  const [metric, setMetric] = useState<ChartMetric>('score');
  const data = buildModuleProgressData(levels, scores);
  const completedModules = data.filter((d) => d.completed).length;
  const totalMaxScore = data.reduce((acc, d) => acc + d.maxScore, 0);
  const totalEarnedScore = data.reduce((acc, d) => acc + d.score, 0);
  const overallPct = totalMaxScore > 0 ? Math.round((totalEarnedScore / totalMaxScore) * 100) : 0;

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisTickColor = isDark ? '#94A3B8' : '#475569';
  const barCompletedColor = metric === 'score' ? '#0EA5E9' : '#F59E0B';
  const barPendingColor = isDark ? '#1E293B' : '#E2E8F0';

  return (
    <section
      aria-labelledby="progress-chart-title"
      data-testid="service-progress-chart"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2
            id="progress-chart-title"
            className="text-base sm:text-lg font-display font-bold text-slate-900 dark:text-white"
          >
            Progres Penguasaan Modul Layanan Linux
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {completedModules === 0
              ? 'Belum ada modul yang tuntas — selesaikan Level 1 (SSH) untuk mengisi grafik capaian.'
              : `${completedModules} dari ${data.length} modul layanan tuntas · Capaian skor total ${overallPct}% (${totalEarnedScore}/${totalMaxScore} poin)`}
          </p>
        </div>

        <div
          role="group"
          aria-label="Pilih metrik grafik"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => setMetric('score')}
            aria-pressed={metric === 'score'}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metric === 'score'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Skor (0–600)
          </button>
          <button
            type="button"
            onClick={() => setMetric('stars')}
            aria-pressed={metric === 'stars'}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metric === 'stars'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Bintang (1–3)
          </button>
        </div>
      </div>

      <div className="w-full h-64 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
            barCategoryGap="24%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
            <XAxis
              dataKey="module"
              tick={{ fill: axisTickColor, fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={{ stroke: gridStroke }}
              tickLine={false}
            />
            <YAxis
              domain={metric === 'score' ? [0, 600] : [0, 3]}
              ticks={metric === 'score' ? [0, 150, 300, 450, 600] : [0, 1, 2, 3]}
              tick={{ fill: axisTickColor, fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.04)' }}
              content={<CustomChartTooltip />}
            />
            <Bar
              dataKey={metric === 'score' ? 'score' : 'stars'}
              radius={[6, 6, 0, 0]}
              maxBarSize={52}
            >
              {data.map((entry) => (
                <Cell
                  key={entry.key}
                  fill={entry.completed ? barCompletedColor : barPendingColor}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Unboxed legend / status summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-xs inline-block"
              style={{ backgroundColor: barCompletedColor }}
            />
            <span>{metric === 'score' ? 'Modul Tuntas (Skor)' : 'Modul Tuntas (Bintang)'}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-xs inline-block"
              style={{ backgroundColor: barPendingColor }}
            />
            <span>Belum Dikerjakan</span>
          </span>
        </div>
        <span className="font-mono tabular-nums">
          Maks. 600 poin per modul (500 tujuan + 100 bonus cepat)
        </span>
      </div>
    </section>
  );
}
