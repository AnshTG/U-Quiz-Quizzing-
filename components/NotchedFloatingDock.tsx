import React, { useState, useRef, useEffect } from 'react';
import {
  Home,
  BookOpen,
  Plus,
  MessageCircle,
  Settings,
  FileText,
  UserPlus,
} from 'lucide-react';
import { AppState } from '../types';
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
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setIsPlusMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPlusMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const isHomeActive = currentView === AppState.HOME;
  const isSyllabusActive =
    currentView === AppState.CURRICULUM || currentView === AppState.SENIOR_SYLLABUS;
  const isChatActive = currentView === AppState.CHAT;
  const isSettingsActive = currentView === AppState.SETTINGS;

  return (
    <div
      ref={dockRef}
      className={`fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] pb-[env(safe-area-inset-bottom)] ${containerClassName}`}
    >
      <div className="relative max-w-md mx-auto">
        {isPlusMenuOpen && plusMenuActions && plusMenuActions.length > 0 && (
          <div className="anim-slide-down absolute bottom-16 left-1/2 -translate-x-1/2 w-56 rounded-xl p-1.5 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white shadow-lg z-50 space-y-0.5">
            {plusMenuActions.map((act, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setIsPlusMenuOpen(false);
                  triggerHaptic('selection');
                  act.onClick();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left hover:bg-slate-100 dark:hover:bg-[#111722] text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
              >
                {act.icon === 'mentor' && (
                  <img
                    src="/chatbot-icon.jpg"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded object-cover shrink-0"
                  />
                )}
                {act.icon === 'direct' && (
                  <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                {act.icon === 'quiz' && (
                  <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span>{act.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-5 items-center h-14 px-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setIsPlusMenuOpen(false);
              onNavigate(AppState.HOME);
            }}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              isHomeActive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            aria-label="Home"
          >
            <Home className="w-4 h-4" />
            <span className="text-[10px] font-medium">Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setIsPlusMenuOpen(false);
              onNavigate(AppState.CURRICULUM);
            }}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              isSyllabusActive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            aria-label="Study"
          >
            <BookOpen className="w-4 h-4" />
            <span className="text-[10px] font-medium">Study</span>
          </button>

          <div className="flex items-center justify-center">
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
              className="w-10 h-10 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center cursor-pointer transition-colors"
              title={plusMenuActions ? 'Create or Start Chat' : 'New Quiz'}
              aria-label={plusMenuActions ? 'Create or Start Chat' : 'New Quiz'}
            >
              <Plus className={`w-5 h-5 stroke-[2.2] transition-transform duration-150 ${isPlusMenuOpen ? 'rotate-45' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setIsPlusMenuOpen(false);
              onNavigate(AppState.CHAT);
            }}
            className={`relative h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              isChatActive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            aria-label="Chats"
          >
            <div className="relative">
              <MessageCircle className="w-4 h-4" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[14px] h-3.5 px-1 rounded bg-emerald-500 text-slate-950 text-[9px] font-bold flex items-center justify-center font-mono tabular-nums">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-medium">Chats</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setIsPlusMenuOpen(false);
              onNavigate(AppState.SETTINGS);
            }}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              isSettingsActive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
            <span className="text-[10px] font-medium">Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
};
