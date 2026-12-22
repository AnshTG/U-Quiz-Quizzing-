import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Users,
  Search,
  Send,
  Paperclip,
  X,
  ArrowLeft,
  AtSign,
  Smile,
  Trash2,
  CheckCheck,
  Clock,
  AlertCircle,
  Loader2,
  MessageSquare,
  UserPlus,
  Edit3,
  Copy,
  Check,
  Reply,
  ShieldCheck,
} from 'lucide-react';
import {
  UserProfile,
  P2PConversation,
  P2PMessage,
  P2PParticipant,
  ChatReplyQuote,
} from '../types';
import { CopyErrorButton } from './CopyErrorButton';
import { ModalPortal } from './ModalPortal';
import { ThemeSwitch } from './ThemeSwitch';
import {
  listenToP2PConversations,
  listenToAllP2PConversationsForAdmin,
  listenToP2PMessages,
  ensureP2PConversation,
  sendP2PMessage,
  markP2PConversationAsRead,
  deleteP2PMessage,
  deleteP2PConversation,
  toggleP2PMessageReaction,
  searchScholars,
  sanitizeUsernameCandidate,
} from '../services/firebase';
import {
  compressImageForChat,
  CompressedImageResult,
  formatFileSize,
} from '../services/imageCompression';
import { copyTextToClipboard } from '../services/clipboard';
import { MathText } from './MathText';

interface P2PChatViewProps {
  currentUser: UserProfile | null;
  isAdmin?: boolean;
  onSignIn: () => void;
  onOpenEditUsername?: () => void;
  initialPeerUser?: UserProfile | null;
  initialConversationId?: string | null;
  onBackToDirectory?: () => void;
}

const EMOJI_REACTIONS = ['👍', '❤️', '💡', '🔥', '👏', '🎯'];

interface P2PInputBarProps {
  peerUsername?: string;
  hasDraftImage: boolean;
  isCompressingImage: boolean;
  isSending: boolean;
  onAttachClick: () => void;
  onSend: (text: string) => Promise<boolean> | boolean;
}

const P2PInputBar: React.FC<P2PInputBarProps> = React.memo(({
  peerUsername,
  hasDraftImage,
  isCompressingImage,
  isSending,
  onAttachClick,
  onSend,
}) => {
  const [text, setText] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && !hasDraftImage) || isSending) return;
    setText('');
    const sent = await onSend(trimmed);
    if (!sent) {
      setText(trimmed);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 max-w-4xl mx-auto w-full"
    >
      <button
        type="button"
        onClick={onAttachClick}
        disabled={isCompressingImage}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#1e2a32] text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 border border-slate-200 dark:border-[#2a3942] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
        title="Attach question image"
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
        placeholder={`Message @${peerUsername || 'scholar'}...`}
        className="flex-1 min-h-[44px] px-4 py-2.5 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-[#2a3942] rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-emerald-500/60 transition-colors"
      />

      <button
        type="submit"
        disabled={(!text.trim() && !hasDraftImage) || isSending}
        className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0 flex items-center justify-center"
        title="Send message"
        aria-label="Send message"
      >
        {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
      </button>
    </form>
  );
});

P2PInputBar.displayName = 'P2PInputBar';

interface P2PMessageItemProps {
  msg: P2PMessage;
  isMine: boolean;
  currentUserId: string;
  conversationId: string;
  isAdmin: boolean;
  isCopied: boolean;
  isReactionOpen: boolean;
  isConfirmingDelete: boolean;
  timeLabel: string;
  onLightbox: (url: string) => void;
  onReply: (msg: P2PMessage) => void;
  onCopy: (id: string, text: string) => void;
  onToggleReactionPicker: (id: string) => void;
  onSelectReaction: (msgId: string, emoji: string) => void;
  onRequestDelete: (msgId: string | null) => void;
  onConfirmDelete: (msgId: string) => void;
}

