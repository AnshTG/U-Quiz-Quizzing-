import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { QuizConfig, Question, UserProfile } from '../types';
import { publishSharedQuiz, computeDeterministicQuizId } from '../services/firebase';
import { copyTextToClipboard } from '../services/clipboard';
import { CopyErrorButton } from './CopyErrorButton';
import { ModalPortal } from './ModalPortal';
import { 
  Share2, 
  Copy, 
  Check, 
  X, 
  Sparkles, 
  ExternalLink, 
  QrCode, 
  Loader2, 
  Globe, 
  Users,
  Download
} from 'lucide-react';

interface ShareQuizModalProps {
  config: QuizConfig;
  questions: Question[];
  user: UserProfile | null;
  existingQuizId?: string;
  onClose: () => void;
}

export const ShareQuizModal: React.FC<ShareQuizModalProps> = ({
  config,
  questions,
  user,
  existingQuizId,
  onClose,
}) => {
  const initialId = existingQuizId || computeDeterministicQuizId(config, questions);
  const [quizId, setQuizId] = useState<string | null>(initialId);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [showQrCode, setShowQrCode] = useState(true);

  const handlePublish = async () => {
    try {
      setIsPublishing(true);
      setError(null);
      const publishedId = await publishSharedQuiz(config, questions, user);
      const targetId = publishedId || initialId;
      setQuizId(targetId);
    } catch (err: any) {
      console.error('Publish error:', err);
      // Ensure quizId is always populated with deterministic ID so fields are never empty!
      setQuizId(initialId);
      setError(err?.message || 'Failed to sync with cloud. The share link below was created deterministically; tap retry to re-sync.');
    } finally {
      setIsPublishing(false);
    }
  };

  // Sync to Firestore on mount to ensure record exists
  useEffect(() => {
    handlePublish();
  }, [config, questions, user]);

  const getBaseUrl = () => {
    return 'https://uquizzes.vercel.app';
  };

  const shareUrl = quizId 
    ? `${getBaseUrl()}?quizId=${quizId}`
    : '';

  // Generate QR code when shareUrl is available
  useEffect(() => {
    if (!shareUrl) return;

    QRCode.toDataURL(shareUrl, {
      width: 280,
      margin: 2,
      color: {
        dark: '#042f2e',
        light: '#ffffff'
      }
    })
      .then((url) => setQrCodeUrl(url))
      .catch((err) => console.error('Failed to generate QR code:', err));
  }, [shareUrl]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    if (await copyTextToClipboard(shareUrl)) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleCopyCode = async () => {
    if (!quizId) return;
    if (await copyTextToClipboard(quizId)) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (!shareUrl || !quizId) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Challenge: ${config.class} ${config.subject} Quiz`,
          text: `Take my custom NCERT quiz on ${config.class} ${config.subject} (${config.quantity} Questions) on U Quiz!`,
          url: shareUrl,
        });
      } else {
        handleCopyLink();
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        handleCopyLink();
      }
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200" onClick={onClose}>
        <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl relative my-auto max-h-[92dvh] overflow-y-auto custom-scrollbar" onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white">Share Quiz Challenge</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">Anyone with this link can play this exact quiz on their device</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Loading state */}
        {isPublishing ? (
          <div className="py-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 animate-spin mx-auto" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Generating secure cloud challenge link...</p>
            <p className="text-xs text-slate-500">Syncing questions with cloud database</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-2xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs space-y-3">
            <div className="flex items-start justify-between gap-2">
              <p className="break-words">{error}</p>
              <CopyErrorButton compact errorText={error} />
            </div>
            <button
              onClick={handlePublish}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors shadow-md"
            >
              Retry Publishing
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            
            {/* Quiz Info Summary Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {config.class} • {config.subject}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {config.quantity} Questions
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-1">
                Topics: {config.topics.join(', ')}
              </p>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5 pt-1">
                <Users className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Created by <strong className="text-slate-900 dark:text-white">{user?.displayName || 'NCERT Scholar'}</strong></span>
              </div>
            </div>

            {/* Direct Share Link Box */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Shareable Challenge URL
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-slate-200 font-mono select-all focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shrink-0 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>
            </div>

            {/* Quick Quiz Code Box */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Quiz Access Code (for direct entry on other devices)
              </label>
              <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl">
                <div>
                  <span className="text-[10px] text-slate-500 font-mono block uppercase">Quiz Code</span>
                  <span className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-400 tracking-wider">
                    {quizId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCode ? 'Code Copied' : 'Copy Code'}</span>
                </button>
              </div>
            </div>

            {/* QR Code Section for Fast Mobile Scanning */}
            {qrCodeUrl && (
              <div className="space-y-2 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Scan QR Code to Join</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQrCode(!showQrCode)}
                    className="text-[11px] text-emerald-700 dark:text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300 font-medium transition-colors cursor-pointer"
                  >
                    {showQrCode ? 'Hide' : 'Show'}
                  </button>
                </div>

                {showQrCode && (
                  <div className="pt-2 flex flex-col sm:flex-row items-center gap-4">
                    <div className="p-2.5 bg-white rounded-2xl shadow-inner shrink-0 border border-slate-200 dark:border-slate-700">
                      <img
                        src={qrCodeUrl}
                        alt="Quiz Challenge QR Code"
                        className="w-36 h-36 object-contain rounded-lg"
                      />
                    </div>
                    <div className="space-y-2 text-center sm:text-left flex-1 min-w-0">
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Point your mobile camera or Google Lens at this QR code to load and attempt this exact challenge immediately without typing links.
                      </p>
                      <a
                        href={qrCodeUrl}
                        download={`uquiz-challenge-${config.class}-${config.subject}.png`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-medium transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Download QR Image</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Native Share CTA */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex-1 py-3 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Challenge with Friends</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="py-3 px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>

          </div>
        )}

      </div>
      </div>
    </ModalPortal>
  );
};
