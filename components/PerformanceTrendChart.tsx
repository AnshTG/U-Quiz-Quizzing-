import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { QuizResultRecord, UserProfile } from '../types';
import { getCachedUserHistory } from '../services/firebase';
import { useAppTheme } from '../services/theme';
import { TrendingUp, Clock } from 'lucide-react';

const LOCAL_HISTORY_KEY = 'uquiz_ncert_history_v1';

interface PerformanceTrendChartProps {
  currentSession?: {
    percentage: number;
    score: number;
    total: number;
    subject: string;
    grade: string;
    timestamp: number;
    timeSpentSeconds?: number;
  };
  user?: UserProfile | null;
  history?: QuizResultRecord[];
}

export const PerformanceTrendChart: React.FC<PerformanceTrendChartProps> = ({
  currentSession,
  user,
  history: propHistory = []
}) => {
  const { isDark } = useAppTheme();

  // Reuse history passed down from App state without creating a duplicate Firestore listener
  const sessions = useMemo<QuizResultRecord[]>(() => {
    if (propHistory.length > 0) return propHistory;
    if (user?.uid) {
      const cached = getCachedUserHistory(user.uid);
      if (cached.length > 0) return cached;
    }
    try {
      const stored = localStorage.getItem(LOCAL_HISTORY_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  }, [propHistory, user?.uid]);

  let allRecords: QuizResultRecord[] = [...sessions];

  if (currentSession && (allRecords.length === 0 || allRecords[0]?.score !== currentSession.score || allRecords[0]?.total !== currentSession.total)) {
    const isAlreadyFirst = allRecords[0] && Math.abs(new Date(allRecords[0].date).getTime() - currentSession.timestamp) < 5000;
    if (!isAlreadyFirst) {
      allRecords = [{
        id: `current_${currentSession.timestamp}`,
        date: new Date(currentSession.timestamp).toISOString(),
        config: {
          class: currentSession.grade as any,
          subject: currentSession.subject as any,
          topics: ['Recent'],
          strength: 'Medium',
          quantity: currentSession.total
        },
        score: currentSession.score,
        total: currentSession.total,
        timeSpentSeconds: currentSession.timeSpentSeconds || 0,
        questions: [],
        userAnswers: []
      }, ...allRecords];
    }
  }

  const recentSessions = allRecords.slice(0, 10).reverse();

  if (recentSessions.length === 0) {
    return null;
  }

  const chartData = recentSessions.map((session, index) => {
    const accuracy = session.total > 0 ? Math.round((session.score / session.total) * 100) : 0;
    const dateObj = new Date(session.date);
    const dateFormatted = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const isLast = index === recentSessions.length - 1;

    return {
      sessionNumber: index + 1,
      name: isLast ? 'Current' : `#${index + 1}`,
      date: dateFormatted,
      subject: session.config?.subject || 'General Assessment',
      grade: session.config?.class || '',
      score: session.score,
      total: session.total,
      accuracy,
      timeSpentSeconds: session.timeSpentSeconds || 0,
      isCurrent: isLast
    };
  });

  const latestAccuracy = chartData[chartData.length - 1]?.accuracy ?? 0;
  const previousAccuracy = chartData.length > 1 ? chartData[chartData.length - 2]?.accuracy : latestAccuracy;
  const trendDiff = latestAccuracy - previousAccuracy;

  const averageAccuracy = Math.round(
    chartData.reduce((acc, curr) => acc + curr.accuracy, 0) / chartData.length
  );

  const highestAccuracy = Math.max(...chartData.map(d => d.accuracy));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="p-3 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg text-xs space-y-1.5 min-w-[175px]">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${data.isCurrent ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'}`} />
              {data.name}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{data.date}</span>
          </div>
          <div className="text-slate-700 dark:text-slate-300 font-medium truncate">
            {data.grade} {data.subject}
          </div>
          <div className="flex items-center justify-between pt-0.5 tabular-nums">
            <span className="text-slate-500 dark:text-slate-400">Score</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">{data.score}/{data.total}</span>
          </div>
          <div className="flex items-center justify-between tabular-nums">
            <span className="text-slate-500 dark:text-slate-400">Accuracy</span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{data.accuracy}%</span>
          </div>
          {data.timeSpentSeconds > 0 && (
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800 tabular-nums">
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Time</span>
              <span className="font-mono">{Math.floor(data.timeSpentSeconds / 60)}m {data.timeSpentSeconds % 60}s</span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 space-y-5">
      {/* Chart Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
              10-Session Performance Trend
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Accuracy progression across your last {chartData.length} completed NCERT assessments.
          </p>
        </div>

        {/* Flat Stats Strip */}
        <div className="flex items-center gap-3 bg-slate-50 dark:bg-[#111722] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 w-fit tabular-nums">
          <div className="text-center px-1.5">
            <span className="text-[10px] text-slate-500 block uppercase font-mono">Average</span>
            <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">{averageAccuracy}%</span>
          </div>
          <div className="w-px h-6 bg-slate-200 dark:bg-slate-700" />
          <div className="text-center px-1.5">
            <span className="text-[10px] text-slate-500 block uppercase font-mono">Peak</span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">{highestAccuracy}%</span>
          </div>
          <div className="w-px h-6 bg-slate-200 dark:bg-slate-700" />
          <div className="text-center px-1.5">
            <span className="text-[10px] text-slate-500 block uppercase font-mono">Delta</span>
            <span className={`text-xs font-bold font-mono ${trendDiff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {trendDiff >= 0 ? `+${trendDiff}%` : `${trendDiff}%`}
            </span>
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="h-56 sm:h-64 w-full pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} vertical={false} />

            <XAxis
              dataKey="name"
              stroke={isDark ? '#64748b' : '#94a3b8'}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
            />

            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              stroke={isDark ? '#64748b' : '#94a3b8'}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
              tickFormatter={(val) => `${val}%`}
            />

            <Tooltip content={<CustomTooltip />} />

            <ReferenceLine
              y={averageAccuracy}
              stroke={isDark ? '#64748b' : '#94a3b8'}
              strokeDasharray="4 4"
              opacity={0.8}
              label={{
                value: `Avg ${averageAccuracy}%`,
                position: 'right',
                fill: isDark ? '#94a3b8' : '#475569',
                fontSize: 10
              }}
            />

            <Area
              type="monotone"
              dataKey="accuracy"
              stroke="#10b981"
              strokeWidth={2.5}
              fillOpacity={0.12}
              fill="#10b981"
              activeDot={{
                r: 5,
                fill: '#10b981',
                stroke: isDark ? '#0D1117' : '#FFFFFF',
                strokeWidth: 2
              }}
              dot={{
                r: 3,
                fill: '#10b981',
                strokeWidth: 1,
                stroke: isDark ? '#0D1117' : '#FFFFFF'
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Footer Insight Note */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
        <span>
          {latestAccuracy >= 80
            ? 'Strong performance trend. Keep reinforcing core concepts.'
            : latestAccuracy >= 50
              ? 'Steady progress. Reviewing missed items will lift your accuracy.'
              : 'Focus on chapter summaries to build conceptual accuracy.'}
        </span>
        <span className="font-mono text-slate-500 hidden sm:inline tabular-nums">
          {chartData.length}/10 sessions
        </span>
      </div>
    </div>
  );
};
