import React, { useState, useEffect } from 'react';
import { MaintenanceConfig } from '../types';
import { getISTTimeString, getISTDateString } from '../services/firebase';
import { 
  ShieldAlert, 
  Clock, 
  Sparkles, 
  Lock, 
  RefreshCw, 
  Server, 
  CheckCircle2, 
  GraduationCap,
  Activity,
  AlertTriangle
} from 'lucide-react';

interface MaintenanceViewProps {
  config?: MaintenanceConfig;
  onOpenAdminAuth: () => void;
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  config,
  onOpenAdminAuth
}) => {
  const [currentISTTime, setCurrentISTTime] = useState<string>(getISTTimeString());
  const [currentISTDate, setCurrentISTDate] = useState<string>(getISTDateString());
  const [isChecking, setIsChecking] = useState<boolean>(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentISTTime(getISTTimeString());
      setCurrentISTDate(getISTDateString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleManualCheck = () => {
    setIsChecking(true);
    setTimeout(() => {
      setIsChecking(false);
      window.location.reload();
    }, 800);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#07090E] text-slate-900 dark:text-slate-100 flex flex-col justify-between selection:bg-amber-500/20 selection:text-amber-700 dark:selection:text-amber-300 relative overflow-hidden font-sans">
      {/* Top Simple Header */}
      <header className="relative z-10 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] px-4 sm:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500 flex items-center justify-center text-slate-950 font-black">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-base sm:text-lg tracking-tight text-amber-600 dark:text-amber-400">
              U-Quiz NCERT
            </span>
            <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-mono tracking-wide">
              SYSTEM MAINTENANCE
            </span>
          </div>
        </div>

        {/* Live IST Status Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-amber-500/10 dark:bg-[#111722] border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-mono tabular-nums">
          <span className="hidden sm:inline">IST Live:</span>
          <span>{currentISTTime}</span>
        </div>
      </header>

      {/* Main Content Card */}
      <main className="relative z-10 max-w-2xl mx-auto px-4 py-12 sm:py-16 text-center flex-1 flex flex-col justify-center items-center">

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-white dark:bg-[#0D1117] border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-mono font-semibold mb-6">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <span>Scheduled System Optimization &amp; Upgrades</span>
        </div>

        {/* Big Icon */}
        <div className="relative mb-6">
          <div className="w-24 h-24 rounded-xl bg-white dark:bg-[#0D1117] border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto shadow-sm dark:shadow-none">
            <Server className="w-11 h-11 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="absolute -bottom-2 -right-2 p-2 rounded-lg bg-amber-500 text-slate-950">
            <Activity className="w-4 h-4" />
          </div>
        </div>

        {/* Main Title */}
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-4 leading-tight">
          We'll Be Back Shortly!
        </h1>

        {/* Description or Admin Message */}
        <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed mb-8 max-w-lg mx-auto shadow-sm dark:shadow-xl">
          <p className="mb-2">
            {config?.message || 
              "U-Quiz is currently undergoing scheduled platform upgrades to improve syllabus accuracy, speed, and real-time assessment capabilities."
            }
          </p>
          {config?.estimatedDuration && (
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-center gap-2 text-xs text-amber-600 dark:text-amber-400 font-mono">
              <Clock className="w-3.5 h-3.5" />
              <span>Estimated Duration: {config.estimatedDuration}</span>
            </div>
          )}
        </div>

        {/* Interactive Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-sm justify-center">
          <button
            onClick={handleManualCheck}
            disabled={isChecking}
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-sm transition-all border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-sm dark:shadow-lg cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Checking Status...' : 'Check Status'}</span>
          </button>

          <button
            onClick={onOpenAdminAuth}
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500/15 dark:bg-amber-500/20 hover:bg-amber-500/25 dark:hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 font-semibold text-sm transition-all border border-amber-500/40 shadow-sm dark:shadow-lg cursor-pointer"
          >
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Admin Unlock</span>
          </button>
        </div>

        {/* Feature status badges */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 max-w-md w-full text-left">
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm dark:shadow-none">
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-semibold mb-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Data Safe</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">All student quiz records &amp; streaks intact</p>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm dark:shadow-none">
            <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>NCERT Engine</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">Syllabus update in progress</p>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm dark:shadow-none">
            <div className="flex items-center gap-1.5 text-xs text-cyan-700 dark:text-cyan-400 font-semibold mb-1">
              <Clock className="w-3.5 h-3.5" />
              <span>24/7 Monitored</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">Automated deployment active</p>
          </div>
        </div>
      </main>

      {/* Footer info */}
      <footer className="relative z-10 border-t border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950/80 py-4 px-4 text-center text-xs text-slate-500">
        <span>U-Quiz NCERT Academic Portal &bull; IST Date: {currentISTDate}</span>
      </footer>
    </div>
  );
};
