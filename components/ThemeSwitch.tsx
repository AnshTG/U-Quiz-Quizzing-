import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useAppTheme } from '../services/theme';
import { triggerHaptic } from '../services/haptics';

interface ThemeSwitchProps {
  compact?: boolean;
  className?: string;
}

export const ThemeSwitch: React.FC<ThemeSwitchProps> = ({
  compact = false,
  className = '',
}) => {
  const { theme, setTheme, toggleTheme } = useAppTheme();
  const isDark = theme === 'dark';

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          toggleTheme();
        }}
        className={`min-h-[40px] px-2.5 rounded-full border flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
          isDark
            ? 'bg-[#161920] hover:bg-[#1E232D] border-slate-700 text-white'
            : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
        } ${className}`}
        title={isDark ? 'Switch to White Theme' : 'Switch to Black Theme'}
        aria-label={isDark ? 'Switch to White Theme' : 'Switch to Black Theme'}
      >
        {isDark ? (
          <>
            <Moon className="w-3.5 h-3.5 text-white" />
            <span className="hidden xs:inline">Black</span>
          </>
        ) : (
          <>
            <Sun className="w-3.5 h-3.5 text-slate-900" />
            <span className="hidden xs:inline">White</span>
          </>
        )}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme Switch"
      className={`inline-flex items-center p-0.5 rounded-full border shrink-0 ${
        isDark
          ? 'bg-[#0D1117] border-slate-800'
          : 'bg-slate-100 border-slate-300'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          setTheme('light');
        }}
        aria-pressed={!isDark}
        className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
          !isDark
            ? 'bg-white text-slate-950 shadow-sm border border-slate-200'
            : 'text-slate-400 hover:text-white'
        }`}
        title="White Theme"
      >
        <Sun className="w-3 h-3 shrink-0" />
        <span>White</span>
      </button>
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          setTheme('dark');
        }}
        aria-pressed={isDark}
        className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
          isDark
            ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
            : 'text-slate-600 hover:text-slate-950'
        }`}
        title="Black Theme"
      >
        <Moon className="w-3 h-3 shrink-0" />
        <span>Black</span>
      </button>
    </div>
  );
};
