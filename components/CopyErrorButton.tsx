import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { copyTextToClipboard } from '../services/clipboard';

interface CopyErrorButtonProps {
  errorText: string;
  compact?: boolean;
  className?: string;
}

export const CopyErrorButton: React.FC<CopyErrorButtonProps> = ({
  errorText,
  compact = false,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ok = await copyTextToClipboard(errorText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      type="button"
      data-haptic="custom"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1 rounded-md border transition-colors cursor-pointer shrink-0 font-semibold ${
        compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${
        copied
          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
          : 'bg-white dark:bg-[#0D1117] hover:bg-rose-50 dark:hover:bg-[#111722] border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-200 hover:text-rose-900 dark:hover:text-white'
      } ${className}`}
      title="Copy error message to clipboard"
      aria-label="Copy error message to clipboard"
    >
      {copied ? (
        <>
          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="w-3 h-3 shrink-0" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
};
