import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  AppState,
  UserProfile,
  ChatMessage,
  ChatReplyQuote,
  GeminiChatMessage,
  P2PConversation,
  P2PParticipant,
  QuizConfig,
  FeatureKey,
  MaintenanceConfig,
  QuestionDiscussionContext,
} from '../types';
import {
  sendPublicChatMessage,
  listenToPublicChat,
  deletePublicChatMessage,
  togglePublicChatReaction,
  listenToP2PConversations,
  listenToAllP2PConversationsForAdmin,
  deleteP2PConversation,
  searchScholars,
  getISTTimeString,
} from '../services/firebase';
import { sendGeminiStudyQuery, fetchChatFollowUps, ChatFollowUpItem } from '../services/geminiService';
import { validateChatMessageSecurity } from '../services/securityService';
import {
  compressImageForChat,
  CompressedImageResult,
  formatFileSize,
} from '../services/imageCompression';
import { MathText } from './MathText';
import { CopyErrorButton } from './CopyErrorButton';
import { copyTextToClipboard } from '../services/clipboard';
import { triggerHaptic } from '../services/haptics';
import { ModalPortal } from './ModalPortal';
import { ThemeSwitch } from './ThemeSwitch';
import { NotchedFloatingDock } from './NotchedFloatingDock';
import {
  Sparkles,
  Send,
  Trash2,
  Copy,
  Reply,
  Check,
  CheckCheck,
  ArrowLeft,
  ChevronRight,
  RotateCcw,
  Smile,
  Paperclip,
  X,
  Loader2,
  AlertCircle,
  MessageSquare,
  Search,
  ShieldCheck,
  Edit3,
  CheckCircle2,
} from 'lucide-react';
import { P2PChatView } from './P2PChatView';

interface ChatViewProps {
  user: UserProfile | null;
  isAdmin?: boolean;
  onSignIn: () => void;
  initialTab?: 'gemini' | 'public' | 'p2p';
  onBackHome?: () => void;
  backLabel?: string;
  onOpenEditUsername?: () => void;
  initialPeerUser?: UserProfile | null;
  onStartQuiz?: (config: QuizConfig) => void;
  onFeatureBlocked?: (key: FeatureKey) => void;
  maintenanceConfig?: MaintenanceConfig;
  isAdminUnlocked?: boolean;
  questionDiscussion?: QuestionDiscussionContext | null;
  isQuestionSatisfied?: boolean;
  onMarkQuestionSatisfied?: (questionIndex: number) => void;
  onBackToResults?: () => void;
  onNavigateView?: (view: AppState) => void;
}

const DEFAULT_CLASS_CONTEXT = 'All Classes (1-12)';
const DEFAULT_SUBJECT_CONTEXT = 'All Subjects';
const DEFAULT_PUBLIC_TAG = 'General';
const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '🔥', '💡', '👏'];

