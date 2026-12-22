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
        className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
          isDark
            ? 'bg-[#111722] hover:bg-slate-800 border-slate-800 text-slate-200'
            : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
        } ${className}`}
        title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
        aria-label={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme Switch"
      className={`inline-flex items-center p-0.5 rounded-lg border shrink-0 ${
        isDark
          ? 'bg-[#07090E] border-slate-800'
          : 'bg-slate-100 border-slate-200'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          setTheme('light');
        }}
        aria-pressed={!isDark}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          !isDark
            ? 'bg-white text-slate-900 border border-slate-200'
            : 'text-slate-400 hover:text-white'
        }`}
        title="Light theme"
      >
        <Sun className="w-3.5 h-3.5 shrink-0" />
        <span>Light</span>
      </button>
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          setTheme('dark');
        }}
        aria-pressed={isDark}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          isDark
            ? 'bg-[#111722] text-white border border-slate-700'
            : 'text-slate-600 hover:text-slate-900'
        }`}
        title="Dark theme"
      >
        <Moon className="w-3.5 h-3.5 shrink-0" />
        <span>Dark</span>
      </button>
    </div>
  );
};
