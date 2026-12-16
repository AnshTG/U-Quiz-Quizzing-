import React, { useState, useRef, useEffect } from 'react';
import {
  Home,
  BookOpen,
  Plus,
  MessageCircle,
  Settings,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { AppState } from '../types';
import { useAppTheme } from '../services/theme';
import { triggerHaptic } from '../services/haptics';

interface NotchedFloatingDockProps {
  currentView: AppState;
  onNavigate: (view: AppState) => void;
  onPrimaryPlusClick?: () => void;
  plusMenuActions?: Array<{
    label: string;
    icon?: 'mentor' | 'direct' | 'quiz';
    onClick: () => void;
  }>;
  unreadChatCount?: number;
  containerClassName?: string;
}

export const NotchedFloatingDock: React.FC<NotchedFloatingDockProps> = ({
  currentView,
  onNavigate,
  onPrimaryPlusClick,
  plusMenuActions,
  unreadChatCount = 0,
  containerClassName = '',
}) => {
  const { theme } = useAppTheme();
  const isDark = theme === 'dark';
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setIsPlusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isHomeActive = currentView === AppState.HOME;
  const isSyllabusActive =
    currentView === AppState.CURRICULUM || currentView === AppState.SENIOR_SYLLABUS;
  const isChatActive = currentView === AppState.CHAT;
  const isSettingsActive = currentView === AppState.SETTINGS;

  return (
    <div
      ref={dockRef}
      className={`fixed bottom-3 left-3 right-3 z-40 pointer-events-none flex justify-center pb-[env(safe-area-inset-bottom)] ${containerClassName}`}
    >
      <div className="relative w-full max-w-[420px] pointer-events-auto">
        {/* Quick Plus Action Popover (when custom menu actions are provided, e.g., on Chats view) */}
        {isPlusMenuOpen && plusMenuActions && plusMenuActions.length > 0 && (
          <div
            className={`anim-slide-down absolute bottom-[84px] left-1/2 -translate-x-1/2 w-60 rounded-2xl p-2 shadow-2xl border z-50 space-y-1 ${
              isDark
                ? 'bg-[#181B20] border-slate-700/90 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {plusMenuActions.map((act, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setIsPlusMenuOpen(false);
                  triggerHaptic('selection');
                  act.onClick();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                  isDark
                    ? 'hover:bg-white/10 text-slate-100'
                    : 'hover:bg-slate-100 text-slate-800'
                }`}
              >
                {act.icon === 'mentor' && (
                  <img
                    src="/chatbot-icon.jpg"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                )}
                {act.icon === 'direct' && (
                  <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                {act.icon === 'quiz' && (
                  <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
                )}
                <span>{act.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Center Floating Circular "+" CTA Button sitting in the concave dock notch */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            if (plusMenuActions && plusMenuActions.length > 0) {
              setIsPlusMenuOpen((prev) => !prev);
            } else if (onPrimaryPlusClick) {
              onPrimaryPlusClick();
            } else {
              onNavigate(AppState.SETUP);
            }
          }}
          className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-xl shadow-emerald-500/30 flex items-center justify-center cursor-pointer transition-transform active:scale-95"
          title={plusMenuActions ? 'Create or Start Chat' : 'Build New Quiz'}
          aria-label={plusMenuActions ? 'Create or Start Chat' : 'Build New Quiz'}
        >
          <Plus className={`w-7 h-7 stroke-[2.4] transition-transform duration-200 ${isPlusMenuOpen ? 'rotate-45' : ''}`} />
        </button>

        {/* Floating Notched Dock Shell */}
        <div className="relative h-[68px] w-full rounded-[26px] shadow-2xl shadow-black/45">
          {/* Custom SVG Curved Notched Dock Shape */}
          <svg
            viewBox="0 0 420 72"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-sm"
            aria-hidden="true"
          >
            <path
              d="M 28 0 L 146 0 C 166 0 169 40 210 40 C 251 40 254 0 274 0 L 392 0 Q 420 0 420 26 L 420 46 Q 420 72 392 72 L 28 72 Q 0 72 0 46 L 0 26 Q 0 0 28 0 Z"
              fill="#232528"
              stroke={isDark ? '#32363C' : 'rgba(0,0,0,0.08)'}
              strokeWidth="1"
            />
          </svg>

          {/* Navigation Icons Row: 2 Left + Center Notch Spacer + 2 Right */}
          <div className="relative z-10 h-full grid grid-cols-5 items-center px-2">
            {/* Slot 1: Home */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setIsPlusMenuOpen(false);
                onNavigate(AppState.HOME);
              }}
              className="relative h-full flex flex-col items-center justify-center cursor-pointer group"
              title="Home"
              aria-label="Home"
            >
              {isHomeActive && (
                <span className="absolute top-0 w-8 h-[3px] rounded-b-full bg-emerald-400" />
              )}
              <div
                className={`p-2 rounded-xl transition-colors ${
                  isHomeActive ? 'bg-emerald-500/15 text-emerald-400' : 'text-white/90 group-hover:text-white'
                }`}
              >
                <Home className="w-5 h-5" />
              </div>
            </button>

            {/* Slot 2: Syllabus / Curriculum */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setIsPlusMenuOpen(false);
                onNavigate(AppState.CURRICULUM);
              }}
              className="relative h-full flex flex-col items-center justify-center cursor-pointer group"
              title="Curriculum"
              aria-label="Curriculum"
            >
              {isSyllabusActive && (
                <span className="absolute top-0 w-8 h-[3px] rounded-b-full bg-emerald-400" />
              )}
              <div
                className={`p-2 rounded-xl transition-colors ${
                  isSyllabusActive ? 'bg-emerald-500/15 text-emerald-400' : 'text-white/90 group-hover:text-white'
                }`}
              >
                <BookOpen className="w-5 h-5" />
              </div>
            </button>

            {/* Center Spacer under the Floating "+" Button */}
            <div aria-hidden="true" className="h-full" />

            {/* Slot 3: Chats */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setIsPlusMenuOpen(false);
                onNavigate(AppState.CHAT);
              }}
              className="relative h-full flex flex-col items-center justify-center cursor-pointer group"
              title="Study Chats"
              aria-label="Study Chats"
            >
              {isChatActive && (
                <span className="absolute top-0 w-8 h-[3px] rounded-b-full bg-emerald-400" />
              )}
              <div
                className={`relative p-2 rounded-xl transition-colors ${
                  isChatActive ? 'bg-emerald-500/18 text-emerald-400' : 'text-white/90 group-hover:text-white'
                }`}
              >
                <MessageCircle className={`w-5 h-5 ${isChatActive ? 'fill-emerald-400' : ''}`} />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center justify-center font-mono tabular-nums">
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                )}
              </div>
            </button>

            {/* Slot 4: Dedicated Settings Screen */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setIsPlusMenuOpen(false);
                onNavigate(AppState.SETTINGS);
              }}
              className="relative h-full flex flex-col items-center justify-center cursor-pointer group"
              title="Settings & Preferences"
              aria-label="Settings & Preferences"
            >
              {isSettingsActive && (
                <span className="absolute top-0 w-8 h-[3px] rounded-b-full bg-emerald-400" />
              )}
              <div
                className={`p-2 rounded-xl transition-colors ${
                  isSettingsActive ? 'bg-emerald-500/15 text-emerald-400' : 'text-white/90 group-hover:text-white'
                }`}
              >
                <Settings className="w-5 h-5" />
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