function formatChatTime(timestamp?: number, createdAt?: string): string {
  if (typeof timestamp === 'number' && Number.isFinite(timestamp) && timestamp > 0) {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (createdAt) {
    if (createdAt.includes('T')) {
      const parsed = Date.parse(createdAt);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    }
    return createdAt;
  }
  return '';
}

function formatRelativeChatTime(timestamp?: number, createdAt?: string): string {
  let ts = typeof timestamp === 'number' && Number.isFinite(timestamp) && timestamp > 0 ? timestamp : 0;
  if (!ts && createdAt && createdAt.includes('T')) {
    const parsed = Date.parse(createdAt);
    if (!Number.isNaN(parsed)) ts = parsed;
  }
  if (!ts) return createdAt || 'Now';

  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Now';
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs === 1) return '1 hour';
  if (hrs < 24) return `${hrs} hours`;
  if (hrs < 48) return 'Yesterday';
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getPlainPreview(text: string): string {
  return text
    .replace(/\*\*/g, '')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Evaluates whether an AI Study Tutor message explains substantive academic concepts
 * suitable for targeted concept quizzing ("Test me on this").
 */
export function isMessageTestable(msg: GeminiChatMessage): boolean {
  if (msg.role !== 'model') return false;
  if (!msg.content || typeof msg.content !== 'string') return false;
  const text = msg.content.trim();

  if (text.startsWith('⚠️') || text.includes('Unable to complete study analysis') || text.includes('Query was cancelled')) {
    return false;
  }

  if (msg.id === 'welcome_ai_msg' || text.includes('Namaste! I am your NCERT Study Mentor')) {
    return false;
  }

  if (msg.isTestable === false) {
    return false;
  }

  if (text.length < 180) {
    return false;
  }

  const isGreeting = /^(hi|hello|hey|namaste|welcome|good\s+(morning|afternoon|evening)|sure|you'?re\s+welcome|no\s+problem|thanks|thank\s+you|glad\s+to\s+help|of\s+course)[\s!.,]/i.test(text);
  if (isGreeting && text.length < 280) return false;

  const isClarification = /\?[\s]*$/.test(text) && /(which|what|tell me|let me know|would you like|do you want)\s+(grade|class|subject|chapter|topic|concept|doubt|help)/i.test(text);
  if (isClarification) return false;

  const isGenericAdvice = /(make a timetable|sleep 8 hours|stay hydrated|take short breaks|study routine|relax before exam|pomodoro|time management)/i.test(text) &&
    !/(\b(formula|equation|reaction|theorem|law|cell|photosynthesis|gravity|current|voltage|force|osmosis)\b)/i.test(text);
  if (isGenericAdvice) return false;

  const hasAcademicSubjectContent =
    /(\b(formula|equation|theorem|definition|law|principle|property|reaction|molecule|cell|organism|gravity|force|velocity|acceleration|momentum|energy|work|power|current|voltage|resistance|acid|base|salt|photosynthesis|respiration|circulation|reproduction|chromosome|dna|rna|heredity|evolution|fraction|decimal|polynomial|quadratic|triangle|circle|geometry|trigonometry|calculus|probability|statistics|democracy|constitution|dynasty|revolt|monsoon|climate|latitude|longitude|resource|sector|gdp|molarity|atomic|valency|stoichiometry|osmosis|mitosis|meiosis|newton|joule|pascal|coulomb|ohm|amphere|faraday|mendel|dalton|bohr|lavoisier)\b|\\frac|\\times|\\ce|\\alpha|\\beta|\\gamma|\\theta|\$|\bstate\s+and\s+explain\b|\bstep\s*1\b|\bdefinition\s*:|\bconcept\s*:)/i.test(text);

  const hasStructuredBreakdown = (text.includes('\n- ') || text.includes('\n* ') || text.includes('\n1. ') || text.includes('\n2. ')) && text.length >= 220;

  if (!hasAcademicSubjectContent && !hasStructuredBreakdown) {
    return false;
  }

  if (msg.isTestable === true) {
    return true;
  }

  return (hasAcademicSubjectContent || hasStructuredBreakdown) && text.length >= 200;
}

function getTopicTitleFromMessage(content: string, fallbackSubject?: string): string {
  const firstLines = content.split('\n').slice(0, 4).join('\n');
  const boldMatch = firstLines.match(/\*\*([^*]{3,50})\*\*/);
  if (boldMatch && !boldMatch[1].toLowerCase().includes('namaste') && !boldMatch[1].toLowerCase().includes('hello') && !boldMatch[1].toLowerCase().includes('syllabus')) {
    return boldMatch[1].replace(/[:\-]/g, '').trim();
  }

  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    const clean = line.replace(/^[#*>\-\d.\s]+/, '').replace(/[*_`]/g, '').trim();
    if (clean.length >= 4 && clean.length <= 45 && !clean.toLowerCase().includes('namaste') && !clean.toLowerCase().includes('hello')) {
      return clean;
    }
  }

  if (fallbackSubject && fallbackSubject !== 'All Subjects') {
    return `${fallbackSubject} Concept Practice`;
  }
  return 'NCERT Study Concept';
}

interface AiChatInputBarProps {
  questionIndex: number | null;
  isQuestionDiscussion: boolean;
  isQuestionSatisfied: boolean;
  isGeneratingAi: boolean;
  onToggleSatisfied?: () => void;
  onSend: (text: string) => Promise<boolean> | boolean;
}

const AiChatInputBar: React.FC<AiChatInputBarProps> = React.memo(({
  questionIndex,
  isQuestionDiscussion,
  isQuestionSatisfied,
  isGeneratingAi,
  onToggleSatisfied,
  onSend,
}) => {
  const [text, setText] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isGeneratingAi) return;
    setText('');
    const ok = await onSend(trimmed);
    if (!ok) {
      setText(trimmed);
    }
  };

  return (
    <div className="px-3 sm:px-6 pb-3 pt-1.5 shrink-0">
      <form
        onSubmit={handleSubmit}
        className="max-w-4xl mx-auto rounded-2xl bg-[#F8F9FA] dark:bg-[#182229]/95 backdrop-blur-xl border border-slate-200 dark:border-[#2a3942] shadow-sm dark:shadow-xl p-2 flex items-center gap-2"
      >
        {isQuestionDiscussion && onToggleSatisfied && (
          <button
            type="button"
            aria-pressed={isQuestionSatisfied}
            onClick={onToggleSatisfied}
            className={`min-h-[44px] px-3 sm:px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
              isQuestionSatisfied
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-400'
                : 'bg-white dark:bg-[#0D1117] hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
            }`}
            title={
              isQuestionSatisfied
                ? 'Click to unmark satisfied status'
                : 'Mark this question discussion as satisfied'
            }
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{isQuestionSatisfied ? 'Satisfied ✓' : 'Satisfy'}</span>
          </button>
        )}
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            isQuestionDiscussion && questionIndex !== null
              ? `Ask a follow-up question about Q${questionIndex + 1}...`
              : 'Ask Study Mentor any NCERT concept, formula, or numerical...'
          }
          disabled={isGeneratingAi}
          className="flex-1 min-h-[44px] px-3.5 py-2.5 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#2a3942] rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/60"
        />
        <button
          type="submit"
          disabled={!text.trim() || isGeneratingAi}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition-colors cursor-pointer disabled:opacity-40 flex items-center gap-1.5 shrink-0"
          aria-label="Send question"
        >
          {isGeneratingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span className="hidden sm:inline text-xs font-bold">Send</span>
        </button>
      </form>
    </div>
  );
});

AiChatInputBar.displayName = 'AiChatInputBar';

interface AiChatMessageItemProps {
  msg: GeminiChatMessage;
  isQuestionDiscussion: boolean;
  questionNumber: number | null;
  isTestMeDisabled: boolean;
  isCopied: boolean;
  onTestMe: (msg: GeminiChatMessage) => void;
  onCopy: (id: string, content: string) => void;
}

const AiChatMessageItem: React.FC<AiChatMessageItemProps> = React.memo(({
  msg,
  isQuestionDiscussion,
  questionNumber,
  isTestMeDisabled,
  isCopied,
  onTestMe,
  onCopy,
}) => {
  const isAi = msg.role === 'model';
  const testable = useMemo(
    () => (isAi && !isQuestionDiscussion ? isMessageTestable(msg) : false),
    [isAi, isQuestionDiscussion, msg]
  );

  return (
    <div className={`flex flex-col ${isAi ? 'items-start' : 'items-end'} space-y-1.5`}>
      <div
        className={`max-w-[92%] sm:max-w-[85%] p-4 rounded-2xl text-sm select-text shadow-sm ${
          isAi
            ? 'bg-[#F2F4F7] dark:bg-[#182229] text-slate-900 dark:text-[#e9edef] rounded-tl-sm border border-slate-200 dark:border-[#2a3942]'
            : 'bg-[#005c4b] text-white rounded-tr-sm'
        }`}
      >
        <div className="overflow-x-auto break-words">
          <MathText content={msg.content} tone={isAi ? 'surface' : 'on-dark'} />
        </div>

        {isAi && (
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-2.5 border-t border-slate-200 dark:border-[#2a3942]/70 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-slate-500 dark:text-slate-400 text-[11px]">
                {isQuestionDiscussion && questionNumber !== null
                  ? `Question ${questionNumber} Support`
                  : 'NCERT Syllabus'}
              </span>
              {testable && !isTestMeDisabled && (
                <button
                  type="button"
                  onClick={() => onTestMe(msg)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 border border-emerald-500/40 transition-colors cursor-pointer shrink-0"
                  title="Practice questions on this concept"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Test me on this</span>
                </button>
              )}
            </div>
            {msg.id.startsWith('err_') ? (
              <CopyErrorButton
                compact
                errorText={msg.content.replace(/^⚠️\s*\*\*[^*]+\*\*\s*/i, '').trim()}
              />
            ) : (
              <button
                type="button"
                onClick={() => onCopy(msg.id, msg.content)}
                className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer text-xs shrink-0 py-1"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Answer</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

AiChatMessageItem.displayName = 'AiChatMessageItem';

interface PublicChatInputBarProps {
  hasDraftImage: boolean;
  isCompressingImage: boolean;
  isSendingPublic: boolean;
  onAttachClick: () => void;
  onSend: (text: string) => Promise<boolean> | boolean;
}

const PublicChatInputBar: React.FC<PublicChatInputBarProps> = React.memo(({
  hasDraftImage,
  isCompressingImage,
  isSendingPublic,
  onAttachClick,
  onSend,
}) => {
  const [text, setText] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && !hasDraftImage) || isSendingPublic) return;
    setText('');
    const ok = await onSend(trimmed);
    if (!ok) {
      setText(trimmed);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <button
        type="button"
        onClick={onAttachClick}
        disabled={isCompressingImage}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#1e2a32] text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 border border-slate-200 dark:border-[#2a3942] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
        title="Attach study photo / question diagram"
        aria-label="Attach image"
      >
        {isCompressingImage ? (
          <Loader2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 animate-spin" />
        ) : (
          <Paperclip className="w-4 h-4" />
        )}
      </button>

      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ask an academic question in Public Study Room..."
        className="flex-1 min-h-[44px] px-3.5 py-2.5 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#2a3942] rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/60"
      />

      <button
        type="submit"
        disabled={(!text.trim() && !hasDraftImage) || isSendingPublic}
        className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center shrink-0"
        aria-label="Send public message"
      >
        {isSendingPublic ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
      </button>
    </form>
  );
});

PublicChatInputBar.displayName = 'PublicChatInputBar';

interface PublicChatMessageItemProps {
  msg: ChatMessage;
  isMine: boolean;
  currentUserId?: string;
  isAdmin: boolean;
  isCopied: boolean;
  isReactionOpen: boolean;
  isConfirmingDelete: boolean;
  onStartP2P: (msg: ChatMessage) => void;
  onLightbox: (data: { url: string; name?: string; author?: string; time?: string }) => void;
  onReaction: (msgId: string, emoji: string) => void;
  onStartReply: (msg: ChatMessage) => void;
  onCopy: (id: string, text: string) => void;
  onToggleReactionPicker: (msgId: string) => void;
  onRequestDelete: (msgId: string | null) => void;
  onConfirmDelete: (msgId: string) => void;
}

const PublicChatMessageItem: React.FC<PublicChatMessageItemProps> = React.memo(({
  msg,
  isMine,
  currentUserId,
  isAdmin,
  isCopied,
  isReactionOpen,
  isConfirmingDelete,
  onStartP2P,
  onLightbox,
  onReaction,
  onStartReply,
  onCopy,
  onToggleReactionPicker,
  onRequestDelete,
  onConfirmDelete,
}) => {
  const reactions = msg.reactions || {};
  const formattedTime = formatChatTime(msg.timestamp, msg.createdAt);

  return (
    <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} space-y-1 group`}>
      <div
        className={`max-w-[88%] sm:max-w-[74%] p-3.5 rounded-2xl shadow-sm space-y-1.5 ${
          isMine
            ? 'bg-[#005c4b] text-white rounded-tr-sm'
            : 'bg-[#F2F4F7] dark:bg-[#182229] text-slate-900 dark:text-[#e9edef] rounded-tl-sm border border-slate-200 dark:border-[#2a3942]'
        }`}
      >
        <div className={`flex items-center justify-between gap-2 pb-1 border-b ${
          isMine ? 'border-white/15' : 'border-slate-200 dark:border-black/15'
        }`}>
          <div className="flex items-center gap-1.5 truncate min-w-0">
            {isMine ? (
              <span className="text-xs font-bold truncate text-emerald-200">
                {msg.userName}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onStartP2P(msg)}
                className="text-xs font-bold truncate text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer text-left"
                title={`Message @${msg.userUsername || 'scholar'}`}
              >
                {msg.userName}
              </button>
            )}
            {msg.userUsername && (
              <span className={`text-[11px] font-mono truncate ${
                isMine ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
              }`}>
                @{msg.userUsername}
              </span>
            )}
          </div>
          {msg.isPending && (
            <span className="text-[10px] font-mono text-emerald-200/80 shrink-0">Sending</span>
          )}
        </div>

        {msg.replyTo && (
          <div className={`p-2 rounded-xl border text-xs space-y-0.5 select-text ${
            isMine ? 'bg-black/25 border-emerald-400/35' : 'bg-white/80 dark:bg-black/25 border-emerald-500/30'
          }`}>
            <span className={`font-bold text-[11px] block ${
              isMine ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
            }`}>
              {msg.replyTo.senderName}
            </span>
            <p className={`text-[11px] line-clamp-2 ${
              isMine ? 'text-white/80' : 'text-slate-600 dark:text-slate-300'
            }`}>
              {msg.replyTo.message}
            </p>
          </div>
        )}

        {msg.message && (
          <div className="text-xs sm:text-sm select-text break-words">
            <MathText content={msg.message} tone={isMine ? 'on-dark' : 'surface'} />
          </div>
        )}

        {msg.imageUrl && (
          <div className="mt-2 rounded-xl overflow-hidden max-w-sm border border-black/15 dark:border-black/25">
            <img
              src={msg.imageUrl}
              alt={msg.imageName || 'Shared diagram'}
              className="w-full max-h-56 object-cover cursor-pointer hover:opacity-90"
              onClick={() =>
                onLightbox({
                  url: msg.imageUrl!,
                  name: msg.imageName,
                  author: msg.userName,
                  time: formattedTime,
                })
              }
            />
          </div>
        )}

        <div className={`flex items-center justify-end gap-1.5 text-[10px] font-mono pt-0.5 ${
          isMine ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
        }`}>
          <span>{formattedTime}</span>
          {isMine && <CheckCheck className="w-3.5 h-3.5 text-emerald-300" />}
        </div>

        {Object.keys(reactions).length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 pt-1 border-t ${
            isMine ? 'border-white/15' : 'border-slate-200 dark:border-black/15'
          }`}>
            {Object.entries(reactions).map(([emoji, uids]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReaction(msg.id, emoji)}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-mono flex items-center gap-1 cursor-pointer border ${
                  currentUserId && uids.includes(currentUserId)
                    ? isMine
                      ? 'bg-white/20 text-white border-white/30'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/40'
                    : isMine
                      ? 'bg-black/20 text-white/85 border-transparent'
                      : 'bg-white dark:bg-black/20 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-transparent'
                }`}
              >
                <span>{emoji}</span>
                <span>{uids.length}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center gap-1 text-slate-500 dark:text-slate-400">
        <button
          type="button"
          onClick={() => onStartReply(msg)}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#182229] hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
          title="Reply to message"
        >
          <Reply className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onCopy(msg.id, msg.message || msg.imageUrl || '')}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#182229] hover:text-slate-900 dark:hover:text-white cursor-pointer"
          title="Copy message"
        >
          {isCopied ? (
            <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onToggleReactionPicker(msg.id)}
          className="reaction-trigger-btn p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#182229] hover:text-slate-900 dark:hover:text-white cursor-pointer"
          title="Add reaction"
        >
          <Smile className="w-3.5 h-3.5" />
        </button>
        {(isMine || isAdmin) && (
          isConfirmingDelete ? (
            <div className="flex items-center gap-1 bg-rose-500/15 border border-rose-500/40 rounded-lg px-2 py-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onConfirmDelete(msg.id)}
                className="text-rose-600 dark:text-rose-300 hover:text-rose-800 dark:hover:text-white font-bold cursor-pointer"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(null)}
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white ml-1 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(msg.id)}
              className="p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              title="Delete message"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )
        )}
      </div>

      {isReactionOpen && (
        <div className="reaction-picker-container flex items-center gap-1 p-1 bg-white dark:bg-[#182229] border border-slate-200 dark:border-[#2a3942] rounded-xl shadow-xl z-20">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReaction(msg.id, emoji)}
              className="p-1.5 hover:scale-125 transition-transform text-sm cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

PublicChatMessageItem.displayName = 'PublicChatMessageItem';

export const ChatView: React.FC<ChatViewProps> = ({
  user,
  isAdmin = false,
  onSignIn,
  initialTab,
  onBackHome,
  backLabel,
  onOpenEditUsername,
  initialPeerUser: externalPeerUser,
  onStartQuiz,
  onFeatureBlocked,
  maintenanceConfig,
  isAdminUnlocked = false,
  questionDiscussion = null,
  isQuestionSatisfied = false,
  onMarkQuestionSatisfied,
  onBackToResults,
  onNavigateView,
}) => {
  const [activeTab, setActiveTab] = useState<'directory' | 'public' | 'p2p' | 'quiz_ai'>(() => {
    if (questionDiscussion) return 'quiz_ai';
    if (externalPeerUser) return 'p2p';
    if (initialTab === 'public') return 'public';
    if (initialTab === 'p2p') return 'p2p';
    if (initialTab === 'gemini') return 'quiz_ai';
    return 'directory';
  });

  const [selectedPeerForP2P, setSelectedPeerForP2P] = useState<UserProfile | null>(externalPeerUser || null);
  const [selectedConversationIdForP2P, setSelectedConversationIdForP2P] = useState<string | null>(null);
  const [adminAllP2PMode, setAdminAllP2PMode] = useState<boolean>(false);
  const [p2pConversations, setP2PConversations] = useState<P2PConversation[]>([]);
  const [directoryFilter, setDirectoryFilter] = useState<'all' | 'direct' | 'unread' | 'ai'>('all');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [scholarSearchQuery, setScholarSearchQuery] = useState('');
  const [searchedScholars, setSearchedScholars] = useState<UserProfile[]>([]);
  const [isSearchingScholars, setIsSearchingScholars] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const aiChatScrollContainerRef = useRef<HTMLDivElement>(null);

  const [geminiMessages, setGeminiMessages] = useState<GeminiChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem('uquiz_gemini_chat_history');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return [
      {
        id: 'welcome_ai_msg',
        role: 'model',
        content: `**Namaste! I am your NCERT Study Mentor & Doubt Solver.**\n\nI can explain concepts across **Classes 1–12 (NCF-SE & NCERT)**, break down mathematical numericals, balance chemical equations, or give you personalized practice questions.\n\n*What topic or chapter would you like to explore today?*`,
        timestamp: Date.now(),
        subjectContext: DEFAULT_SUBJECT_CONTEXT,
        classContext: DEFAULT_CLASS_CONTEXT,
        reactions: { '💡': 1 },
        isTestable: false,
      },
    ];
  });

  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isConfirmingAiReset, setIsConfirmingAiReset] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const geminiMessagesEndRef = useRef<HTMLDivElement>(null);
  const aiRequestAbortRef = useRef<AbortController | null>(null);

  const discussionThreadKey = questionDiscussion
    ? `q_${questionDiscussion.questionIndex}_${questionDiscussion.question.slice(0, 64)}`
    : null;

  const [discussionThreads, setDiscussionThreads] = useState<Record<string, GeminiChatMessage[]>>(() => {
    try {
      const saved = sessionStorage.getItem('uquiz_question_discussions_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const autoExplainedKeysRef = useRef<Set<string>>(new Set());

  const activeAiMessages = useMemo(
    () => (discussionThreadKey ? (discussionThreads[discussionThreadKey] || []) : geminiMessages),
    [discussionThreadKey, discussionThreads, geminiMessages]
  );

  const followUpThreadKey = discussionThreadKey || 'general_ai_chat';
  const [followUpsByThread, setFollowUpsByThread] = useState<
    Record<string, { lastMsgId: string; items: ChatFollowUpItem[] }>
  >(() => {
    try {
      const saved = sessionStorage.getItem('uquiz_chat_followups_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [isLoadingFollowUps, setIsLoadingFollowUps] = useState(false);
  const inFlightFollowUpKeyRef = useRef<string | null>(null);

  // Public Study Room State
  const [publicMessages, setPublicMessages] = useState<ChatMessage[]>([]);
  const [isLoadingPublicChat, setIsLoadingPublicChat] = useState<boolean>(true);
  const [pendingMessages, setPendingMessages] = useState<ChatMessage[]>([]);
  const [isSendingPublic, setIsSendingPublic] = useState(false);
  const [publicError, setPublicError] = useState<string | null>(null);
  const [draftImage, setDraftImage] = useState<CompressedImageResult | null>(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [publicReplyingTo, setPublicReplyingTo] = useState<ChatReplyQuote | null>(null);
  const [copiedPublicMsgId, setCopiedPublicMsgId] = useState<string | null>(null);
  const [confirmDeletePublicMsgId, setConfirmDeletePublicMsgId] = useState<string | null>(null);
  const [confirmDeleteConvoId, setConfirmDeleteConvoId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name?: string;
    author?: string;
    time?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const publicMessagesEndRef = useRef<HTMLDivElement>(null);
  const [activeReactionPickerId, setActiveReactionPickerId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      aiRequestAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.reaction-picker-container') && !target.closest('.reaction-trigger-btn')) {
        setActiveReactionPickerId(null);
      }
    };
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('uquiz_gemini_chat_history', JSON.stringify(geminiMessages));
    } catch (e) {
      console.warn('Failed to save AI chat history locally', e);
    }
  }, [geminiMessages]);

  useEffect(() => {
    try {
      sessionStorage.setItem('uquiz_question_discussions_v1', JSON.stringify(discussionThreads));
    } catch {
      // ignore
    }
  }, [discussionThreads]);

  useEffect(() => {
    try {
      sessionStorage.setItem('uquiz_chat_followups_v1', JSON.stringify(followUpsByThread));
    } catch {
      // ignore
    }
  }, [followUpsByThread]);

  // Generate context-aware follow-up chips inside Question Discussion (saves quota vs general chat)
  useEffect(() => {
    if (activeTab !== 'quiz_ai' || !questionDiscussion || isGeneratingAi) return;

    const lastMsg = activeAiMessages[activeAiMessages.length - 1];
    if (lastMsg?.id?.startsWith('err_')) return;

    const shouldGenerate = activeAiMessages.length === 0 || lastMsg?.role === 'model';
    if (!shouldGenerate) return;

    const targetMsgId = lastMsg?.id || 'init';
    const cached = followUpsByThread[followUpThreadKey];
    if (cached && cached.lastMsgId === targetMsgId) return;

    const requestSignature = `${followUpThreadKey}:${targetMsgId}`;
    if (inFlightFollowUpKeyRef.current === requestSignature) return;

    const controller = new AbortController();
    inFlightFollowUpKeyRef.current = requestSignature;
    setIsLoadingFollowUps(true);

    fetchChatFollowUps(
      {
        messages: activeAiMessages
          .slice(-4)
          .map((m) => ({ role: m.role, content: m.content })),
        classContext: questionDiscussion.className || DEFAULT_CLASS_CONTEXT,
        subjectContext: questionDiscussion.subject || DEFAULT_SUBJECT_CONTEXT,
        questionContext: questionDiscussion,
      },
      controller.signal
    )
      .then((items) => {
        if (controller.signal.aborted) return;
        setFollowUpsByThread((prev) => ({
          ...prev,
          [followUpThreadKey]: {
            lastMsgId: targetMsgId,
            items,
          },
        }));
      })
      .finally(() => {
        if (inFlightFollowUpKeyRef.current === requestSignature) {
          inFlightFollowUpKeyRef.current = null;
        }
        if (!controller.signal.aborted) {
          setIsLoadingFollowUps(false);
        }
      });

    return () => {
      controller.abort();
      if (inFlightFollowUpKeyRef.current === requestSignature) {
        inFlightFollowUpKeyRef.current = null;
      }
    };
  }, [
    activeTab,
    isGeneratingAi,
    activeAiMessages,
    questionDiscussion,
    followUpThreadKey,
    followUpsByThread,
  ]);

  const triggerQuestionDiscussion = useCallback(
    (ctx: QuestionDiscussionContext, threadKey: string) => {
      aiRequestAbortRef.current?.abort();
      const controller = new AbortController();
      aiRequestAbortRef.current = controller;
      autoExplainedKeysRef.current.add(threadKey);

      const effClass = ctx.className || DEFAULT_CLASS_CONTEXT;
      const effSubject = ctx.subject || DEFAULT_SUBJECT_CONTEXT;

      const statusLine = !ctx.userAnswer
        ? 'I skipped this question.'
        : ctx.userAnswer.trim() === ctx.correctAnswer.trim()
        ? `I selected "${ctx.userAnswer}", which was marked correct.`
        : `I selected "${ctx.userAnswer}", which was incorrect (correct answer: "${ctx.correctAnswer}").`;

      const openingPrompt = `Explain Question ${ctx.questionIndex + 1} clearly: "${ctx.question}"\n${statusLine}\nBreak down why the correct answer holds and clarify any subtle concept or trap in the options.`;

      const seedUserMsg: GeminiChatMessage = {
        id: `q_user_${Date.now()}`,
        role: 'user',
        content: `Let's discuss **Question ${ctx.questionIndex + 1}**: ${ctx.question}`,
        timestamp: Date.now(),
        subjectContext: effSubject,
        classContext: effClass,
        isTestable: false,
      };

      setDiscussionThreads((prev) => ({
        ...prev,
        [threadKey]: [seedUserMsg],
      }));
      setIsGeneratingAi(true);

      sendGeminiStudyQuery(
        {
          messages: [{ role: 'user', content: openingPrompt }],
          classContext: effClass,
          subjectContext: effSubject,
          questionContext: ctx,
        },
        controller.signal
      )
        .then((response) => {
          if (controller.signal.aborted) return;
          const aiMsg: GeminiChatMessage = {
            id: `q_ai_${Date.now()}`,
            role: 'model',
            content: response.reply,
            timestamp: Date.now(),
            subjectContext: effSubject,
            classContext: effClass,
            isTestable: response.isTestable,
          };
          setDiscussionThreads((prev) => ({
            ...prev,
            [threadKey]: [...(prev[threadKey] || [seedUserMsg]), aiMsg],
          }));
        })
        .catch((err: any) => {
          if (controller.signal.aborted || err?.name === 'AbortError' || /cancelled/i.test(String(err?.message || ''))) {
            return;
          }
          const fallbackContent = ctx.explanation
            ? `**Saved Rationale for Question ${ctx.questionIndex + 1}:**\n\n${ctx.explanation}\n\n*(Ask any specific follow-up below if you'd like further clarification.)*`
            : `⚠️ **Unable to reach Study Mentor:** ${err?.message || 'Network error'}. Ask a follow-up message to retry.`;
          const fallbackMsg: GeminiChatMessage = {
            id: `q_fallback_${Date.now()}`,
            role: 'model',
            content: fallbackContent,
            timestamp: Date.now(),
            isTestable: false,
          };
          setDiscussionThreads((prev) => ({
            ...prev,
            [threadKey]: [...(prev[threadKey] || [seedUserMsg]), fallbackMsg],
          }));
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsGeneratingAi(false);
          }
        });
    },
    []
  );

  useEffect(() => {
    if (!questionDiscussion || !discussionThreadKey) return;
    setActiveTab('quiz_ai');
    setIsConfirmingAiReset(false);

    const existing = discussionThreads[discussionThreadKey];
    if (existing && existing.length > 0) return;
    if (autoExplainedKeysRef.current.has(discussionThreadKey)) return;

    triggerQuestionDiscussion(questionDiscussion, discussionThreadKey);
  }, [discussionThreadKey, questionDiscussion, discussionThreads, triggerQuestionDiscussion]);

  useEffect(() => {
    setIsLoadingPublicChat(true);
    const unsub = listenToPublicChat((msgs) => {
      setPublicMessages(msgs);
      setIsLoadingPublicChat(false);
      const deliveredIds = new Set(msgs.map(m => m.id));
      setPendingMessages(prev => prev.filter(p => !deliveredIds.has(p.id)));
    }, 100);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user?.uid) {
      setP2PConversations([]);
      return;
    }

    if (isAdmin && adminAllP2PMode) {
      const unsub = listenToAllP2PConversationsForAdmin((list) => {
        setP2PConversations(list);
      });
      return () => unsub();
    } else {
      const unsub = listenToP2PConversations(user.uid, (list) => {
        setP2PConversations(list);
      });
      return () => unsub();
    }
  }, [user?.uid, isAdmin, adminAllP2PMode]);

  useEffect(() => {
    if (!scholarSearchQuery.trim() || !user?.uid) {
      setSearchedScholars([]);
      setIsSearchingScholars(false);
      return;
    }

    setIsSearchingScholars(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchScholars(scholarSearchQuery, user.uid);
        setSearchedScholars(res);
      } catch (err) {
        console.warn('Search scholars error:', err);
      } finally {
        setIsSearchingScholars(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [scholarSearchQuery, user?.uid]);

  useEffect(() => {
    if (activeTab === 'public') {
      publicMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [publicMessages, activeTab]);

  useEffect(() => {
    if (activeTab === 'quiz_ai' && aiChatScrollContainerRef.current) {
      aiChatScrollContainerRef.current.scrollTop = aiChatScrollContainerRef.current.scrollHeight;
    }
  }, [geminiMessages, discussionThreads, isGeneratingAi, activeTab]);

  useEffect(() => {
    if (activeTab === 'quiz_ai') {
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.body.scrollTop = 0;
      document.documentElement.scrollTop = 0;
      if (aiChatScrollContainerRef.current) {
        aiChatScrollContainerRef.current.scrollTop = aiChatScrollContainerRef.current.scrollHeight;
      }
    }
  }, [activeTab]);

  const handleStartP2PWithPeer = (peerUser: UserProfile | P2PParticipant, conversationId?: string | null) => {
    if (!user) {
      onSignIn();
      return;
    }
    setSelectedConversationIdForP2P(conversationId || null);
    setSelectedPeerForP2P({
      uid: peerUser.uid,
      displayName: peerUser.displayName || 'Scholar',
      username: (peerUser as any).username || 'scholar',
      photoURL: peerUser.photoURL || null,
      email: null,
    });
    setActiveTab('p2p');
  };

  const handleSendGemini = useCallback(async (overrideText?: string): Promise<boolean> => {
    const text = (overrideText || '').trim();
    if (!text || isGeneratingAi) return false;

    const effClass = questionDiscussion?.className || DEFAULT_CLASS_CONTEXT;
    const effSubject = questionDiscussion?.subject || DEFAULT_SUBJECT_CONTEXT;

    const userMsg: GeminiChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
      subjectContext: effSubject,
      classContext: effClass,
    };

    const appendMessage = (msg: GeminiChatMessage) => {
      if (discussionThreadKey) {
        setDiscussionThreads((prev) => ({
          ...prev,
          [discussionThreadKey]: [...(prev[discussionThreadKey] || []), msg],
        }));
      } else {
        setGeminiMessages((prev) => [...prev, msg]);
      }
    };

    const historySnapshot = discussionThreadKey
      ? (discussionThreads[discussionThreadKey] || [])
      : geminiMessages;

    aiRequestAbortRef.current?.abort();
    const controller = new AbortController();
    aiRequestAbortRef.current = controller;

    appendMessage(userMsg);
    setIsConfirmingAiReset(false);
    setIsGeneratingAi(true);

    try {
      const response = await sendGeminiStudyQuery(
        {
          messages: [
            ...historySnapshot.slice(-6).map((m) => ({ role: m.role, content: m.content })),
            { role: 'user', content: text },
          ],
          classContext: effClass,
          subjectContext: effSubject,
          ...(questionDiscussion ? { questionContext: questionDiscussion } : {}),
        },
        controller.signal
      );

      if (controller.signal.aborted) return true;

      const aiMsg: GeminiChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'model',
        content: response.reply,
        timestamp: Date.now(),
        subjectContext: effSubject,
        classContext: effClass,
        reactions: { '💡': 1 },
        isTestable: response.isTestable,
      };

      appendMessage(aiMsg);
      return true;
    } catch (err: any) {
      if (controller.signal.aborted || err?.name === 'AbortError' || /cancelled/i.test(String(err?.message || ''))) {
        return true;
      }
      triggerHaptic('error');
      const errorMsg: GeminiChatMessage = {
        id: `err_${Date.now()}`,
        role: 'model',
        content: `⚠️ **Unable to complete study analysis:** ${err.message || 'Network connectivity error'}. Please try asking again.`,
        timestamp: Date.now(),
        subjectContext: effSubject,
        classContext: effClass,
      };
      appendMessage(errorMsg);
      return true;
    } finally {
      if (!controller.signal.aborted) {
        setIsGeneratingAi(false);
      }
    }
  }, [isGeneratingAi, questionDiscussion, discussionThreadKey, discussionThreads, geminiMessages]);

  const handleTestMeOnThis = (msg: GeminiChatMessage) => {
    if (!isAdminUnlocked && maintenanceConfig?.features?.test_me_practice?.isUnderMaintenance) {
      onFeatureBlocked?.('test_me_practice');
      return;
    }
    if (!isAdminUnlocked && maintenanceConfig?.features?.quiz_generation?.isUnderMaintenance) {
      onFeatureBlocked?.('quiz_generation');
      return;
    }

    const topicTitle = getTopicTitleFromMessage(msg.content, msg.subjectContext || DEFAULT_SUBJECT_CONTEXT);
    const targetClass = (msg.classContext && !msg.classContext.toLowerCase().includes('all'))
      ? msg.classContext
      : 'Class 10';
    const targetSubject = (msg.subjectContext && !msg.subjectContext.toLowerCase().includes('all'))
      ? msg.subjectContext
      : 'Science';

    const config: QuizConfig = {
      class: targetClass,
      subject: targetSubject,
      topics: [topicTitle],
      strength: 'Medium',
      quantity: 5,
      timeLimitMinutes: 0,
      syllabusYear: '2026-27',
      questionType: 'single',
      sourceType: 'notes',
      sourceTitle: topicTitle,
      sourceContent: msg.content,
    };

    if (onStartQuiz) {
      onStartQuiz(config);
    }
  };

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];

    if (!file.type.startsWith('image/')) {
      setPublicError('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    try {
      setIsCompressingImage(true);
      setPublicError(null);
      const compressed = await compressImageForChat(file);
      setDraftImage(compressed);
    } catch (err: any) {
      console.error('Compression failed:', err);
      setPublicError(err.message || 'Image compression failed. Try another picture.');
    } finally {
      setIsCompressingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSendPublic = useCallback(async (rawText: string): Promise<boolean> => {
    if (!user) {
      onSignIn();
      return false;
    }

    const text = rawText.trim();
    if (!text && !draftImage) return false;

    if (text) {
      const securityCheck = validateChatMessageSecurity(text, user);
      if (!securityCheck.isSafe) {
        setPublicError(securityCheck.error || 'Message does not conform to academic safety standards.');
        return false;
      }
    }

    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const image = draftImage;
    const replySnapshot = publicReplyingTo;

    const optimisticMessage: ChatMessage = {
      id: messageId,
      userId: user.uid,
      userName: user.displayName || 'Scholar',
      userUsername: user.username || 'scholar',
      userPhoto: user.photoURL || undefined,
      message: text || (image ? `📷 [Image: ${image.name}]` : ''),
      timestamp: Date.now(),
      createdAt: getISTTimeString(),
      subjectTag: DEFAULT_PUBLIC_TAG,
      imageUrl: image ? image.dataUrl : undefined,
      imageName: image ? image.name : undefined,
      isPending: true,
      replyTo: replySnapshot || undefined,
    };

    setPendingMessages(prev => [...prev, optimisticMessage]);
    setDraftImage(null);
    setPublicReplyingTo(null);
    setPublicError(null);
    setIsSendingPublic(true);

    try {
      await sendPublicChatMessage(
        user,
        text,
        DEFAULT_PUBLIC_TAG,
        image ? image.dataUrl : undefined,
        image ? image.name : undefined,
        messageId,
        replySnapshot || undefined
      );
      return true;
    } catch (err: any) {
      console.error('Public chat send error:', err);
      setPendingMessages(prev =>
        prev.map(m => (m.id === messageId ? { ...m, isPending: false, sendFailed: true } : m))
      );
      setPublicError(err.message || 'Failed to deliver message. Tap retry.');
      return true;
    } finally {
      setIsSendingPublic(false);
    }
  }, [user, draftImage, publicReplyingTo, onSignIn]);

  const handlePublicReaction = useCallback(async (messageId: string, emoji: string) => {
    if (!user) {
      onSignIn();
      return;
    }
    setActiveReactionPickerId(null);
    try {
      await togglePublicChatReaction(messageId, emoji, user.uid);
    } catch (err) {
      console.error('Reaction error:', err);
    }
  }, [user, onSignIn]);

  const handleDeletePublicMessage = useCallback(async (msgId: string) => {
    setConfirmDeletePublicMsgId(null);
    try {
      setPublicMessages(prev => prev.filter(m => m.id !== msgId));
      await deletePublicChatMessage(msgId);
    } catch (err: any) {
      console.error('Delete message error:', err);
      setPublicError('Failed to delete message.');
    }
  }, []);

  const handleStartPublicReply = useCallback((msg: ChatMessage) => {
    setPublicReplyingTo({
      id: msg.id,
      senderName: msg.userName,
      message: msg.message || (msg.imageUrl ? '📷 [Image attachment]' : 'Message'),
    });
  }, []);

  const handleCopyPublicMessage = useCallback(async (id: string, text: string) => {
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedPublicMsgId(id);
      setTimeout(() => setCopiedPublicMsgId(null), 2000);
    }
  }, []);

  const handleDeleteConversation = useCallback(async (convoId: string) => {
    setConfirmDeleteConvoId(null);
    try {
      setP2PConversations(prev => prev.filter(c => c.id !== convoId));
      await deleteP2PConversation(convoId);
    } catch (err: any) {
      console.error('Failed to delete conversation:', err);
    }
  }, []);

  const handleCopyText = useCallback(async (id: string, text: string) => {
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId(null), 2000);
    }
  }, []);

  const confirmResetAiChat = useCallback(() => {
    triggerHaptic('selection');
    aiRequestAbortRef.current?.abort();
    aiRequestAbortRef.current = null;
    inFlightFollowUpKeyRef.current = null;
    setIsLoadingFollowUps(false);
    setIsGeneratingAi(false);
    setIsConfirmingAiReset(false);

    if (discussionThreadKey && questionDiscussion) {
      autoExplainedKeysRef.current.delete(discussionThreadKey);
      setFollowUpsByThread((prev) => {
        const next = { ...prev };
        delete next[discussionThreadKey];
        return next;
      });
      triggerQuestionDiscussion(questionDiscussion, discussionThreadKey);
      return;
    }

    const resetMsg: GeminiChatMessage = {
      id: `welcome_ai_msg_${Date.now()}`,
      role: 'model',
      content: `**New session started!** Ask me any NCERT concept, numerical problem, or board exam question across Classes 1–12.`,
      timestamp: Date.now(),
      subjectContext: DEFAULT_SUBJECT_CONTEXT,
      classContext: DEFAULT_CLASS_CONTEXT,
      reactions: { '💡': 1 },
      isTestable: false,
    };
    setGeminiMessages([resetMsg]);
    setFollowUpsByThread((prev) => {
      const next = { ...prev };
      delete next.general_ai_chat;
      return next;
    });
  }, [discussionThreadKey, questionDiscussion, triggerQuestionDiscussion]);

  const handleResetAiChat = useCallback(() => {
    triggerHaptic('selection');
    setIsConfirmingAiReset((prev) => !prev);
  }, []);

  const filteredPublicMessages = useMemo(() => {
    const confirmedIds = new Set(publicMessages.map(m => m.id));
    const unconfirmedPending = pendingMessages.filter(p => !confirmedIds.has(p.id));
    return [...publicMessages, ...unconfirmedPending];
  }, [publicMessages, pendingMessages]);

  const lastPublicMsg = publicMessages[publicMessages.length - 1];
  const lastAiMsg = geminiMessages[geminiMessages.length - 1];

  const handleOpenStudyMentor = () => {
    if (!isAdminUnlocked && maintenanceConfig?.features?.ai_chat?.isUnderMaintenance) {
      onFeatureBlocked?.('ai_chat');
      return;
    }
    setActiveTab('quiz_ai');
  };

  const totalUnread = useMemo(
    () =>
      user
        ? p2pConversations.reduce((acc, c) => acc + ((c.unreadCounts && c.unreadCounts[user.uid]) || 0), 0)
        : 0,
    [user, p2pConversations]
  );

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-[#07090E] text-slate-900 dark:text-[#e9edef] select-text relative overflow-hidden font-sans transition-colors duration-200">

      {/* ===================== 1. CHAT WORKSPACE DIRECTORY ===================== */}
      {activeTab === 'directory' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white dark:bg-[#07090E]">
          {/* Clean Minimalist Header */}
          <div className="px-4 sm:px-6 pt-5 pb-2 shrink-0 z-30">
            <header className="max-w-2xl mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {onBackHome && (
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#14181F] hover:bg-slate-200 dark:hover:bg-[#1E232D] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                    title={backLabel || 'Back'}
                    aria-label={backLabel || 'Back'}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h1 className="font-extrabold font-display text-3xl sm:text-[32px] tracking-tight text-slate-900 dark:text-white leading-none">
                  Chats
                </h1>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setAdminAllP2PMode(!adminAllP2PMode)}
                    className={`min-h-[36px] px-2.5 rounded-full text-[11px] font-mono font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
                      adminAllP2PMode
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-100 dark:bg-[#14181F] text-amber-600 dark:text-amber-300 border-slate-200 dark:border-slate-800'
                    }`}
                    title="Switch between your chats and all user chats"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{adminAllP2PMode ? 'All' : 'Mine'}</span>
                  </button>
                )}

                {user ? (
                  <button
                    type="button"
                    onClick={() => onOpenEditUsername?.()}
                    className="min-h-[36px] flex items-center gap-1.5 bg-slate-100 dark:bg-[#14181F] hover:bg-slate-200 dark:hover:bg-[#1E232D] px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
                    title="Manage @username"
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Scholar'}
                        className="w-5 h-5 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-[10px]">
                        {user.displayName ? user.displayName[0].toUpperCase() : 'S'}
                      </div>
                    )}
                    <span className="text-[11px] font-mono text-slate-700 dark:text-slate-200 font-semibold hidden xs:inline max-w-[90px] truncate">
                      @{user.username || 'scholar'}
                    </span>
                    {onOpenEditUsername && (
                      <Edit3 className="w-3 h-3 text-slate-400" />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="min-h-[36px] px-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>
                )}

                <ThemeSwitch compact />

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    if (isSearchOpen) {
                      setIsSearchOpen(false);
                      setScholarSearchQuery('');
                    } else {
                      setIsSearchOpen(true);
                      setTimeout(() => searchInputRef.current?.focus(), 50);
                    }
                  }}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    isSearchOpen || scholarSearchQuery
                      ? 'bg-emerald-500 text-slate-950'
                      : 'hover:bg-slate-100 dark:hover:bg-[#14181F] text-slate-800 dark:text-slate-200'
                  }`}
                  title="Search people by @username"
                  aria-label="Search chats and people"
                >
                  {isSearchOpen && !scholarSearchQuery ? (
                    <X className="w-5 h-5" />
                  ) : (
                    <Search className="w-5 h-5 stroke-[2.1]" />
                  )}
                </button>
              </div>
            </header>
          </div>

          {/* Expandable Search Input */}
          {(isSearchOpen || scholarSearchQuery) && (
            <div className="px-4 sm:px-6 pb-2 shrink-0 anim-slide-down z-30">
              <div className="max-w-2xl mx-auto relative">
                <div className="px-4 py-2.5 bg-[#F2F3F5] dark:bg-[#14181F] border border-slate-200 dark:border-slate-800 rounded-full flex items-center gap-2.5 focus-within:border-emerald-500/70 transition-colors">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={scholarSearchQuery}
                    onChange={(e) => setScholarSearchQuery(e.target.value)}
                    placeholder={
                      user
                        ? 'Search people by @username or start a new chat...'
                        : 'Sign in to find people by @username...'
                    }
                    className="bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none flex-1 min-h-[24px]"
                  />
                  {scholarSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setScholarSearchQuery('')}
                      className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {scholarSearchQuery && (
                  <div className="absolute top-full left-0 right-0 mt-2 z-40 bg-white dark:bg-[#14181F] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-2 space-y-1">
                    {!user ? (
                      <div className="p-4 text-center space-y-2">
                        <p className="text-xs text-slate-600 dark:text-slate-300">Sign in to message other students directly.</p>
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Sign In
                        </button>
                      </div>
                    ) : isSearchingScholars ? (
                      <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-500 dark:text-emerald-400" />
                        <span>Searching people...</span>
                      </div>
                    ) : searchedScholars.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                        No users found matching &ldquo;{scholarSearchQuery}&rdquo;.
                      </div>
                    ) : (
                      searchedScholars.map((scholar) => (
                        <button
                          key={scholar.uid}
                          type="button"
                          onClick={() => {
                            handleStartP2PWithPeer(scholar);
                            setScholarSearchQuery('');
                            setIsSearchOpen(false);
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#1E232D] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {scholar.photoURL ? (
                              <img
                                src={scholar.photoURL}
                                alt=""
                                className="w-10 h-10 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xs shrink-0">
                                {scholar.displayName ? scholar.displayName[0].toUpperCase() : 'S'}
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                                {scholar.displayName}
                              </span>
                              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">
                                @{scholar.username || 'scholar'}
                              </span>
                            </div>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-emerald-500 text-slate-950 font-bold text-[11px] shrink-0">
                            Message
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pill-Track Segmented Filter Tabs */}
          <div className="px-4 sm:px-6 pt-1 pb-3 shrink-0">
            <div className="max-w-2xl mx-auto">
              <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#F2F3F5] dark:bg-[#14181F]">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'direct', label: `Direct${p2pConversations.length > 0 ? ` (${p2pConversations.length})` : ''}` },
                  { id: 'unread', label: `Unread${totalUnread > 0 ? ` (${totalUnread})` : ''}` },
                  { id: 'ai', label: 'AI Tutor' },
                ].map((tab) => {
                  const isSelected = directoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setDirectoryFilter(tab.id as 'all' | 'direct' | 'unread' | 'ai');
                      }}
                      className={`py-2 px-2.5 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap truncate ${
                        isSelected
                          ? 'bg-white dark:bg-[#232730] text-slate-900 dark:text-white font-bold shadow-sm'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Minimalist Open Chat List Feed */}
          <div className="flex-1 min-h-0 overflow-y-auto px-2 sm:px-4 pb-28 custom-scrollbar">
            <div className="max-w-2xl w-full mx-auto space-y-0.5">
              {(() => {
                const filteredDirectChats =
                  directoryFilter === 'unread'
                    ? p2pConversations.filter((c) => user && ((c.unreadCounts && c.unreadCounts[user.uid]) || 0) > 0)
                    : p2pConversations;

                return (
                  <>
                    {/* 1. NCERT Study Mentor Row */}
                    {(directoryFilter === 'all' || directoryFilter === 'ai') && (
                      <div className="group flex items-center justify-between gap-2 px-3 py-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-[#11151D] transition-colors">
                        <button
                          type="button"
                          onClick={handleOpenStudyMentor}
                          className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            <img
                              src="/chatbot-icon.jpg"
                              alt="NCERT Study Mentor"
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-800"
                            />
                            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#07090E]" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[15px] font-bold text-slate-900 dark:text-white truncate font-display">
                                NCERT Study Mentor
                              </span>
                              <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                                {lastAiMsg?.timestamp ? formatRelativeChatTime(lastAiMsg.timestamp) : 'Now'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                                {lastAiMsg && lastAiMsg.id !== 'welcome_ai_msg'
                                  ? getPlainPreview(lastAiMsg.content)
                                  : 'Ask step-by-step NCERT doubts, numericals, or board exam solutions.'}
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                                AI
                              </span>
                            </div>
                          </div>
                        </button>
                      </div>
                    )}

                    {/* Extra Quick Action when AI Tutor filter is active */}
                    {directoryFilter === 'ai' && (
                      <div className="px-3 pt-2">
                        <button
                          type="button"
                          onClick={handleOpenStudyMentor}
                          className="w-full py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>Open NCERT Study Mentor Conversation</span>
                        </button>
                      </div>
                    )}

                    {/* 2. Public Study Room Row with dedicated room icon */}
                    {directoryFilter === 'all' && (
                      <div className="group flex items-center justify-between gap-2 px-3 py-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-[#11151D] transition-colors">
                        <button
                          type="button"
                          onClick={() => setActiveTab('public')}
                          className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            <img
                              src="/public-chat-icon.jpg"
                              alt="Public Study Room"
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-800"
                            />
                            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#07090E]" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[15px] font-bold text-slate-900 dark:text-white truncate font-display">
                                Public Study Room
                              </span>
                              <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                                {lastPublicMsg
                                  ? formatRelativeChatTime(lastPublicMsg.timestamp, lastPublicMsg.createdAt)
                                  : 'Live'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                                {lastPublicMsg
                                  ? `${lastPublicMsg.userName}: ${lastPublicMsg.message || (lastPublicMsg.imageUrl ? 'Shared an image' : 'Community discussion')}`
                                  : 'Ask academic questions & share notes with classmates'}
                              </p>
                            </div>
                          </div>
                        </button>
                      </div>
                    )}

                    {/* 3. Direct Chat Rows */}
                    {(directoryFilter === 'all' || directoryFilter === 'direct' || directoryFilter === 'unread') && (
                      <>
                        {filteredDirectChats.length === 0 ? (
                          directoryFilter !== 'all' && (
                            <div className="py-14 px-6 text-center space-y-2.5">
                              <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[#14181F] flex items-center justify-center mx-auto text-slate-400">
                                <MessageSquare className="w-5 h-5" />
                              </div>
                              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                {directoryFilter === 'unread' ? 'All Caught Up' : 'No Direct Chats Yet'}
                              </h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                                {directoryFilter === 'unread'
                                  ? 'You have no unread messages right now.'
                                  : 'Tap the search icon above or + below to message a friend by @username.'}
                              </p>
                            </div>
                          )
                        ) : (
                          filteredDirectChats.map((conv) => {
                            const participantList = Object.values(conv.participants || {});
                            const peer = user
                              ? (participantList.find(p => p.uid !== user.uid) || participantList[0])
                              : participantList[0];
                            const p1 = participantList[0];
                            const p2 = participantList[1];
                            const unread = user && conv.unreadCounts ? conv.unreadCounts[user.uid] || 0 : 0;

                            return (
                              <div
                                key={conv.id}
                                className="group flex items-center justify-between gap-2 px-3 py-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-[#11151D] transition-colors"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (peer) {
                                      handleStartP2PWithPeer(peer, conv.id);
                                    } else {
                                      setSelectedConversationIdForP2P(conv.id);
                                      setActiveTab('p2p');
                                    }
                                  }}
                                  className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer"
                                >
                                  <div className="relative shrink-0">
                                    {adminAllP2PMode && p1 && p2 ? (
                                      <div className="flex -space-x-2">
                                        <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs border-2 border-white dark:border-[#07090E]">
                                          {p1.displayName?.charAt(0) || '1'}
                                        </div>
                                        <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center text-xs border-2 border-white dark:border-[#07090E]">
                                          {p2.displayName?.charAt(0) || '2'}
                                        </div>
                                      </div>
                                    ) : peer?.photoURL ? (
                                      <img
                                        src={peer.photoURL}
                                        alt={peer.displayName || 'User'}
                                        referrerPolicy="no-referrer"
                                        className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-800"
                                      />
                                    ) : (
                                      <div className="w-12 h-12 rounded-full bg-[#F2F3F5] dark:bg-[#1A2029] text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center text-sm border border-slate-200 dark:border-slate-800">
                                        {peer?.displayName ? peer.displayName[0].toUpperCase() : 'U'}
                                      </div>
                                    )}
                                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#07090E]" />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        {adminAllP2PMode && p1 && p2 ? (
                                          <span className="text-[15px] font-bold text-slate-900 dark:text-white truncate font-display">
                                            {p1.displayName} &harr; {p2.displayName}
                                          </span>
                                        ) : (
                                          <>
                                            <span className="text-[15px] font-bold text-slate-900 dark:text-white truncate font-display">
                                              {peer?.displayName || 'Friend'}
                                            </span>
                                            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono truncate hidden sm:inline">
                                              @{peer?.username || 'user'}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                      <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                                        {formatRelativeChatTime(conv.lastMessageTimestamp, conv.updatedAt)}
                                      </span>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 mt-0.5">
                                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                                        {conv.lastMessage || 'Start a direct study conversation'}
                                      </p>
                                      {unread > 0 && (
                                        <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                                          {unread}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </button>

                                <div className="flex items-center shrink-0">
                                  {confirmDeleteConvoId === conv.id ? (
                                    <div className="flex items-center gap-1 bg-rose-500/15 border border-rose-500/40 rounded-lg px-2 py-1 text-[11px]">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteConversation(conv.id)}
                                        className="text-rose-600 dark:text-rose-300 font-bold cursor-pointer"
                                      >
                                        Delete
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteConvoId(null)}
                                        className="text-slate-500 dark:text-slate-400 ml-1 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteConvoId(conv.id)}
                                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 transition-all cursor-pointer"
                                      title="Delete conversation"
                                      aria-label="Delete conversation"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}

                        {directoryFilter === 'direct' && (
                          <div className="pt-3 px-3 flex justify-center">
                            <button
                              type="button"
                              onClick={() => {
                                if (!user) {
                                  onSignIn();
                                  return;
                                }
                                setSelectedPeerForP2P(null);
                                setSelectedConversationIdForP2P(null);
                                setActiveTab('p2p');
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 dark:bg-[#14181F] hover:bg-slate-200 dark:hover:bg-[#1E232D] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Open Split Inbox View</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          {/* Floating Curved Notched Bottom Dock */}
          <NotchedFloatingDock
            currentView={AppState.CHAT}
            onNavigate={(target) => {
              if (target === AppState.CHAT) {
                setActiveTab('directory');
              } else {
                onNavigateView?.(target);
              }
            }}
            unreadChatCount={totalUnread}
            plusMenuActions={[
              {
                label: 'Ask Study Mentor',
                icon: 'mentor',
                onClick: handleOpenStudyMentor,
              },
              {
                label: 'Find Person / Direct Chat',
                icon: 'direct',
                onClick: () => {
                  if (!user) {
                    onSignIn();
                    return;
                  }
                  setIsSearchOpen(true);
                  setTimeout(() => searchInputRef.current?.focus(), 60);
                },
              },
              {
                label: 'Create New Quiz',
                icon: 'quiz',
                onClick: () => onNavigateView?.(AppState.SETUP),
              },
            ]}
          />
        </div>
      )}

      {/* ===================== 2. PUBLIC STUDY ROOM ===================== */}
      {activeTab === 'public' && (
        <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-[#0b141a]">
          {/* Floating Compact Header */}
          <div className="px-3 sm:px-6 pt-3 shrink-0 z-20">
            <header className="max-w-4xl mx-auto h-14 px-3 sm:px-4 rounded-2xl bg-[#F8F9FA] dark:bg-[#182229]/95 backdrop-blur-xl border border-slate-200 dark:border-[#2a3942] shadow-sm dark:shadow-lg flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('directory')}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#1e2a32] text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold border border-slate-200 dark:border-[#2a3942] shrink-0"
                  title="Back to Chats"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Chats</span>
                </button>

                <img
                  src="/public-chat-icon.jpg"
                  alt="Public Study Room"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-[#2a3942] shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="font-bold font-display text-sm sm:text-base text-slate-900 dark:text-white truncate leading-tight">
                    Public Study Room
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-[#8696a0] truncate">
                    Real-time peer discussion
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ThemeSwitch compact />
                {!user ? (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="min-h-[38px] px-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors cursor-pointer shrink-0"
                  >
                    Sign In
                  </button>
                ) : (
                  <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 hidden sm:inline shrink-0">
                    @{user.username || 'scholar'}
                  </span>
                )}
              </div>
            </header>
          </div>

          {/* Messages Stream */}
          <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 custom-scrollbar">
            <div className="max-w-4xl w-full mx-auto space-y-3">
              {isLoadingPublicChat ? (
                <div className="flex flex-col items-center justify-center py-16 space-y-3">
                  <Loader2 className="w-6 h-6 text-emerald-500 dark:text-emerald-400 animate-spin" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Loading messages...</p>
                </div>
              ) : filteredPublicMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500 dark:text-slate-400 space-y-3">
                  <img
                    src="/public-chat-icon.jpg"
                    alt="Public Study Room"
                    className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-[#2a3942] mx-auto"
                  />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">No Messages Yet</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    Ask an NCERT question, share a solution photo, or start a discussion below.
                  </p>
                </div>
              ) : (
                filteredPublicMessages.map((msg) => (
                  <PublicChatMessageItem
                    key={msg.id}
                    msg={msg}
                    isMine={Boolean(user && msg.userId === user.uid)}
                    currentUserId={user?.uid}
                    isAdmin={isAdmin}
                    isCopied={copiedPublicMsgId === msg.id}
                    isReactionOpen={activeReactionPickerId === msg.id}
                    isConfirmingDelete={confirmDeletePublicMsgId === msg.id}
                    onStartP2P={(m) =>
                      handleStartP2PWithPeer({
                        uid: m.userId,
                        displayName: m.userName,
                        username: m.userUsername || 'scholar',
                        photoURL: m.userPhoto || null,
                        email: null,
                      })
                    }
                    onLightbox={setLightboxImage}
                    onReaction={handlePublicReaction}
                    onStartReply={handleStartPublicReply}
                    onCopy={handleCopyPublicMessage}
                    onToggleReactionPicker={(id) =>
                      setActiveReactionPickerId(activeReactionPickerId === id ? null : id)
                    }
                    onRequestDelete={setConfirmDeletePublicMsgId}
                    onConfirmDelete={handleDeletePublicMessage}
                  />
                ))
              )}
              <div ref={publicMessagesEndRef} />
            </div>
          </main>

          {/* Floating Bottom Composer */}
          <footer className="px-3 sm:px-6 pb-3 pt-1.5 shrink-0">
            <div className="max-w-4xl mx-auto rounded-2xl bg-[#F8F9FA] dark:bg-[#182229]/95 backdrop-blur-xl border border-slate-200 dark:border-[#2a3942] shadow-sm dark:shadow-xl p-2.5 space-y-2">
              {publicReplyingTo && (
                <div className="p-2 bg-white dark:bg-[#0D1117] rounded-xl border border-emerald-500/30 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Reply className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                        Replying to {publicReplyingTo.senderName}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate block">
                        {publicReplyingTo.message}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPublicReplyingTo(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#182229] cursor-pointer"
                    title="Cancel reply"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {draftImage && (
                <div className="p-2 bg-white dark:bg-[#0D1117] rounded-xl border border-emerald-500/30 flex items-center justify-between gap-2 max-w-sm">
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 truncate">
                    {draftImage.name} ({formatFileSize(draftImage.sizeKb)})
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftImage(null)}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {publicError && (
                <div className="text-xs text-rose-600 dark:text-rose-300 font-mono flex items-center justify-between gap-2 p-2 rounded-xl bg-rose-500/10 border border-rose-500/30">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                    <span className="break-words">{publicError}</span>
                  </div>
                  <CopyErrorButton compact errorText={publicError} />
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleSelectImage}
                className="hidden"
              />
              <PublicChatInputBar
                hasDraftImage={!!draftImage}
                isCompressingImage={isCompressingImage}
                isSendingPublic={isSendingPublic}
                onAttachClick={() => fileInputRef.current?.click()}
                onSend={handleSendPublic}
              />
            </div>
          </footer>
        </div>
      )}

      {/* ===================== 3. 1-ON-1 DIRECT CHAT VIEW ===================== */}
      {activeTab === 'p2p' && (
        <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-[#0b141a]">
          <P2PChatView
            currentUser={user}
            isAdmin={isAdmin}
            onSignIn={onSignIn}
            onOpenEditUsername={onOpenEditUsername}
            initialPeerUser={selectedPeerForP2P}
            initialConversationId={selectedConversationIdForP2P}
            onBackToDirectory={() => {
              setSelectedPeerForP2P(null);
              setSelectedConversationIdForP2P(null);
              setActiveTab('directory');
            }}
          />
        </div>
      )}

      {/* ===================== 4. NCERT STUDY MENTOR (AI CHAT) ===================== */}
      {activeTab === 'quiz_ai' && (
        <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-[#0b141a]">
          {/* Floating Compact Header */}
          <div className="px-3 sm:px-6 pt-3 shrink-0 z-20">
            <header className="max-w-4xl mx-auto h-14 px-3 sm:px-4 rounded-2xl bg-[#F8F9FA] dark:bg-[#182229]/95 backdrop-blur-xl border border-slate-200 dark:border-[#2a3942] shadow-sm dark:shadow-lg flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (questionDiscussion && onBackToResults) {
                      onBackToResults();
                    } else {
                      setActiveTab('directory');
                    }
                  }}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#1e2a32] text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 text-xs font-semibold border border-slate-200 dark:border-[#2a3942]"
                  title={questionDiscussion ? 'Back to Result Screen' : 'Back to Chats'}
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span className={questionDiscussion ? 'whitespace-nowrap' : 'hidden sm:inline'}>
                    {questionDiscussion ? 'Back to Results' : 'Chats'}
                  </span>
                </button>

                <img
                  src="/chatbot-icon.jpg"
                  alt="NCERT Study Mentor"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-emerald-500/40 shrink-0"
                />

                <div className="min-w-0">
                  <h2 className="font-bold font-display text-sm sm:text-base text-slate-900 dark:text-white truncate leading-tight">
                    {questionDiscussion
                      ? `Question ${questionDiscussion.questionIndex + 1} Discussion`
                      : 'NCERT Study Mentor'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-[#8696a0] truncate">
                    {questionDiscussion ? (
                      <>
                        <span>Results Review</span>
                        {(questionDiscussion.className || questionDiscussion.subject) && (
                          <>
                            {' · '}
                            {[questionDiscussion.className, questionDiscussion.subject].filter(Boolean).join(' · ')}
                          </>
                        )}
                      </>
                    ) : (
                      'Step-by-step NCERT Tutor · Classes 1–12'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <ThemeSwitch compact />

                {questionDiscussion && (
                  <button
                    type="button"
                    aria-pressed={isQuestionSatisfied}
                    onClick={() => {
                      triggerHaptic('success');
                      onMarkQuestionSatisfied?.(questionDiscussion.questionIndex);
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      isQuestionSatisfied
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-400'
                        : 'bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                    }`}
                    title={
                      isQuestionSatisfied
                        ? 'Click to unmark satisfied status'
                        : 'Mark this question doubt as resolved'
                    }
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{isQuestionSatisfied ? 'Satisfied ✓' : 'Satisfy'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleResetAiChat}
                  className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    isConfirmingAiReset
                      ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/50'
                      : 'bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#1e2a32] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border-slate-200 dark:border-[#2a3942]'
                  }`}
                  title={questionDiscussion ? 'Restart this question discussion' : 'Restart conversation'}
                  aria-label="Restart conversation"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </header>
          </div>

          {isConfirmingAiReset && (
            <div className="px-3 sm:px-6 pt-2 shrink-0">
              <div className="max-w-4xl mx-auto p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-amber-800 dark:text-amber-200 font-medium">
                  {questionDiscussion
                    ? `Restart discussion for Question ${questionDiscussion.questionIndex + 1}? This generates a fresh explanation.`
                    : 'Restart conversation with Study Mentor? Current messages will be cleared.'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsConfirmingAiReset(false)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#182229] border border-slate-200 dark:border-[#2a3942] text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmResetAiChat}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                  >
                    Restart Chat
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Message Stream */}
          <main
            ref={aiChatScrollContainerRef}
            className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 custom-scrollbar bg-white dark:bg-[#0b141a] w-full"
          >
            <div className="max-w-4xl w-full mx-auto space-y-4">
              {questionDiscussion && (
                <div className="p-4 rounded-2xl bg-[#F8F9FA] dark:bg-[#111b21] border border-slate-200 dark:border-[#2a3942] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      Reviewing Question {questionDiscussion.questionIndex + 1}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        !questionDiscussion.userAnswer
                          ? 'text-slate-500 dark:text-slate-400'
                          : questionDiscussion.userAnswer.trim() === questionDiscussion.correctAnswer.trim()
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {!questionDiscussion.userAnswer
                        ? 'Skipped'
                        : questionDiscussion.userAnswer.trim() === questionDiscussion.correctAnswer.trim()
                        ? 'Answered Correctly'
                        : 'Answered Incorrectly'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                    <MathText content={questionDiscussion.question} />
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-200 dark:border-[#2a3942]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 mr-1">Correct Key:</span>
                      <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                        <MathText content={questionDiscussion.correctAnswer} />
                      </span>
                    </div>
                    {questionDiscussion.userAnswer && (
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 mr-1">Your Choice:</span>
                        <span
                          className={
                            questionDiscussion.userAnswer.trim() === questionDiscussion.correctAnswer.trim()
                              ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                              : 'text-rose-600 dark:text-rose-300 font-semibold'
                          }
                        >
                          <MathText content={questionDiscussion.userAnswer} />
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeAiMessages.map((msg) => (
                <AiChatMessageItem
                  key={msg.id}
                  msg={msg}
                  isQuestionDiscussion={!!questionDiscussion}
                  questionNumber={questionDiscussion ? questionDiscussion.questionIndex + 1 : null}
                  isTestMeDisabled={!!maintenanceConfig?.features?.test_me_practice?.isUnderMaintenance}
                  isCopied={copiedMessageId === msg.id}
                  onTestMe={handleTestMeOnThis}
                  onCopy={handleCopyText}
                />
              ))}

              {/* Context-aware follow-up suggestions strictly for Question Discussion */}
              {questionDiscussion && !isGeneratingAi && (() => {
                const dynamicFollowUps = followUpsByThread[followUpThreadKey]?.items || [];
                const fallbackFollowUps: ChatFollowUpItem[] = [
                  {
                    label: 'Why is this answer right?',
                    prompt: `Explain clearly why "${questionDiscussion.correctAnswer}" is the correct answer for Question ${questionDiscussion.questionIndex + 1}.`,
                  },
                  ...(questionDiscussion.userAnswer &&
                  questionDiscussion.userAnswer.trim() !== questionDiscussion.correctAnswer.trim()
                    ? [
                        {
                          label: 'Why was my choice wrong?',
                          prompt: `I chose "${questionDiscussion.userAnswer}". Explain clearly why this choice is incorrect compared to "${questionDiscussion.correctAnswer}".`,
                        },
                      ]
                    : []),
                  {
                    label: 'Simpler step-by-step',
                    prompt: `Break down the solution in simpler step-by-step points for Question ${questionDiscussion.questionIndex + 1}.`,
                  },
                ];
                const followUpsToShow = dynamicFollowUps.length > 0 ? dynamicFollowUps : fallbackFollowUps;

                return (
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    {isLoadingFollowUps && dynamicFollowUps.length === 0 ? (
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500 dark:text-emerald-400" />
                        <span>Preparing follow-up prompts...</span>
                      </span>
                    ) : (
                      followUpsToShow.map((sug) => (
                        <button
                          key={`${sug.label}-${sug.prompt.slice(0, 20)}`}
                          type="button"
                          onClick={() => handleSendGemini(sug.prompt)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#182229] hover:bg-emerald-500/15 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-medium border border-slate-200 dark:border-[#2a3942] hover:border-emerald-500/40 transition-colors cursor-pointer"
                        >
                          {sug.label}
                        </button>
                      ))
                    )}
                  </div>
                );
              })()}

              {questionDiscussion && isQuestionSatisfied && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      Question {questionDiscussion.questionIndex + 1} marked as satisfied. Click Satisfied again to undo, or return to Results.
                    </span>
                  </div>
                  {onBackToResults && (
                    <button
                      type="button"
                      onClick={onBackToResults}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Back to Results
                    </button>
                  )}
                </div>
              )}

              {isGeneratingAi && (
                <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-[#F2F4F7] dark:bg-[#182229] text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm w-fit border border-slate-200 dark:border-[#2a3942] shadow-sm">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Preparing explanation...</span>
                </div>
              )}
              <div ref={geminiMessagesEndRef} />
            </div>
          </main>

          {/* Floating Bottom Input Bar */}
          <AiChatInputBar
            questionIndex={questionDiscussion ? questionDiscussion.questionIndex : null}
            isQuestionDiscussion={!!questionDiscussion}
            isQuestionSatisfied={isQuestionSatisfied}
            isGeneratingAi={isGeneratingAi}
            onToggleSatisfied={
              questionDiscussion
                ? () => {
                    triggerHaptic('success');
                    onMarkQuestionSatisfied?.(questionDiscussion.questionIndex);
                  }
                : undefined
            }
            onSend={handleSendGemini}
          />
        </div>
      )}

      {/* Lightbox Modal for Full Image View */}
      {lightboxImage && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in"
            onClick={() => setLightboxImage(null)}
          >
            <div className="relative max-w-4xl max-h-[88dvh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <img
                src={lightboxImage.url}
                alt=""
                className="max-w-full max-h-[80dvh] rounded-2xl object-contain shadow-2xl border border-slate-700"
              />
              <div className="mt-3 flex items-center justify-between w-full text-xs text-slate-300 px-2">
                <span>{lightboxImage.author ? `Shared by ${lightboxImage.author}` : ''}</span>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
