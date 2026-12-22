import React, { useState, useEffect } from 'react';
import { UserProfile, AppState } from '../types';
import { fetchLeaderboardTopUsers, subscribeToLeaderboard, getCachedLeaderboard, LeaderboardResult } from '../services/firebase';
import {
  Trophy,
  RotateCw,
  Zap,
  Target,
  BookOpen,
  Award,
  Crown,
  ChevronRight,
  TrendingUp,
  ShieldCheck,
  UserCheck,
  ArrowLeft
} from 'lucide-react';

interface LeaderboardViewProps {
  user: UserProfile | null;
  onNavigate: (view: AppState) => void;
  onStartQuiz: () => void;
  onSignIn: () => void;
  onBackHome?: () => void;
  backLabel?: string;
}

type SortMetric = 'score' | 'quizzes' | 'accuracy';

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  user,
  onNavigate,
  onStartQuiz,
  onSignIn,
  onBackHome,
  backLabel,
}) => {
  const [sortMetric, setSortMetric] = useState<SortMetric>('score');
  const initialCached = React.useMemo(() => getCachedLeaderboard('score'), []);
  const [data, setData] = useState<LeaderboardResult>(() =>
    initialCached || {
      topUsers: [],
      currentUserRank: null,
      totalParticipants: 0,
      lastUpdated: '',
    }
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialCached);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  useEffect(() => {
    const cached = getCachedLeaderboard(sortMetric);
    if (cached) {
      setData(cached);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    const unsubscribe = subscribeToLeaderboard(user?.uid, sortMetric, (result) => {
      setData(result);
      setIsLoading(false);
      setIsRefreshing(false);
    });

    return () => {
      unsubscribe();
    };
  }, [user?.uid, sortMetric]);

  const loadLeaderboard = async () => {
    setIsRefreshing(true);
    try {
      const result = await fetchLeaderboardTopUsers(user?.uid, sortMetric);
      setData(result);
    } catch (error) {
      console.error('Failed to load leaderboard data:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const top3 = data.topUsers.slice(0, 3);

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center font-bold text-sm shrink-0">
          <Crown className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-xs font-mono tabular-nums shrink-0">
        #{rank}
      </div>
    );
  };

  const getTierLabel = (rank: number, score: number) => {
    if (rank === 1) return 'Top Ranked';
    if (rank <= 3) return 'Top Three';
    if (rank <= 5) return 'Top Five';
    if (score >= 50) return 'Consistent Scholar';
    return 'Active Scholar';
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

      {/* Header */}
      <div className="rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 p-6 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel || 'Back to Dashboard'}</span>
              </button>
            )}
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold">
              <Trophy className="w-3.5 h-3.5" />
              <span>Public Scholar Standings</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
              NCERT Leaderboard
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm max-w-xl leading-relaxed">
              Top 5 public profiles ranked by total score, completed quizzes, or accuracy across Classes 1 to 12. Only public handles and stats are shown.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadLeaderboard}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-600 dark:text-emerald-400' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={onStartQuiz}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Take a Quiz</span>
            </button>
          </div>
        </div>

        {/* Sort Controls */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#111722] rounded-lg border border-slate-200 dark:border-slate-800 w-fit overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setSortMetric('score')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                sortMetric === 'score'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Total Points</span>
            </button>
            <button
              type="button"
              onClick={() => setSortMetric('quizzes')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                sortMetric === 'quizzes'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Quizzes Solved</span>
            </button>
            <button
              type="button"
              onClick={() => setSortMetric('accuracy')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                sortMetric === 'accuracy'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Accuracy %</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>{data.totalParticipants} ranked</span>
            {data.lastUpdated && (
              <>
                <span>&middot;</span>
                <span>Updated {data.lastUpdated}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-14 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <div className="w-7 h-7 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">Loading leaderboard standings...</p>
        </div>
      ) : data.topUsers.length === 0 ? (
        <div className="p-12 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-500 flex items-center justify-center mx-auto">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">No Standings Yet</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Complete an NCERT quiz while signed in to claim the first spot on the leaderboard.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartQuiz}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Start First Quiz</span>
          </button>
        </div>
      ) : (
        <>
          {/* Top 3 Cards */}
          {top3.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {top3.map((entry, idx) => {
                const isFirst = idx === 0;
                const orderClass = idx === 0 ? 'md:order-2' : idx === 1 ? 'md:order-1' : 'md:order-3';
                return (
                  <div
                    key={entry.uid}
                    className={`${orderClass} rounded-xl p-5 bg-white dark:bg-[#0D1117] border flex flex-col justify-between space-y-4 ${
                      isFirst
                        ? 'border-emerald-500/60'
                        : entry.isCurrentUser
                          ? 'border-emerald-500/40'
                          : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {getRankBadge(entry.rank)}
                        <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                          {getTierLabel(entry.rank, entry.totalScore)}
                        </span>
                      </div>
                      {entry.isCurrentUser && (
                        <span className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          You
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {entry.photoURL ? (
                        <img
                          src={entry.photoURL}
                          alt={entry.displayName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-base shrink-0">
                          {entry.displayName[0]?.toUpperCase() || 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {entry.displayName}
                        </h4>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Rank #{entry.rank}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-center tabular-nums">
                      <div>
                        <div className="text-[10px] font-mono uppercase text-slate-500">Score</div>
                        <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">{entry.totalScore}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono uppercase text-slate-500">Quizzes</div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white font-mono">{entry.quizzesCompleted}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-mono uppercase text-slate-500">Accuracy</div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white font-mono">{entry.accuracy}%</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Top 5 Table */}
          <div className="rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">Top 5 Standings</h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Sorted by {sortMetric === 'score' ? 'Points' : sortMetric === 'quizzes' ? 'Quizzes' : 'Accuracy'}
              </span>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 overflow-x-auto">
              {data.topUsers.map((item) => (
                <div
                  key={item.uid}
                  className={`flex items-center justify-between gap-4 px-5 py-3.5 transition-colors ${
                    item.isCurrentUser
                      ? 'bg-emerald-500/10'
                      : 'hover:bg-slate-50 dark:hover:bg-[#111722]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-[200px]">
                    {getRankBadge(item.rank)}

                    {item.photoURL ? (
                      <img
                        src={item.photoURL}
                        alt={item.displayName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-xs border border-slate-200 dark:border-slate-700 shrink-0">
                        {item.displayName[0]?.toUpperCase() || 'U'}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <span className="truncate">{item.displayName}</span>
                        {item.isCurrentUser && (
                          <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                            &middot; You
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {getTierLabel(item.rank, item.totalScore)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 sm:gap-10 shrink-0 tabular-nums font-mono">
                    <div className="text-center min-w-[60px]">
                      <span className="block text-[10px] text-slate-500 uppercase">Quizzes</span>
                      <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {item.quizzesCompleted}
                      </span>
                    </div>

                    <div className="text-center min-w-[60px]">
                      <span className="block text-[10px] text-slate-500 uppercase">Accuracy</span>
                      <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {item.accuracy}%
                      </span>
                    </div>

                    <div className="text-right min-w-[75px]">
                      <span className="block text-[10px] text-slate-500 uppercase">Points</span>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        {item.totalScore}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Current User Standing */}
          {user && data.currentUserRank && (
            <div className="p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-emerald-500/40 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center font-bold font-mono text-sm tabular-nums shrink-0">
                  #{data.currentUserRank.rank}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      Your Standing: Rank #{data.currentUserRank.rank} of {data.totalParticipants}
                    </span>
                    <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {data.currentUserRank.rank <= 5
                      ? 'You are inside the Top 5 leaderboard.'
                      : `${Math.max(1, (data.topUsers[4]?.totalScore || 0) - data.currentUserRank.totalScore + 1)} more points needed to enter the Top 5.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartQuiz}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Practice &amp; Climb</span>
              </button>
            </div>
          )}

          {!user && (
            <div className="p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Want to appear on the leaderboard?</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Sign in with Google to save quiz scores, track your global rank, and store assessments in your Cloud Vault.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Sign in with Google</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
