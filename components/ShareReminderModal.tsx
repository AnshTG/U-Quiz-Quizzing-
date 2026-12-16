import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  Send,
  Share2,
  Bell,
  Sparkles,
  BookOpen,
  Trophy,
  ExternalLink,
  RotateCcw,
  AlertCircle
} from 'lucide-react';
import { QuizConfig } from '../types';
import { copyTextToClipboard } from '../services/clipboard';
import { triggerHaptic } from '../services/haptics';
import { ModalPortal } from './ModalPortal';

interface ShareReminderModalProps {
  quizTitle?: string;
  config?: Partial<QuizConfig>;
  quizId?: string;
  myScore?: { score: number; total: number };
  onClose: () => void;
}

export const ShareReminderModal: React.FC<ShareReminderModalProps> = ({
  quizTitle,
  config,
  quizId,
  myScore,
  onClose,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [recipientName, setRecipientName] = useState<string>('');
  const [customNote, setCustomNote] = useState<string>('');
  const [templateType, setTemplateType] = useState<'standard' | 'challenge' | 'exam' | 'quick'>('standard');
  const [isCustomEdited, setIsCustomEdited] = useState<boolean>(false);

  const origin = 'https://uquizzes.vercel.app';

  const cleanClass = (config?.class || '').trim();
  const cleanSubject = (config?.subject || '').trim();
  const cleanTitle = (quizTitle || '').trim();
  const cleanQuizId = (quizId || '').trim();

  const targetLink = useMemo(() => {
    if (cleanQuizId) {
      return `${origin}?quizId=${encodeURIComponent(cleanQuizId)}`;
    }
    const params = new URLSearchParams();
    if (cleanSubject) params.set('subject', cleanSubject);
    if (cleanClass) params.set('class', cleanClass);
    const query = params.toString();
    return query ? `${origin}?${query}` : origin;
  }, [origin, cleanQuizId, cleanSubject, cleanClass]);

  const classSubject = useMemo(() => {
    const combined = [cleanClass, cleanSubject].filter(Boolean).join(' ').trim();
    return combined || cleanTitle || 'NCERT Practice Quiz';
  }, [cleanClass, cleanSubject, cleanTitle]);

  const topicsStr = useMemo(() => {
    const cleanedTopics = (config?.topics || [])
      .map((t) => (typeof t === 'string' ? t.trim() : ''))
      .filter(Boolean);
    if (cleanedTopics.length > 0) {
      return cleanedTopics.slice(0, 3).join(', ');
    }
    if (cleanTitle) return cleanTitle;
    return 'Core Syllabus Chapters';
  }, [config?.topics, cleanTitle]);

  const qCount = config?.quantity && config.quantity > 0 ? config.quantity : 10;

  const generatedMessage = useMemo((): string => {
    const greeting = recipientName.trim() ? `Hey ${recipientName.trim()}!` : 'Hey there!';
    const noteText = customNote.trim() ? `\n\nNote: "${customNote.trim()}"` : '';

    if (templateType === 'challenge' && myScore && myScore.total > 0) {
      const pct = Math.round((myScore.score / myScore.total) * 100);
      return `NCERT Quiz Challenge on U Quiz\n\n${greeting}\nI just scored ${myScore.score}/${myScore.total} (${pct}%) on ${classSubject} - ${topicsStr}.\n\nCan you beat my score? Take the challenge here:\n${targetLink}${noteText}`;
    }

    if (templateType === 'exam') {
      return `Exam Prep Reminder: NCERT Practice Test\n\n${greeting}\nHere is your scheduled practice quiz for ${classSubject}:\nTopics: ${topicsStr}\nQuestions: ${qCount} Questions\n\nStart your practice test here:\n${targetLink}${noteText}`;
    }

    if (templateType === 'quick') {
      return `Quick 5-Minute NCERT Quiz Reminder\n\n${greeting}\nTake 5 minutes to test yourself on ${classSubject} (${topicsStr}).\n\nStart now:\n${targetLink}${noteText}`;
    }

    return `Quiz Study Reminder from U Quiz\n\n${greeting}\nDon't forget to complete your quiz on ${classSubject}.\nTopic: ${topicsStr}\nFormat: ${qCount} Multiple Choice Questions\n\nTake the quiz here:\n${targetLink}${noteText}\n\nPractice daily to maintain your streak.`;
  }, [recipientName, customNote, templateType, myScore, classSubject, topicsStr, qCount, targetLink]);

  const [messageText, setMessageText] = useState<string>(generatedMessage);

  useEffect(() => {
    if (!isCustomEdited) {
      setMessageText(generatedMessage);
    }
  }, [generatedMessage, isCustomEdited]);

  // Guaranteed non-empty message for view, copy, WhatsApp, Telegram, and native share
  const activeMessage = messageText.trim() ? messageText : generatedMessage;

  const handleCopyText = async () => {
    const ok = await copyTextToClipboard(activeMessage);
    if (ok) {
      setCopied(true);
      setStatusNotice(null);
      setTimeout(() => setCopied(false), 2500);
    } else {
      triggerHaptic('error');
      setStatusNotice('Clipboard access was blocked. Select the reminder text above and copy manually.');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(targetLink);
    if (ok) {
      setCopiedLink(true);
      setStatusNotice(null);
      setTimeout(() => setCopiedLink(false), 2500);
    } else {
      triggerHaptic('error');
      setStatusNotice('Could not copy link automatically.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Quiz Reminder: ${classSubject}`,
          text: activeMessage,
          url: targetLink,
        });
        triggerHaptic('success');
        setStatusNotice(null);
        return;
      } catch (e: any) {
        if (e?.name === 'AbortError') {
          return;
        }
      }
    }
    await handleCopyText();
  };

  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(activeMessage)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(targetLink)}&text=${encodeURIComponent(activeMessage)}`;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 anim-modal-backdrop"
        onClick={onClose}
      >
        <div
          className="anim-modal-panel w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto custom-scrollbar"
          onClick={(e) => e.stopPropagation()}
        >

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-display">
                Share Quiz Reminder
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Send a custom study reminder or challenge link to any friend or group
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Close reminder modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Template Selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
            Choose Reminder Style
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => {
                setTemplateType('standard');
                setIsCustomEdited(false);
              }}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                templateType === 'standard'
                  ? 'bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Bell className="w-4 h-4" />
              <span>Friendly Reminder</span>
            </button>

            {myScore && myScore.total > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTemplateType('challenge');
                  setIsCustomEdited(false);
                }}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  templateType === 'challenge'
                    ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/50 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <Trophy className="w-4 h-4" />
                <span>Beat My Score</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTemplateType('exam');
                setIsCustomEdited(false);
              }}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                templateType === 'exam'
                  ? 'bg-sky-500/15 dark:bg-sky-500/20 border-sky-500/50 text-sky-700 dark:text-sky-300'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Exam Prep Alert</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTemplateType('quick');
                setIsCustomEdited(false);
              }}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                templateType === 'quick'
                  ? 'bg-purple-500/15 dark:bg-purple-500/20 border-purple-500/50 text-purple-700 dark:text-purple-300'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>5-Min Quick</span>
            </button>
          </div>
        </div>

        {/* Recipient & Custom Note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
              Friend's Name (Optional)
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Rahul, Priya, Study Group"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-200 text-xs focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
              Custom Personal Note (Optional)
            </label>
            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g. Finish before 8 PM tonight!"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-200 text-xs focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
        </div>

        {/* Editable Non-Empty Message Preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Reminder Message (Editable)
            </span>
            <div className="flex items-center gap-3">
              {isCustomEdited && (
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomEdited(false);
                    setMessageText(generatedMessage);
                  }}
                  className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                data-haptic="custom"
                onClick={handleCopyLink}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <ExternalLink className="w-3 h-3" />}
                <span>{copiedLink ? 'Link Copied!' : 'Copy Link Only'}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={7}
            value={messageText}
            onChange={(e) => {
              setIsCustomEdited(true);
              setMessageText(e.target.value);
            }}
            onBlur={() => {
              if (!messageText.trim()) {
                setIsCustomEdited(false);
                setMessageText(generatedMessage);
              }
            }}
            aria-label="Quiz reminder message"
            className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-emerald-500/60 focus:outline-none font-mono text-xs text-slate-900 dark:text-slate-200 leading-relaxed resize-y min-h-[140px]"
          />
        </div>

        {statusNotice && (
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Sharing Action Buttons */}
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerHaptic('navigate')}
              className="w-full py-2.5 px-4 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#15803d] dark:text-[#25D366] border border-[#25D366]/40 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Share on WhatsApp</span>
            </a>

            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerHaptic('navigate')}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0088cc]/15 hover:bg-[#0088cc]/25 text-[#0369a1] dark:text-[#29b6f6] border border-[#0088cc]/40 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Share on Telegram</span>
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-haptic="custom"
              onClick={handleCopyText}
              className={`w-full py-2.5 px-4 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                copied
                  ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/60'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Reminder Text Copied!' : 'Copy Formatted Reminder'}</span>
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Share via Other Apps</span>
            </button>
          </div>
        </div>

      </div>
      </div>
    </ModalPortal>
  );
};
