import React, { useEffect, useMemo, useState } from 'react';
import { QuestionDiagram } from '../types';
import { buildProxyImageUrl } from '../services/geminiService';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  X,
} from 'lucide-react';
import { ModalPortal } from './ModalPortal';

interface WebImageViewerProps {
  diagram: QuestionDiagram;
  compact?: boolean;
}

export const WebImageViewer: React.FC<WebImageViewerProps> = ({
  diagram,
  compact = false,
}) => {
  const candidateUrls = useMemo(() => {
    const urls: string[] = [];
    const pushUnique = (u?: string | null) => {
      if (u && typeof u === 'string' && !urls.includes(u)) {
        urls.push(u);
      }
    };

    pushUnique(diagram.imageUrl);
    if (diagram.imageUrl && /^https?:\/\//i.test(diagram.imageUrl)) {
      pushUnique(buildProxyImageUrl(diagram.imageUrl));
    }
    pushUnique(diagram.fallbackImageUrl);
    if (diagram.fallbackImageUrl && /^https?:\/\//i.test(diagram.fallbackImageUrl)) {
      pushUnique(buildProxyImageUrl(diagram.fallbackImageUrl));
    }
    return urls;
  }, [diagram.imageUrl, diagram.fallbackImageUrl]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(candidateUrls.length === 0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const identityKey = `${diagram.id || ''}|${diagram.imageUrl || ''}|${diagram.title || ''}`;

  useEffect(() => {
    setActiveIndex(0);
    setIsLoaded(false);
    setHasError(candidateUrls.length === 0);
  }, [identityKey, candidateUrls.length]);

  const activeUrl = candidateUrls[activeIndex] || null;
  const sourceBadgeText =
    diagram.source === 'web_image' ? 'Internet Reference Image' : 'Reference Visual';

  const handleImageError = () => {
    if (activeIndex + 1 < candidateUrls.length) {
      setIsLoaded(false);
      setActiveIndex((prev) => prev + 1);
    } else {
      setIsLoaded(true);
      setHasError(true);
    }
  };

  return (
    <>
      <div
        className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] overflow-hidden shadow-sm dark:shadow-none ${
          compact ? 'my-3' : 'mb-5'
        }`}
      >
        {/* Top Reference Bar */}
        <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#111722] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              {diagram.source === 'web_image' ? (
                <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
              {diagram.title || 'Visual Reference'}
            </span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400 shrink-0">
              {sourceBadgeText}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {diagram.wikipediaPage && /^https?:\/\//i.test(diagram.wikipediaPage) && (
              <a
                href={diagram.wikipediaPage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 text-[11px] font-mono transition-colors"
                title="Open source reference page"
              >
                <span className="hidden sm:inline">Source</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {activeUrl && !hasError && (
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                title="Expand image full screen"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Image Stage */}
        <div
          className={`relative bg-slate-100 dark:bg-[#07090E] flex items-center justify-center p-3 sm:p-4 ${
            compact ? 'min-h-[150px] max-h-[260px]' : 'min-h-[210px] max-h-[340px]'
          }`}
        >
          {activeUrl && !hasError ? (
            <div className="relative flex items-center justify-center w-full h-full">
              {!isLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-100 dark:bg-[#07090E] z-10">
                  <Loader2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 animate-spin" />
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Loading reference image...
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                className="rounded-lg bg-white p-1.5 sm:p-2 border border-slate-200 dark:border-slate-700/60 cursor-zoom-in transition-transform hover:scale-[1.01] max-w-full shadow-sm"
              >
                <img
                  src={activeUrl}
                  alt={diagram.title || 'Question reference image'}
                  onLoad={() => setIsLoaded(true)}
                  onError={handleImageError}
                  className={`block mx-auto object-contain rounded ${
                    compact ? 'max-h-[210px]' : 'max-h-[285px]'
                  } max-w-full`}
                />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-6 px-4 gap-2 max-w-md">
              <AlertCircle className="w-5 h-5 text-amber-500 dark:text-amber-400" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Reference image could not be loaded
              </p>
              <p className="text-[11px] text-slate-500">
                {diagram.caption || diagram.title || 'This visual reference is unavailable offline or has expired.'}
              </p>
              {diagram.wikipediaPage && /^https?:\/\//i.test(diagram.wikipediaPage) && (
                <a
                  href={diagram.wikipediaPage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111722] border border-slate-300 dark:border-slate-700 hover:border-emerald-500/40 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Reference Page
                </a>
              )}
            </div>
          )}
        </div>

        {/* Caption & Source Metadata */}
        {(diagram.caption || diagram.attribution || (diagram.labels && diagram.labels.length > 0)) && (
          <div className="px-3.5 py-2.5 bg-white dark:bg-[#0D1117] border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
            {diagram.caption && (
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{diagram.caption}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {diagram.labels && diagram.labels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {diagram.labels.slice(0, 6).map((lbl, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400"
                    >
                      {lbl}
                    </span>
                  ))}
                </div>
              )}
              {diagram.attribution && (
                <span className="text-[10px] font-mono text-slate-500 ml-auto">
                  {diagram.attribution}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {isLightboxOpen && activeUrl && !hasError && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[9999] bg-black/75 dark:bg-black/85 flex items-center justify-center p-4 sm:p-6"
            onClick={() => setIsLightboxOpen(false)}
          >
            <div
              className="relative max-w-4xl w-full bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 bg-slate-50 dark:bg-[#111722] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {diagram.title || 'Reference Image'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(false)}
                  className="p-1.5 rounded-lg bg-white dark:bg-[#0D1117] border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="Close expanded image"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-6 bg-white flex items-center justify-center max-h-[75vh] overflow-auto">
                <img
                  src={activeUrl}
                  alt={diagram.title || 'Reference image'}
                  className="max-w-full max-h-[68vh] object-contain"
                />
              </div>

              {(diagram.caption || diagram.attribution) && (
                <div className="px-4 py-3 bg-white dark:bg-[#0D1117] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <span>{diagram.caption}</span>
                  {diagram.attribution && (
                    <span className="text-[11px] font-mono text-slate-500">
                      {diagram.attribution}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
};
