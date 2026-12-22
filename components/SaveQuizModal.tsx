import React, { useState } from 'react';
import { QuizConfig, Question, UserProfile, SavedQuizRecord } from '../types';
import { saveQuizToCloudBank } from '../services/firebase';
import { Database, CheckCircle2, AlertCircle, X, Bookmark, Sparkles } from 'lucide-react';
import { CopyErrorButton } from './CopyErrorButton';
import { ModalPortal } from './ModalPortal';

interface SaveQuizModalProps {
  config: QuizConfig;
  questions: Question[];
  user: UserProfile | null;
  onSaved: (savedRecord: SavedQuizRecord) => void;
  onClose: () => void;
  onSignIn: () => void;
}

export const SaveQuizModal: React.FC<SaveQuizModalProps> = ({
  config,
  questions,
  user,
  onSaved,
  onClose,
  onSignIn
}) => {
  const defaultTitle = `${config.class} ${config.subject}: ${config.topics.slice(0, 2).join(', ') || 'Comprehensive Assessment'}`;
  const defaultDesc = `${config.topics.join(', ')} (${questions.length} Qs, ${config.strength} Difficulty, ${config.syllabusYear || '2026-27'})`;

  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState(defaultDesc);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) {
      setError('Sign in to save quizzes.');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      const savedRecord = await saveQuizToCloudBank(
        user.uid,
        title,
        config,
        questions,
        description
      );
      onSaved(savedRecord);
    } catch (err: any) {
      setError(err.message || 'Could not save quiz.');
      setIsSaving(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200" onClick={onClose}>
        <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 max-h-[92dvh] overflow-y-auto custom-scrollbar" onClick={(e) => e.stopPropagation()}>
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white">
              Save Quiz
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {questions.length} questions
            </p>
          </div>
        </div>

        {/* Not Logged In Warning */}
        {!user?.uid ? (
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-center">
            <AlertCircle className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Sign In Required</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Sign in to save this quiz.
              </p>
            </div>
            <button
              onClick={onSignIn}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-bold text-xs shadow-md"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span className="break-words">{error}</span>
                </div>
                <CopyErrorButton compact errorText={error} />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Quiz Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={100}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Notes
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                maxLength={200}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
              />
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-[11px] flex flex-wrap gap-2 text-slate-600 dark:text-slate-400 font-mono">
              <span>{config.class}</span>
              <span>&middot;</span>
              <span>{config.subject}</span>
              <span>&middot;</span>
              <span>{questions.length} Questions</span>
              <span>&middot;</span>
              <span>{config.strength}</span>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#111722] dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {isSaving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>

          </form>
        )}

      </div>
      </div>
    </ModalPortal>
  );
};