const P2PMessageItem: React.FC<P2PMessageItemProps> = React.memo(({
  msg,
  isMine,
  currentUserId,
  conversationId,
  isAdmin,
  isCopied,
  isReactionOpen,
  isConfirmingDelete,
  timeLabel,
  onLightbox,
  onReply,
  onCopy,
  onToggleReactionPicker,
  onSelectReaction,
  onRequestDelete,
  onConfirmDelete,
}) => {
  const reactions = msg.reactions || {};

  return (
    <div className={`flex flex-col group relative ${isMine ? 'items-end' : 'items-start'} space-y-1`}>
      <div
        className={`max-w-[85%] sm:max-w-[72%] rounded-2xl p-3.5 shadow-sm relative ${
          isMine
            ? 'bg-[#005c4b] text-white rounded-tr-none'
            : 'bg-[#F2F4F7] dark:bg-[#182229] text-slate-900 dark:text-[#e9edef] rounded-tl-none border border-slate-200 dark:border-[#2a3942]'
        }`}
      >
        {msg.replyTo && (
          <div className={`mb-2 p-2 rounded-xl border text-xs space-y-0.5 select-text ${
            isMine
              ? 'bg-black/25 border-emerald-400/35'
              : 'bg-white/80 dark:bg-black/25 border-emerald-500/30'
          }`}>
            <span className={`font-semibold text-[11px] block ${
              isMine ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
            }`}>
              {msg.replyTo.senderName}
            </span>
            <p className={`text-[11px] line-clamp-2 italic ${
              isMine ? 'text-white/80' : 'text-slate-600 dark:text-slate-300'
            }`}>
              {msg.replyTo.message}
            </p>
          </div>
        )}

        {msg.imageUrl && (
          <div className="mb-2 rounded-xl overflow-hidden cursor-pointer border border-black/15 dark:border-black/20">
            <img
              src={msg.imageUrl}
              alt={msg.imageName || 'Attachment'}
              onClick={() => onLightbox(msg.imageUrl!)}
              className="max-h-60 rounded-xl object-contain hover:opacity-95 transition-opacity"
            />
          </div>
        )}

        {msg.message && (
          <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
            <MathText content={msg.message} tone={isMine ? 'on-dark' : 'surface'} />
          </div>
        )}

        <div className={`flex items-center justify-end gap-1.5 mt-1.5 text-[10px] font-mono tabular-nums ${
          isMine ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
        }`}>
          <span>{timeLabel}</span>
          {isMine && (
            <span>
              {msg.isPending ? (
                <Clock className="w-3 h-3 text-white/70" />
              ) : msg.sendFailed ? (
                <AlertCircle className="w-3 h-3 text-rose-300" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5 text-emerald-300" />
              )}
            </span>
          )}
        </div>

        {Object.keys(reactions).length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1.5 pt-1.5 border-t ${
            isMine ? 'border-white/15' : 'border-slate-200 dark:border-black/15'
          }`}>
            {Object.entries(reactions).map(([emoji, userIds]) => (
              <button
                key={emoji}
                type="button"
                onClick={() =>
                  toggleP2PMessageReaction(
                    conversationId,
                    msg.id,
                    emoji,
                    currentUserId
                  )
                }
                className={`px-2 py-0.5 rounded-lg text-[11px] font-mono tabular-nums flex items-center gap-1 cursor-pointer ${
                  userIds.includes(currentUserId)
                    ? isMine
                      ? 'bg-white/20 border border-white/30 text-white'
                      : 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : isMine
                      ? 'bg-black/25 border border-white/5 text-white/85'
                      : 'bg-white dark:bg-black/25 border border-slate-200 dark:border-white/5 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span>{emoji}</span>
                <span>{userIds.length}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center gap-1 px-1">
        <button
          type="button"
          onClick={() => onReply(msg)}
          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-[#182229] cursor-pointer"
          title="Reply"
        >
          <Reply className="w-3.5 h-3.5" />
        </button>

        {msg.message && (
          <button
            type="button"
            onClick={() => onCopy(msg.id, msg.message)}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#182229] cursor-pointer"
            title="Copy text"
          >
            {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleReactionPicker(msg.id)}
          className="reaction-trigger-btn p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#182229] cursor-pointer"
          title="React"
        >
          <Smile className="w-3.5 h-3.5" />
        </button>

        {(isMine || isAdmin) && (
          isConfirmingDelete ? (
            <div className="flex items-center gap-1.5 bg-rose-500/15 border border-rose-500/40 rounded-lg px-2 py-1 text-[11px]">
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
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(msg.id)}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-[#182229] cursor-pointer"
              title="Delete message"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )
        )}
      </div>

      {isReactionOpen && (
        <div className="reaction-picker-box flex items-center gap-1 p-1.5 bg-white dark:bg-[#182229] border border-slate-200 dark:border-[#2a3942] rounded-xl shadow-xl z-20">
          {EMOJI_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSelectReaction(msg.id, emoji)}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-[#2a3942] rounded-lg text-sm cursor-pointer transition-transform hover:scale-110"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

P2PMessageItem.displayName = 'P2PMessageItem';

export const P2PChatView: React.FC<P2PChatViewProps> = ({
  currentUser,
  isAdmin = false,
  onSignIn,
  onOpenEditUsername,
  initialPeerUser,
  initialConversationId,
  onBackToDirectory,
}) => {
  const [conversations, setConversations] = useState<P2PConversation[]>([]);
  const [adminAllMode, setAdminAllMode] = useState<boolean>(false);
  const [activeConversation, setActiveConversation] = useState<P2PConversation | null>(null);
  const [activePeer, setActivePeer] = useState<P2PParticipant | null>(null);
  const [messages, setMessages] = useState<P2PMessage[]>([]);
  const [pendingMessages, setPendingMessages] = useState<P2PMessage[]>([]);

  // Scholar Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Composer attachments & reply state (text isolated in P2PInputBar)
  const [draftImage, setDraftImage] = useState<CompressedImageResult | null>(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatReplyQuote | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  // UI helpers
  const [mobileView, setMobileView] = useState<'list' | 'chat'>(() =>
    initialPeerUser || initialConversationId ? 'chat' : 'list'
  );
  const [enteredDirectly] = useState<boolean>(() =>
    Boolean(initialPeerUser || initialConversationId)
  );
  const [activeReactionPickerId, setActiveReactionPickerId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [isConfirmingDeleteConvo, setIsConfirmingDeleteConvo] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handledInitPeerUidRef = useRef<string | null>(null);
  const handledInitConvoIdRef = useRef<string | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeConversationIdRef.current = activeConversation?.id || null;
  }, [activeConversation?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pendingMessages]);

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.reaction-picker-box') && !target.closest('.reaction-trigger-btn')) {
        setActiveReactionPickerId(null);
      }
    };
    document.addEventListener('click', handleDocClick);
    return () => document.removeEventListener('click', handleDocClick);
  }, []);

  const handleOpenConversation = useCallback(
    (convo: P2PConversation) => {
      if (!currentUser?.uid) return;
      const participantList = Object.values(convo.participants || {});
      const peerId = convo.participantIds.find((id) => id !== currentUser.uid);
      const peerInfo =
        (peerId && convo.participants ? convo.participants[peerId] : null) ||
        participantList.find((p) => p.uid !== currentUser.uid) ||
        participantList[0] ||
        null;
      setActiveConversation(convo);
      setActivePeer(peerInfo);
      setIsConfirmingDeleteConvo(false);
      setMobileView('chat');
    },
    [currentUser?.uid]
  );

  const handleSelectPeer = useCallback(
    async (peer: UserProfile | P2PParticipant) => {
      if (!currentUser) {
        onSignIn();
        return;
      }
      if (peer.uid === currentUser.uid) return;

      try {
        const peerParticipant: P2PParticipant = {
          uid: peer.uid,
          displayName: peer.displayName || 'Scholar',
          username: (peer as any).username || 'scholar',
          photoURL: peer.photoURL || null,
        };

        const convo = await ensureP2PConversation(currentUser, peerParticipant);
        setActiveConversation(convo);
        setActivePeer(peerParticipant);
        setIsConfirmingDeleteConvo(false);
        setMobileView('chat');
        setSearchQuery('');
        setSearchResults([]);
      } catch (err: any) {
        console.error('Failed to open P2P conversation:', err);
        setChatError(err.message || 'Could not open conversation.');
      }
    },
    [currentUser, onSignIn]
  );

  // Open initial conversation ID cleanly when provided
  useEffect(() => {
    if (
      initialConversationId &&
      conversations.length > 0 &&
      handledInitConvoIdRef.current !== initialConversationId
    ) {
      const target = conversations.find((c) => c.id === initialConversationId);
      if (target) {
        handledInitConvoIdRef.current = initialConversationId;
        handleOpenConversation(target);
      }
    }
  }, [initialConversationId, conversations, handleOpenConversation]);

  // Open initial peer cleanly once per peer UID
  useEffect(() => {
    if (
      !initialConversationId &&
      initialPeerUser &&
      currentUser &&
      initialPeerUser.uid !== currentUser.uid &&
      handledInitPeerUidRef.current !== initialPeerUser.uid
    ) {
      handledInitPeerUidRef.current = initialPeerUser.uid;
      handleSelectPeer(initialPeerUser);
    }
  }, [initialConversationId, initialPeerUser, currentUser, handleSelectPeer]);

  // Subscribe to conversations list (stable across chat switches)
  useEffect(() => {
    if (!currentUser?.uid) return;
    const handleList = (list: P2PConversation[]) => {
      setConversations(list);
      const currentId = activeConversationIdRef.current;
      if (currentId) {
        const found = list.find((c) => c.id === currentId);
        if (found) setActiveConversation(found);
      }
    };
    const unsub =
      isAdmin && adminAllMode
        ? listenToAllP2PConversationsForAdmin(handleList)
        : listenToP2PConversations(currentUser.uid, handleList);
    return () => unsub();
  }, [currentUser?.uid, isAdmin, adminAllMode]);

  // Subscribe to messages in active conversation
  useEffect(() => {
    if (!activeConversation || !currentUser?.uid) {
      setMessages([]);
      return;
    }

    if (activeConversation.participantIds.includes(currentUser.uid)) {
      markP2PConversationAsRead(activeConversation.id, currentUser.uid).catch(console.warn);
    }

    const unsub = listenToP2PMessages(
      activeConversation.id,
      (msgs) => {
        setMessages(msgs);
        const deliveredIds = new Set(msgs.map((m) => m.id));
        setPendingMessages((prev) => prev.filter((p) => !deliveredIds.has(p.id)));
      },
      100
    );

    return () => unsub();
  }, [activeConversation?.id, currentUser?.uid]);

  // Debounced search for scholars
  useEffect(() => {
    if (!searchQuery.trim() || !currentUser?.uid) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchScholars(searchQuery, currentUser.uid);
        setSearchResults(res);
      } catch (err) {
        console.warn('Search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, currentUser?.uid]);

  const processImage = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setChatError('Please select a valid image (PNG, JPG, WEBP).');
      return;
    }
    try {
      setIsCompressingImage(true);
      setChatError(null);
      const res = await compressImageForChat(file);
      setDraftImage(res);
    } catch (err: any) {
      setChatError(err.message || 'Failed to compress image.');
    } finally {
      setIsCompressingImage(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processImage(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSendMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      if (!currentUser) {
        onSignIn();
        return false;
      }
      if (!activeConversation || !activePeer) return false;

      const text = rawText.trim();
      const image = draftImage;
      if (!text && !image) return false;
      if (isSending) return false;

      const messageId = `p2p_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const replySnapshot = replyingTo;

      const pendingMsg: P2PMessage = {
        id: messageId,
        conversationId: activeConversation.id,
        senderId: currentUser.uid,
        senderName: currentUser.displayName || 'Scholar',
        senderUsername: currentUser.username || undefined,
        senderPhoto: currentUser.photoURL || null,
        recipientId: activePeer.uid,
        message: text,
        imageUrl: image?.dataUrl,
        imageName: image?.name,
        replyTo: replySnapshot || undefined,
        timestamp: Date.now(),
        createdAt: new Date().toISOString(),
        read: false,
        isPending: true,
      };

      setPendingMessages((prev) => [...prev, pendingMsg]);
      setDraftImage(null);
      setReplyingTo(null);
      setChatError(null);

      try {
        setIsSending(true);
        await sendP2PMessage({
          conversationId: activeConversation.id,
          currentUser,
          peerUser: activePeer,
          messageText: text,
          imageUrl: image?.dataUrl,
          imageName: image?.name,
          customMessageId: messageId,
          replyTo: replySnapshot || undefined,
        });
        return true;
      } catch (err: any) {
        console.error('Send error:', err);
        setPendingMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, isPending: false, sendFailed: true } : m))
        );
        setChatError(err.message || 'Failed to deliver message.');
        return true;
      } finally {
        setIsSending(false);
      }
    },
    [currentUser, onSignIn, activeConversation, activePeer, draftImage, isSending, replyingTo]
  );

  const handleCopyMessage = useCallback(async (id: string, text: string) => {
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 2000);
    }
  }, []);

  const handleConfirmDeleteMessage = useCallback(
    async (msgId: string) => {
      if (!activeConversation) return;
      setConfirmDeleteMsgId(null);
      try {
        setMessages((prev) => prev.filter((m) => m.id !== msgId));
        await deleteP2PMessage(activeConversation.id, msgId);
      } catch (err: any) {
        console.error('Delete message failed:', err);
        setChatError(err?.message || 'Failed to delete message.');
      }
    },
    [activeConversation]
  );

  const handleDeleteActiveConversation = async () => {
    if (!activeConversation) return;
    const targetId = activeConversation.id;
    setIsConfirmingDeleteConvo(false);
    try {
      await deleteP2PConversation(targetId);
      setActiveConversation(null);
      setActivePeer(null);
      setConversations((prev) => prev.filter((c) => c.id !== targetId));
      if (enteredDirectly && onBackToDirectory) {
        onBackToDirectory();
      } else {
        setMobileView('list');
      }
    } catch (err: any) {
      setChatError(err?.message || 'Failed to delete conversation.');
    }
  };

  const formatTime = (timestamp: number) => {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (!currentUser) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-[#0b141a]">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#182229] border border-slate-200 dark:border-[#2a3942] flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-4">
          <MessageSquare className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5 font-display">
          Direct Chats
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-5">
          Sign in to connect 1-on-1 with fellow students, share formula notes, and solve doubts together.
        </p>
        <div className="flex items-center gap-3">
          {onBackToDirectory && (
            <button
              type="button"
              onClick={onBackToDirectory}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#182229] hover:bg-slate-200 dark:hover:bg-[#202c33] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-[#2a3942] font-semibold text-sm cursor-pointer"
            >
              Back to Chats
            </button>
          )}
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            Sign In to Chat
          </button>
        </div>
      </div>
    );
  }

  const allVisibleMessages = [...messages, ...pendingMessages];
  const convoParticipants = Object.values(activeConversation?.participants || {});
  const isAdminInspectingExternal =
    isAdmin &&
    adminAllMode &&
    activeConversation &&
    !activeConversation.participantIds.includes(currentUser.uid);

  return (
    <div className="flex-1 flex overflow-hidden bg-white dark:bg-[#0b141a] text-slate-900 dark:text-[#e9edef]">
      {/* LEFT SIDEBAR: CONVERSATIONS & SEARCH */}
      <aside
        className={`w-full md:w-80 lg:w-96 flex flex-col border-r border-slate-200 dark:border-[#2a3942] bg-[#F8F9FA] dark:bg-[#0D1117] shrink-0 ${
          mobileView === 'chat' ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="h-14 px-3 border-b border-slate-200 dark:border-[#2a3942] bg-white/95 dark:bg-[#182229]/90 backdrop-blur-md flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBackToDirectory && (
              <button
                type="button"
                onClick={onBackToDirectory}
                className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#2a3942] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer shrink-0 flex items-center justify-center border border-slate-200 dark:border-[#2a3942]"
                title="Back to All Chats"
                aria-label="Back to All Chats"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold text-slate-900 dark:text-white truncate font-display">
                Direct Chats
              </span>
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 truncate flex items-center gap-0.5">
                <AtSign className="w-2.5 h-2.5 shrink-0" />
                {currentUser.username || 'scholar'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeSwitch compact />
            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminAllMode((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold transition-colors cursor-pointer flex items-center gap-1 border ${
                  adminAllMode
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-100 dark:bg-[#0D1117] text-amber-600 dark:text-amber-300 border-slate-200 dark:border-[#2a3942] hover:bg-slate-200 dark:hover:bg-[#202c33]'
                }`}
                title="Toggle Admin All Chats"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{adminAllMode ? 'All' : 'Mine'}</span>
              </button>
            )}

            {onOpenEditUsername && (
              <button
                type="button"
                onClick={onOpenEditUsername}
                className="min-h-[36px] min-w-[36px] p-2 rounded-xl bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#202c33] border border-slate-200 dark:border-[#2a3942] text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer flex items-center justify-center"
                title="Edit your @handle"
                aria-label="Edit handle"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Search Input */}
        <div className="p-3 border-b border-slate-200 dark:border-[#2a3942]/80">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search @username or name..."
              className="w-full pl-9 pr-8 py-2.5 bg-white dark:bg-[#182229] border border-slate-200 dark:border-[#2a3942] rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-emerald-500/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-slate-400 hover:text-slate-900 dark:hover:text-white p-0.5 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Search Results or Conversation List */}
        {searchQuery ? (
          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2 py-1 block">
              {isSearching ? 'Searching people...' : `${searchResults.length} match(es) found`}
            </span>
            {isSearching ? (
              <div className="flex items-center justify-center py-8 text-slate-500 dark:text-slate-400 gap-2 text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-500 dark:text-emerald-400" />
                <span>Searching...</span>
              </div>
            ) : searchResults.length > 0 ? (
              searchResults.map((scholar) => (
                <button
                  key={scholar.uid}
                  type="button"
                  onClick={() => handleSelectPeer(scholar)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-[#182229] transition-colors text-left cursor-pointer"
                >
                  {scholar.photoURL ? (
                    <img
                      src={scholar.photoURL}
                      alt={scholar.displayName || 'Scholar'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-[#2a3942] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xs border border-emerald-500/30 shrink-0">
                      {scholar.displayName ? scholar.displayName[0].toUpperCase() : 'S'}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                      {scholar.displayName || 'Scholar'}
                    </span>
                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 truncate block">
                      @{scholar.username || sanitizeUsernameCandidate(scholar.displayName || 'scholar')}
                    </span>
                  </div>
                  <UserPlus className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                </button>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No people found matching &ldquo;{searchQuery}&rdquo;.
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70 dark:divide-[#2a3942]/40 custom-scrollbar">
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-slate-500 dark:text-slate-400 space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-[#182229] border border-slate-200 dark:border-[#2a3942] flex items-center justify-center mx-auto text-slate-400">
                  <Users className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">No Direct Messages Yet</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Search by @handle above to message another student.
                </p>
              </div>
            ) : (
              conversations.map((convo) => {
                const participantList = Object.values(convo.participants || {});
                const peerId = convo.participantIds.find((id) => id !== currentUser.uid);
                const peer =
                  (peerId && convo.participants ? convo.participants[peerId] : null) ||
                  participantList[0];
                const isSelected = activeConversation?.id === convo.id;
                const unread = (convo.unreadCounts && convo.unreadCounts[currentUser.uid]) || 0;
                const p1 = participantList[0];
                const p2 = participantList[1];

                return (
                  <button
                    key={convo.id}
                    type="button"
                    onClick={() => handleOpenConversation(convo)}
                    className={`w-full flex items-center gap-3 p-3 transition-colors text-left cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/10 dark:bg-[#1e2a32]'
                        : 'hover:bg-slate-100 dark:hover:bg-[#182229]/70'
                    }`}
                  >
                    <div className="shrink-0">
                      {peer?.photoURL ? (
                        <img
                          src={peer.photoURL}
                          alt={peer.displayName || 'Scholar'}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-[#2a3942]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-sm border border-emerald-500/30">
                          {peer?.displayName ? peer.displayName[0].toUpperCase() : 'S'}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {adminAllMode && p1 && p2 && !convo.participantIds.includes(currentUser.uid)
                            ? `${p1.displayName} ↔ ${p2.displayName}`
                            : peer?.displayName || 'Scholar'}
                        </span>
                        {convo.lastMessageTimestamp && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
                            {formatTime(convo.lastMessageTimestamp)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {convo.lastMessage || 'Direct chat'}
                        </p>
                        {unread > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-[10px] shrink-0 font-mono tabular-nums">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </aside>

      {/* RIGHT PANE: ACTIVE CONVERSATION */}
      <main
        className={`flex-1 flex flex-col bg-white dark:bg-[#0b141a] min-w-0 ${
          mobileView === 'list' ? 'hidden md:flex' : 'flex'
        }`}
      >
        {activeConversation && activePeer ? (
          <>
            {/* Floating-style Chat Header */}
            <div className="px-3 pt-2.5 sm:px-4 sm:pt-3 shrink-0">
              <header className="max-w-4xl mx-auto h-14 px-3 sm:px-4 rounded-2xl bg-[#F8F9FA] dark:bg-[#182229]/95 backdrop-blur-xl border border-slate-200 dark:border-[#2a3942] shadow-sm dark:shadow-lg flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (enteredDirectly && onBackToDirectory && mobileView === 'chat') {
                        onBackToDirectory();
                      } else if (mobileView === 'chat') {
                        setMobileView('list');
                      } else if (onBackToDirectory) {
                        onBackToDirectory();
                      }
                    }}
                    className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#2a3942] border border-slate-200 dark:border-[#2a3942] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer flex items-center justify-center shrink-0"
                    title={enteredDirectly && onBackToDirectory ? 'Back to Chats' : 'Conversation list'}
                    aria-label="Back"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  {activePeer.photoURL ? (
                    <img
                      src={activePeer.photoURL}
                      alt={activePeer.displayName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-[#2a3942] shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-sm border border-emerald-500/30 shrink-0">
                      {activePeer.displayName[0]?.toUpperCase() || 'S'}
                    </div>
                  )}

                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate font-display">
                      {isAdminInspectingExternal && convoParticipants.length >= 2
                        ? `${convoParticipants[0].displayName} ↔ ${convoParticipants[1].displayName}`
                        : activePeer.displayName}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      @{activePeer.username || 'scholar'} &middot; Direct chat
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <ThemeSwitch compact />

                  {mobileView === 'chat' && (
                    <button
                      type="button"
                      onClick={() => setMobileView('list')}
                      className="md:hidden min-h-[36px] min-w-[36px] p-2 rounded-xl bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#2a3942] border border-slate-200 dark:border-[#2a3942] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer flex items-center justify-center"
                      title="Switch Person"
                      aria-label="All Direct Chats"
                    >
                      <Users className="w-4 h-4" />
                    </button>
                  )}

                  {isConfirmingDeleteConvo ? (
                    <div className="flex items-center gap-1.5 bg-rose-500/15 border border-rose-500/40 rounded-xl px-2.5 py-1.5 text-xs">
                      <button
                        type="button"
                        onClick={handleDeleteActiveConversation}
                        className="text-rose-600 dark:text-rose-300 hover:text-rose-800 dark:hover:text-white font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsConfirmingDeleteConvo(false)}
                        className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsConfirmingDeleteConvo(true)}
                      className="min-h-[36px] min-w-[36px] p-2 rounded-xl bg-white dark:bg-[#0D1117] hover:bg-rose-500/15 border border-slate-200 dark:border-[#2a3942] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer flex items-center justify-center"
                      title="Delete conversation"
                      aria-label="Delete conversation"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </header>
            </div>

            {/* Messages Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 custom-scrollbar">
              <div className="max-w-4xl mx-auto space-y-3">
                <div className="text-center py-1">
                  <span className="text-[11px] text-slate-500">
                    Direct study thread between @{currentUser.username || 'you'} &middot; @{activePeer.username}
                  </span>
                </div>

                {allVisibleMessages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-14 text-center text-slate-500 dark:text-slate-400 space-y-2">
                    <MessageSquare className="w-8 h-8 text-emerald-500/70 dark:text-emerald-400/70" />
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Say hello to @{activePeer.username}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                      Share notes, practice doubts, or math equations directly.
                    </p>
                  </div>
                ) : (
                  allVisibleMessages.map((msg) => (
                    <P2PMessageItem
                      key={msg.id}
                      msg={msg}
                      isMine={msg.senderId === currentUser.uid}
                      currentUserId={currentUser.uid}
                      conversationId={activeConversation.id}
                      isAdmin={isAdmin}
                      isCopied={copiedMsgId === msg.id}
                      isReactionOpen={activeReactionPickerId === msg.id}
                      isConfirmingDelete={confirmDeleteMsgId === msg.id}
                      timeLabel={formatTime(msg.timestamp)}
                      onLightbox={(url) => setLightboxImage(url)}
                      onReply={(m) =>
                        setReplyingTo({
                          id: m.id,
                          senderName: m.senderName,
                          message: m.message || (m.imageUrl ? 'Image attachment' : 'Message'),
                        })
                      }
                      onCopy={handleCopyMessage}
                      onToggleReactionPicker={(id) =>
                        setActiveReactionPickerId(activeReactionPickerId === id ? null : id)
                      }
                      onSelectReaction={(msgId, emoji) => {
                        toggleP2PMessageReaction(
                          activeConversation.id,
                          msgId,
                          emoji,
                          currentUser.uid
                        );
                        setActiveReactionPickerId(null);
                      }}
                      onRequestDelete={setConfirmDeleteMsgId}
                      onConfirmDelete={handleConfirmDeleteMessage}
                    />
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Composer Dock */}
            <div className="px-3 pb-3 pt-1.5 sm:px-4 sm:pb-4 bg-white dark:bg-[#0b141a] shrink-0">
              <div className="max-w-4xl mx-auto space-y-2">
                {chatError && (
                  <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 break-words">{chatError}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <CopyErrorButton compact errorText={chatError} />
                      <button
                        type="button"
                        onClick={() => setChatError(null)}
                        className="p-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        aria-label="Dismiss error"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {replyingTo && (
                  <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#182229] border border-emerald-500/30 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Reply className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                          Replying to {replyingTo.senderName}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-300 truncate block">
                          {replyingTo.message}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      aria-label="Cancel reply"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {draftImage && (
                  <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#182229] border border-slate-200 dark:border-[#2a3942] flex items-center gap-3">
                    <img
                      src={draftImage.dataUrl}
                      alt="Draft"
                      className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-[#2a3942]"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                        {draftImage.name}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        Ready &middot; {formatFileSize(draftImage.sizeKb)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDraftImage(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#2a3942] cursor-pointer"
                      aria-label="Remove image"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="p-2 rounded-2xl bg-[#F8F9FA] dark:bg-[#182229]/95 border border-slate-200 dark:border-[#2a3942] shadow-sm dark:shadow-lg">
                  <P2PInputBar
                    peerUsername={activePeer.username}
                    hasDraftImage={!!draftImage}
                    isCompressingImage={isCompressingImage}
                    isSending={isSending}
                    onAttachClick={() => fileInputRef.current?.click()}
                    onSend={handleSendMessage}
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400 space-y-2.5">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[#182229] border border-slate-200 dark:border-[#2a3942] flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <MessageSquare className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">Select a Person to Chat</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              Pick an existing thread or search by @handle to start a direct study conversation.
            </p>
          </div>
        )}
      </main>

      {lightboxImage && (
        <ModalPortal>
          <div
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 cursor-pointer"
          >
            <img
              src={lightboxImage}
              alt="Enlarged"
              className="max-h-[90dvh] max-w-[90vw] object-contain rounded-xl shadow-2xl"
            />
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
