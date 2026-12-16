import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  FileText,
  Upload,
  Globe,
  PenTool,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RefreshCw,
  BookOpen,
  X,
  ScanLine,
  ArrowRight,
  Layers,
  Eye,
  ExternalLink,
  Lock,
  AlignLeft,
  Maximize2
} from 'lucide-react';
import { transcribeNotesImage, fetchWebpageContent } from '../services/geminiService';
import { markdownToStyledHtml } from '../services/webpageHtmlFormatter';
import {
  compressImageFile,
  extractTextFromPdf,
  renderPdfPagesToImages,
  formatBytes,
  MAX_FILE_UPLOAD_BYTES,
  SAFE_PAYLOAD_MAX_BYTES,
  readFileAsBase64,
} from '../services/documentProcessor';
import { FeatureKey, MaintenanceConfig, UserProfile } from '../types';
import { inspectUrlForSecurity } from '../services/securityService';
import { CopyErrorButton } from './CopyErrorButton';
import { ModalPortal } from './ModalPortal';

export interface CustomSourceData {
  sourceType: 'notes' | 'pdf' | 'webpage' | 'text';
  sourceTitle: string;
  sourceContent: string;
  sourceFileBase64?: string;
  sourceMimeType?: string;
  webpageUrl?: string;
  webpageHtml?: string;
  webpageSiteName?: string;
  webpageFetchMethod?: string;
}

interface PdfPagePreviewItem {
  pageNumber: number;
  thumbnailUrl: string;
  wordCount: number;
}

interface PdfMetaSummary {
  fileName: string;
  totalPages: number;
  modeUsed: 'digital' | 'handwritten_ocr';
  scannedRange: string;
}

interface CustomSourceUploaderProps {
  data: CustomSourceData;
  onChange: (data: CustomSourceData) => void;
  maintenanceConfig?: MaintenanceConfig;
  onFeatureBlocked?: (featureKey: FeatureKey) => void;
  isAdminUnlocked?: boolean;
  user?: UserProfile | null;
}

const MAX_PDF_OCR_BATCH_PAGES = 10;

export const CustomSourceUploader: React.FC<CustomSourceUploaderProps> = ({
  data,
  onChange,
  maintenanceConfig,
  onFeatureBlocked,
  isAdminUnlocked = false,
  user,
}) => {
  const [activeTab, setActiveTab] = useState<'notes' | 'pdf' | 'webpage' | 'text'>(data.sourceType || 'notes');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState<{ completed: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [webpageUrl, setWebpageUrl] = useState(data.webpageUrl || '');
  const [webpageViewMode, setWebpageViewMode] = useState<'page' | 'text'>('page');
  const [isWebpageModalOpen, setIsWebpageModalOpen] = useState(false);
  const [scrapeStageIndex, setScrapeStageIndex] = useState(0);
  const [scrapeElapsedSec, setScrapeElapsedSec] = useState(0);
  const [iframeRefreshKey, setIframeRefreshKey] = useState(0);

  const [imagePreview, setImagePreview] = useState<string | null>(data.sourceFileBase64 || null);

  // Handwritten & Scanned PDF state
  const [pdfOcrMode, setPdfOcrMode] = useState<'auto' | 'handwritten'>('auto');
  const [activePdfFile, setActivePdfFile] = useState<File | null>(null);
  const [pdfMeta, setPdfMeta] = useState<PdfMetaSummary | null>(null);
  const [pdfPagePreviews, setPdfPagePreviews] = useState<PdfPagePreviewItem[]>([]);
  const [pdfStartPage, setPdfStartPage] = useState<number>(1);
  const [pdfEndPage, setPdfEndPage] = useState<number>(8);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!(isProcessing && activeTab === 'webpage')) {
      setScrapeStageIndex(0);
      setScrapeElapsedSec(0);
      return;
    }

    const startedAt = Date.now();
    setScrapeStageIndex(0);
    setScrapeElapsedSec(0);

    const intervalId = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      setScrapeElapsedSec(elapsed);
      if (elapsed < 1.1) {
        setScrapeStageIndex(0);
      } else if (elapsed < 2.6) {
        setScrapeStageIndex(1);
      } else if (elapsed < 4.5) {
        setScrapeStageIndex(2);
      } else {
        setScrapeStageIndex(3);
      }
    }, 200);

    return () => window.clearInterval(intervalId);
  }, [isProcessing, activeTab]);

  const handleTabChange = (tab: 'notes' | 'pdf' | 'webpage' | 'text') => {
    setActiveTab(tab);
    setError(null);
    setSuccessMessage(null);
    onChange({
      ...data,
      sourceType: tab,
      webpageUrl: tab === 'webpage' ? (webpageUrl || data.webpageUrl) : data.webpageUrl,
    });
  };

  const handleUrlInputChange = (val: string) => {
    setWebpageUrl(val);
    setError(null);
    onChange({
      ...data,
      webpageUrl: val,
    });
  };

  // Inbuilt PDF Processor supporting both digital PDFs and multi-page handwritten/scanned PDFs
  const processPdfDocument = async (
    file: File,
    options?: {
      forceHandwriting?: boolean;
      startPage?: number;
      endPage?: number;
      targetSourceType?: 'notes' | 'pdf';
    }
  ) => {
    if (file.size > MAX_FILE_UPLOAD_BYTES) {
      setError(`Document file (${formatBytes(file.size)}) exceeds the 20MB maximum limit. Please choose a document under 20MB.`);
      return;
    }

    const targetSourceType = options?.targetSourceType || (activeTab === 'notes' ? 'notes' : 'pdf');
    const forceHandwriting = options?.forceHandwriting ?? (pdfOcrMode === 'handwritten');
    const title = data.sourceTitle || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');

    setError(null);
    setSuccessMessage(null);
    setIsProcessing(true);
    setScanProgress(null);
    setActivePdfFile(file);

    try {
      const isPlainText = file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.md');

      if (isPlainText) {
        setProcessingStatus(`Reading text document (${formatBytes(file.size)})...`);
        const text = await file.text();
        const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
        setPdfMeta(null);
        setPdfPagePreviews([]);
        onChange({
          sourceType: 'pdf',
          sourceTitle: title,
          sourceContent: text,
        });
        setSuccessMessage(`Loaded ${wordCount} words from text document.`);
        return;
      }

      setProcessingStatus(`Inspecting PDF structure (${formatBytes(file.size)})...`);

      // Check selectable text layer unless visual handwriting OCR is explicitly requested
      let pdfInspection = null as Awaited<ReturnType<typeof extractTextFromPdf>> | null;
      if (!forceHandwriting) {
        pdfInspection = await extractTextFromPdf(file);
      }

      const shouldRunVisualHandwritingOcr =
        forceHandwriting || !pdfInspection || pdfInspection.isLikelyHandwrittenOrScanned;

      if (!shouldRunVisualHandwritingOcr && pdfInspection) {
        const rangeEnd = Math.min(pdfInspection.pageCount, 40);
        setPdfStartPage(1);
        setPdfEndPage(Math.min(pdfInspection.pageCount, 8));
        setPdfPagePreviews([]);
        setPdfMeta({
          fileName: file.name,
          totalPages: pdfInspection.pageCount,
          modeUsed: 'digital',
          scannedRange: `1–${rangeEnd}`,
        });

        let attachedBase64: string | undefined = undefined;
        if (file.size <= SAFE_PAYLOAD_MAX_BYTES) {
          attachedBase64 = await readFileAsBase64(file);
        }

        const effectiveContent =
          pdfInspection.text || data.sourceContent || `Study Document: ${file.name} (${formatBytes(file.size)})`;

        onChange({
          sourceType: 'pdf',
          sourceTitle: title,
          sourceContent: effectiveContent,
          sourceFileBase64: attachedBase64,
          sourceMimeType: file.type || 'application/pdf',
        });

        setSuccessMessage(
          `Extracted ${pdfInspection.wordCount} words across ${pdfInspection.pageCount} pages from "${file.name}". If your PDF contains handwritten notes, click "Scan Handwriting" below.`
        );
        return;
      }

      // Visual Handwritten & Diagram OCR Pipeline for scanned / handwritten PDFs
      if (!isAdminUnlocked && maintenanceConfig?.features?.ocr_scan?.isUnderMaintenance) {
        onFeatureBlocked?.('ocr_scan');
        return;
      }

      const requestedStart = Math.max(1, options?.startPage ?? 1);
      const requestedEnd = Math.max(
        requestedStart,
        options?.endPage ?? requestedStart + 7
      );
      const cappedEnd = Math.min(requestedEnd, requestedStart + MAX_PDF_OCR_BATCH_PAGES - 1);

      setProcessingStatus(
        pdfInspection?.isLikelyHandwrittenOrScanned
          ? 'Handwritten / scanned PDF detected. Rendering pages for handwriting OCR...'
          : 'Rendering PDF pages for visual handwriting recognition...'
      );

      const rendered = await renderPdfPagesToImages(file, {
        startPage: requestedStart,
        endPage: cappedEnd,
        maxPages: MAX_PDF_OCR_BATCH_PAGES,
        maxDimension: 1650,
        quality: 0.85,
        onProgress: (completed, total, pageNum) => {
          setScanProgress({ completed, total });
          setProcessingStatus(`Rendering PDF page ${pageNum} (${completed}/${total})...`);
        },
      });

      const pages = rendered.processedPages;
      if (pages.length === 0) {
        throw new Error('Could not render pages from this PDF document.');
      }

      const actualEndPage = pages[pages.length - 1].pageNumber;
      setPdfStartPage(pages[0].pageNumber);
      setPdfEndPage(actualEndPage);

      const transcribedSections: string[] = [];
      const pagePreviewsAccum: PdfPagePreviewItem[] = [];
      let totalWords = 0;

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        setScanProgress({ completed: i, total: pages.length });
        setProcessingStatus(
          `Transcribing handwriting & math formulas — Page ${page.pageNumber} (${i + 1} of ${pages.length})...`
        );

        let pageText = '';

        try {
          const ocrResult = await transcribeNotesImage(page.dataUrl, page.mimeType);
          pageText = (ocrResult.transcribedText || '').trim();
          totalWords += ocrResult.wordCount || 0;
        } catch (pageOcrErr: any) {
          console.warn(`OCR failed on PDF page ${page.pageNumber}:`, pageOcrErr);
          if (page.embeddedText) {
            pageText = page.embeddedText;
            totalWords += page.embeddedText.split(/\s+/).filter(Boolean).length;
          }
        }

        if (!pageText && page.embeddedText) {
          pageText = page.embeddedText;
          totalWords += page.embeddedText.split(/\s+/).filter(Boolean).length;
        }

        if (pageText) {
          transcribedSections.push(`[PAGE ${page.pageNumber}]\n${pageText}`);
        }

        const previewEntry: PdfPagePreviewItem = {
          pageNumber: page.pageNumber,
          thumbnailUrl: page.thumbnailUrl,
          wordCount: pageText ? pageText.split(/\s+/).filter(Boolean).length : 0,
        };
        pagePreviewsAccum.push(previewEntry);
        setPdfPagePreviews([...pagePreviewsAccum]);
        setScanProgress({ completed: i + 1, total: pages.length });
      }

      const combinedTranscript = transcribedSections.join('\n\n').trim();
      if (!combinedTranscript) {
        throw new Error(
          'No handwritten text could be extracted from the selected PDF pages. Try selecting a clearer page range.'
        );
      }

      setPdfMeta({
        fileName: file.name,
        totalPages: rendered.totalPageCount,
        modeUsed: 'handwritten_ocr',
        scannedRange:
          pages[0].pageNumber === actualEndPage
            ? `${actualEndPage}`
            : `${pages[0].pageNumber}–${actualEndPage}`,
      });

      // Omit raw multi-MB PDF binary when OCR text is already extracted (keeps Vercel payload compact)
      onChange({
        sourceType: targetSourceType,
        sourceTitle: title,
        sourceContent: combinedTranscript,
        sourceFileBase64: undefined,
        sourceMimeType: undefined,
      });

      const remainingNote =
        rendered.totalPageCount > actualEndPage
          ? ` (${rendered.totalPageCount} total pages in PDF — adjust page range below to scan more.)`
          : '';
      setSuccessMessage(
        `Scanned pages ${pages[0].pageNumber}–${actualEndPage} of handwritten PDF "${file.name}": transcribed ${totalWords} words.${remainingNote}`
      );
    } catch (err: any) {
      console.error('PDF processing failed:', err);
      setError(err.message || 'Failed to read or scan PDF document.');
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
      setScanProgress(null);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handle upload in Notes & Diagrams tab (accepts both photos AND handwritten PDFs)
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      await processPdfDocument(file, {
        forceHandwriting: true,
        startPage: 1,
        endPage: 8,
        targetSourceType: 'notes',
      });
      return;
    }

    if (!isAdminUnlocked && maintenanceConfig?.features?.ocr_scan?.isUnderMaintenance) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      onFeatureBlocked?.('ocr_scan');
      return;
    }

    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image (PNG, JPG, WEBP) or handwritten notes PDF.');
      return;
    }

    if (file.size > MAX_FILE_UPLOAD_BYTES) {
      setError(`Image file (${formatBytes(file.size)}) exceeds the 20MB maximum limit. Please choose a photo under 20MB.`);
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setPdfMeta(null);
    setPdfPagePreviews([]);
    setActivePdfFile(null);
    setIsProcessing(true);
    setScanProgress(null);
    setProcessingStatus(`Optimizing image resolution (${formatBytes(file.size)})...`);

    try {
      const compressed = await compressImageFile(file);
      setImagePreview(compressed.base64);

      setProcessingStatus('Scanning handwritten text and mathematical formulas...');
      const ocrResult = await transcribeNotesImage(compressed.base64, compressed.mimeType);

      const title = data.sourceTitle || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');

      onChange({
        sourceType: 'notes',
        sourceTitle: title,
        sourceContent: ocrResult.transcribedText,
        sourceFileBase64: compressed.base64,
        sourceMimeType: compressed.mimeType,
      });

      const compressionNote = compressed.isCompressed
        ? ` · ${formatBytes(compressed.originalSize)} → ${formatBytes(compressed.compressedSize)}`
        : '';
      setSuccessMessage(`Transcribed ${ocrResult.wordCount} words with LaTeX formatting preserved${compressionNote}.`);
    } catch (err: any) {
      console.error('Notes transcription failed:', err);
      setError(err.message || 'Could not scan image. You can paste text notes manually below.');
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handle PDF / Document file upload
  const handlePdfFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processPdfDocument(file, {
      forceHandwriting: pdfOcrMode === 'handwritten',
      startPage: 1,
      endPage: 8,
      targetSourceType: 'pdf',
    });
  };

  const handleRescanPdfRange = async () => {
    if (!activePdfFile || isProcessing) return;
    const safeStart = Math.max(1, Math.min(pdfMeta?.totalPages || pdfStartPage, pdfStartPage || 1));
    const maxEnd = safeStart + MAX_PDF_OCR_BATCH_PAGES - 1;
    const safeEnd = Math.max(
      safeStart,
      Math.min(pdfMeta?.totalPages || maxEnd, Math.min(pdfEndPage || safeStart + 7, maxEnd))
    );
    await processPdfDocument(activePdfFile, {
      forceHandwriting: true,
      startPage: safeStart,
      endPage: safeEnd,
      targetSourceType: activeTab === 'notes' ? 'notes' : 'pdf',
    });
  };

  // Handle Webpage URL Fetch
  const handleFetchWebpage = async (overrideUrl?: string) => {
    if (!isAdminUnlocked && maintenanceConfig?.features?.webpage_fetch?.isUnderMaintenance) {
      onFeatureBlocked?.('webpage_fetch');
      return;
    }

    let rawUrl = (typeof overrideUrl === 'string' ? overrideUrl : webpageUrl).trim();
    rawUrl = rawUrl.replace(/^["'<(\[]+|[>"')\]]+$/g, '').trim();

    if (!rawUrl) {
      setError('Please enter a valid webpage or Wikipedia article URL (e.g. https://en.wikipedia.org/wiki/Article).');
      return;
    }

    if (!/^https?:\/\//i.test(rawUrl)) {
      rawUrl = `https://${rawUrl}`;
    }
    setWebpageUrl(rawUrl);

    const securityCheck = inspectUrlForSecurity(rawUrl, user);
    if (!securityCheck.isSafe) {
      setError(securityCheck.reason || 'Restricted or invalid URL address. Please provide a public webpage.');
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setIsProcessing(true);
    setScanProgress(null);
    setIsWebpageModalOpen(false);
    setProcessingStatus('Connecting and loading complete webpage...');

    try {
      const result = await fetchWebpageContent(rawUrl);
      onChange({
        ...data,
        sourceType: 'webpage',
        sourceTitle: result.title || rawUrl,
        sourceContent: result.text,
        webpageUrl: result.url || rawUrl,
        webpageHtml: result.html,
        webpageSiteName: result.siteName,
        webpageFetchMethod: result.fetchMethod,
      });
      setWebpageViewMode('page');
      setIframeRefreshKey((prev) => prev + 1);
      setSuccessMessage(`Loaded complete webpage "${result.title}" (${result.wordCount} words indexed).`);
    } catch (err: any) {
      console.error('Webpage fetch failed:', err);
      setError(err.message || 'Failed to access webpage. Copy and paste the study text directly into the notes field below.');
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
    }
  };

  const handleUrlPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted && (pasted.includes('http') || pasted.includes('wikipedia') || pasted.includes('.org') || pasted.includes('.com') || pasted.includes('.edu'))) {
      const cleanPasted = pasted.trim().replace(/^["'<(\[]+|[>"')\]]+$/g, '').trim();
      setWebpageUrl(cleanPasted);
      onChange({
        ...data,
        webpageUrl: cleanPasted,
      });
      setTimeout(() => {
        handleFetchWebpage(cleanPasted);
      }, 100);
    }
  };

  const handleClearSource = () => {
    setImagePreview(null);
    setWebpageUrl('');
    setWebpageViewMode('page');
    setIsWebpageModalOpen(false);
    setError(null);
    setSuccessMessage(null);
    setActivePdfFile(null);
    setPdfMeta(null);
    setPdfPagePreviews([]);
    setScanProgress(null);
    onChange({
      sourceType: activeTab,
      sourceTitle: '',
      sourceContent: '',
      sourceFileBase64: undefined,
      sourceMimeType: undefined,
      webpageUrl: '',
      webpageHtml: undefined,
      webpageSiteName: undefined,
      webpageFetchMethod: undefined,
    });
  };

  const isOcrUnder = !isAdminUnlocked && !!maintenanceConfig?.features?.ocr_scan?.isUnderMaintenance;
  const isWebUnder = !isAdminUnlocked && !!maintenanceConfig?.features?.webpage_fetch?.isUnderMaintenance;

  const renderedWebpageHtml = useMemo(() => {
    if (data.webpageHtml && data.webpageHtml.trim().length > 0) {
      return data.webpageHtml;
    }
    if (data.sourceType === 'webpage' && data.sourceContent.trim().length > 0) {
      return markdownToStyledHtml(data.sourceContent, {
        title: data.sourceTitle || data.webpageUrl || 'Scraped Webpage',
        url: data.webpageUrl || webpageUrl || '',
        subtitle: data.webpageSiteName,
      });
    }
    return '';
  }, [data.webpageHtml, data.sourceType, data.sourceContent, data.sourceTitle, data.webpageUrl, data.webpageSiteName, webpageUrl]);

  const hasLoadedWebpage =
    activeTab === 'webpage' &&
    !isProcessing &&
    Boolean(data.webpageHtml || (data.sourceType === 'webpage' && data.sourceContent.trim().length > 0));

  const showDefaultTextEditor =
    !(activeTab === 'webpage' && isProcessing) &&
    !(hasLoadedWebpage && webpageViewMode === 'page');

  const scrapeWordCount = useMemo(() => {
    return data.sourceContent.trim()
      ? data.sourceContent.trim().split(/\s+/).filter(Boolean).length
      : 0;
  }, [data.sourceContent]);

  const webpageHostLabel = useMemo(() => {
    const raw = data.webpageSiteName || '';
    if (raw) return raw;
    const candidate = data.webpageUrl || webpageUrl || '';
    try {
      return new URL(candidate).hostname.replace(/^www\./i, '');
    } catch {
      return 'Webpage';
    }
  }, [data.webpageSiteName, data.webpageUrl, webpageUrl]);

  const scrapeStages = [
    'Resolving host',
    'Fetching full DOM',
    'Sanitizing styles & media',
    'Indexing study scope',
  ];
  const scrapePercentMap = [26, 54, 80, 94];

  const renderWebpageVisualLoader = () => {
    const activeUrl = (webpageUrl || data.webpageUrl || '').trim();
    const progressPct = scrapePercentMap[scrapeStageIndex] || 30;

    return (
      <div className="rounded-xl border border-emerald-500/40 bg-slate-50 dark:bg-[#07090E] overflow-hidden">
        {/* Browser Chrome Bar */}
        <div className="px-3.5 py-2.5 bg-slate-100 dark:bg-[#111722] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            </div>
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 min-w-0 flex-1">
              <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-[11px] font-mono text-slate-700 dark:text-slate-300 truncate">
                {activeUrl || 'Loading webpage...'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
              {scrapeElapsedSec.toFixed(1)}s
            </span>
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        {/* Continuous Stage Progress Bar */}
        <div className="w-full h-1 bg-slate-200 dark:bg-[#0D1117]">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* 4 Pipeline Steps */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-3.5 py-3 bg-white dark:bg-[#0D1117] border-b border-slate-200 dark:border-slate-800/80">
          {scrapeStages.map((stageLabel, idx) => {
            const isDone = idx < scrapeStageIndex;
            const isActive = idx === scrapeStageIndex;
            return (
              <div
                key={stageLabel}
                className={`px-2.5 py-1.5 rounded-md border flex items-center gap-2 text-[11px] font-mono transition-colors ${
                  isDone
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : isActive
                    ? 'bg-slate-100 dark:bg-[#111722] border-emerald-500/60 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-[#07090E] border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : isActive ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-700 text-[9px] flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                )}
                <span className="truncate">{stageLabel}</span>
              </div>
            );
          })}
        </div>

        {/* Visual Webpage Blueprint Preview */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-[#07090E] space-y-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="h-2.5 w-28 rounded bg-emerald-500/25" />
                <div className="h-5 w-3/4 max-w-md rounded bg-slate-200 dark:bg-slate-800" />
              </div>
              <div className="hidden sm:block h-7 w-24 rounded-md bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-3">
                <div className="space-y-2">
                  <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-800/90" />
                  <div className="h-3 w-11/12 rounded bg-slate-200/80 dark:bg-slate-800/80" />
                  <div className="h-3 w-4/5 rounded bg-slate-200/70 dark:bg-slate-800/70" />
                </div>

                <div className="h-28 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111722] flex flex-col items-center justify-center gap-2 px-4 text-center">
                  <Globe className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    {scrapeStages[scrapeStageIndex]}...
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="h-3 w-full rounded bg-slate-200/80 dark:bg-slate-800/80" />
                  <div className="h-3 w-5/6 rounded bg-slate-200/70 dark:bg-slate-800/70" />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111722] p-3 space-y-2.5">
                <div className="h-24 w-full rounded bg-slate-200/80 dark:bg-slate-800/80" />
                <div className="h-2.5 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-2.5 w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
                <div className="h-2.5 w-2/3 rounded bg-slate-200/70 dark:bg-slate-800/70" />
                <div className="h-2.5 w-5/6 rounded bg-slate-200/60 dark:bg-slate-800/60" />
              </div>
            </div>
          </div>

          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 text-center">
            Preparing complete webpage view and indexing content for assessment...
          </p>
        </div>
      </div>
    );
  };

  const renderScrapedWebpageViewer = () => {
    if (!hasLoadedWebpage) return null;
    const targetUrl = data.webpageUrl || webpageUrl || '';
    const methodBadge =
      data.webpageFetchMethod === 'wikipedia'
        ? 'Wikipedia Full Article'
        : data.webpageFetchMethod === 'direct'
        ? 'Complete Webpage'
        : data.webpageFetchMethod === 'reader'
        ? 'Reader Page View'
        : data.webpageFetchMethod === 'gdoc'
        ? 'Document View'
        : 'Formatted Webpage';

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1117] overflow-hidden shadow-sm dark:shadow-none">
        {/* Viewer Toolbar */}
        <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#111722] border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {data.sourceTitle || webpageHostLabel}
              </h4>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                <span className="text-emerald-700 dark:text-emerald-400">{methodBadge}</span>
                <span> &middot; {webpageHostLabel}</span>
                {scrapeWordCount > 0 && (
                  <span className="tabular-nums"> &middot; {scrapeWordCount} words indexed</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* View Mode Switcher */}
            <div className="p-0.5 rounded-lg bg-slate-100 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setWebpageViewMode('page')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  webpageViewMode === 'page'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>Full Webpage</span>
              </button>
              <button
                type="button"
                onClick={() => setWebpageViewMode('text')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  webpageViewMode === 'text'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <AlignLeft className="w-3 h-3" />
                <span>Extracted Text</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleFetchWebpage(targetUrl)}
              disabled={isProcessing || !targetUrl}
              className="p-1.5 rounded-md bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer transition-colors disabled:opacity-50"
              title="Re-fetch webpage"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            {targetUrl && (
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-slate-300 dark:hover:border-slate-700 text-[11px] font-mono flex items-center gap-1 whitespace-nowrap transition-colors"
                title="Open original webpage in new tab"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Original</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setIsWebpageModalOpen(true)}
              className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-slate-300 dark:hover:border-slate-700 text-[11px] font-mono flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
              title="Expand full webpage"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Expand</span>
            </button>

            <button
              type="button"
              onClick={handleClearSource}
              className="p-1.5 rounded-md bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer transition-colors"
              title="Clear scraped webpage"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Browser Address Strip */}
        {targetUrl && (
          <div className="px-3.5 py-1.5 bg-slate-100 dark:bg-[#07090E] border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
            <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{targetUrl}</span>
          </div>
        )}

        {/* Complete Scraped Webpage Canvas */}
        {webpageViewMode === 'page' && (
          <div className="bg-white w-full overflow-hidden">
            {renderedWebpageHtml ? (
              <iframe
                key={iframeRefreshKey}
                title={data.sourceTitle || 'Scraped Webpage'}
                srcDoc={renderedWebpageHtml}
                sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                className="w-full h-[500px] sm:h-[600px] bg-white border-0 block"
              />
            ) : (
              <div className="p-8 text-center text-xs font-mono text-slate-600 bg-white">
                Webpage preview unavailable. Switch to Extracted Text above to inspect content.
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderPdfWorkspaceCard = () => {
    const hasLoadedDoc =
      Boolean(pdfMeta) ||
      Boolean(data.sourceFileBase64) ||
      (data.sourceType === 'pdf' && Boolean(data.sourceContent));
    if (!hasLoadedDoc) return null;

    return (
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-[#111722] border border-sky-500/30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {pdfMeta?.fileName || data.sourceTitle || 'Uploaded Study Document'}
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono">
                {pdfMeta
                  ? `${pdfMeta.modeUsed === 'handwritten_ocr' ? 'Handwritten OCR' : 'Text Layer'} · Pages ${pdfMeta.scannedRange} of ${pdfMeta.totalPages}`
                  : 'Document indexed and ready for assessment'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {activePdfFile && (
              <button
                type="button"
                onClick={() =>
                  processPdfDocument(activePdfFile, {
                    forceHandwriting: true,
                    startPage: pdfStartPage,
                    endPage: Math.min(pdfEndPage, pdfStartPage + MAX_PDF_OCR_BATCH_PAGES - 1),
                    targetSourceType: activeTab === 'notes' ? 'notes' : 'pdf',
                  })
                }
                disabled={isProcessing}
                className="px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>
                  {pdfMeta?.modeUsed === 'handwritten_ocr' ? 'Re-scan Range' : 'Scan Handwriting'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClearSource}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Remove uploaded document"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-page Range Control & Rendered Thumbnails */}
        {activePdfFile && pdfMeta && (
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-bold">Page Batch Controls</span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  ({pdfMeta.totalPages} {pdfMeta.totalPages === 1 ? 'page' : 'pages'} · up to {MAX_PDF_OCR_BATCH_PAGES} per OCR scan)
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono">
                <label className="text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <span>From</span>
                  <input
                    type="number"
                    min={1}
                    max={pdfMeta.totalPages}
                    value={pdfStartPage}
                    onChange={(e) => {
                      const nextStart = Math.max(1, Math.min(pdfMeta.totalPages, Number(e.target.value) || 1));
                      setPdfStartPage(nextStart);
                      if (pdfEndPage < nextStart || pdfEndPage - nextStart + 1 > MAX_PDF_OCR_BATCH_PAGES) {
                        setPdfEndPage(Math.min(pdfMeta.totalPages, nextStart + MAX_PDF_OCR_BATCH_PAGES - 1));
                      }
                    }}
                    className="w-14 px-2 py-1 rounded bg-white dark:bg-[#111722] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-center tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </label>
                <span className="text-slate-500">to</span>
                <label className="text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <input
                    type="number"
                    min={pdfStartPage}
                    max={Math.min(pdfMeta.totalPages, pdfStartPage + MAX_PDF_OCR_BATCH_PAGES - 1)}
                    value={pdfEndPage}
                    onChange={(e) => {
                      const rawEnd = Number(e.target.value) || pdfStartPage;
                      const clamped = Math.max(
                        pdfStartPage,
                        Math.min(pdfMeta.totalPages, Math.min(rawEnd, pdfStartPage + MAX_PDF_OCR_BATCH_PAGES - 1))
                      );
                      setPdfEndPage(clamped);
                    }}
                    className="w-14 px-2 py-1 rounded bg-white dark:bg-[#111722] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-center tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleRescanPdfRange}
                  disabled={isProcessing}
                  className="px-2.5 py-1 rounded bg-white dark:bg-[#111722] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 font-bold cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  Scan Pages
                </button>
              </div>
            </div>

            {pdfPagePreviews.length > 0 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {pdfPagePreviews.map((pg) => (
                  <div
                    key={pg.pageNumber}
                    className="shrink-0 w-24 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111722] overflow-hidden"
                  >
                    <div className="h-24 bg-slate-100 dark:bg-[#0D1117] flex items-center justify-center overflow-hidden">
                      <img
                        src={pg.thumbnailUrl}
                        alt={`PDF Page ${pg.pageNumber}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="px-2 py-1 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-700 dark:text-slate-300 font-bold tabular-nums">P.{pg.pageNumber}</span>
                      <span className="text-slate-500 tabular-nums">
                        {pg.wordCount}w
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">

      {/* Sub-source Selection Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => handleTabChange('notes')}
          className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
            activeTab === 'notes'
              ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
              : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <PenTool className={`w-4 h-4 ${activeTab === 'notes' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`} />
            {isOcrUnder ? (
              <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Paused
              </span>
            ) : activeTab === 'notes' ? (
              <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Active</span>
            ) : null}
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Notes OCR</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Photos &amp; Note PDFs</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('pdf')}
          className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
            activeTab === 'pdf'
              ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
              : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <FileText className={`w-4 h-4 ${activeTab === 'pdf' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`} />
            {activeTab === 'pdf' && (
              <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Active</span>
            )}
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">PDF / Documents</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Text &amp; Handwritten PDF</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('webpage')}
          className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
            activeTab === 'webpage'
              ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
              : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <Globe className={`w-4 h-4 ${activeTab === 'webpage' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`} />
            {isWebUnder ? (
              <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Paused
              </span>
            ) : activeTab === 'webpage' ? (
              <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Active</span>
            ) : null}
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Webpage Link</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Articles &amp; Wikis</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('text')}
          className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1.5 ${
            activeTab === 'text'
              ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
              : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <BookOpen className={`w-4 h-4 ${activeTab === 'text' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`} />
            {activeTab === 'text' && (
              <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Active</span>
            )}
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Paste Text</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Notes &amp; Outlines</div>
          </div>
        </button>
      </div>

      {/* Alert Messages */}
      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
          <CopyErrorButton compact errorText={error} />
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Processing State with Progress Bar for Multi-Page Handwritten PDFs / Notes */}
      {isProcessing && activeTab !== 'webpage' && (
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#111722] border border-emerald-500/40 text-xs text-emerald-800 dark:text-emerald-300 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-mono truncate">{processingStatus || 'Processing study material...'}</span>
            </div>
            {scanProgress && scanProgress.total > 0 && (
              <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                {scanProgress.completed}/{scanProgress.total}
              </span>
            )}
          </div>
          {scanProgress && scanProgress.total > 0 && (
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#07090E] overflow-hidden border border-slate-300 dark:border-slate-800">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.round((scanProgress.completed / scanProgress.total) * 100))}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Tab 1: Handwritten Notes OCR (Image + Handwritten PDF OCR) */}
      {activeTab === 'notes' && (
        <div className="space-y-4">
          <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] hover:border-emerald-500/60 transition-colors text-center relative group">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/jpg,application/pdf,.pdf"
              onChange={handleImageFileChange}
              disabled={isProcessing}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed z-10"
            />
            <div className="flex flex-col items-center justify-center gap-2.5 py-1">
              <div className="w-11 h-11 rounded-lg bg-white dark:bg-[#111722] border border-slate-200 dark:border-slate-700 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:border-emerald-500/60 transition-colors">
                <ScanLine className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Upload Handwritten Notes Photos or Scanned PDF Notes
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                  Reads multi-page handwritten PDFs and notebook photos, transcribing cursive writing, LaTeX math equations, and chemical formulas.
                </p>
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                PNG, JPG, WEBP, PDF &middot; Max 20MB &middot; LaTeX Math &amp; Verbatim OCR
              </div>
            </div>
          </div>

          {imagePreview && !pdfMeta && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800">
              <img
                src={imagePreview}
                alt="Uploaded notes preview"
                className="w-14 h-14 object-cover rounded-md border border-slate-300 dark:border-slate-700 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {data.sourceTitle || 'Handwritten Notes Image'}
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono">
                  OCR Text Extracted
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearSource}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Remove notes"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {pdfMeta && renderPdfWorkspaceCard()}
        </div>
      )}

      {/* Tab 2: PDF / Documents (Supports Both Digital Text PDFs & Handwritten Note PDFs) */}
      {activeTab === 'pdf' && (
        <div className="space-y-4">
          {/* PDF Processing Mode Selector */}
          <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setPdfOcrMode('auto')}
              className={`px-3 py-2 rounded-md text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                pdfOcrMode === 'auto'
                  ? 'bg-white dark:bg-[#111722] border border-emerald-500/50 text-slate-900 dark:text-white shadow-sm dark:shadow-none'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold">Auto-Detect PDF Type</div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">Fast text extraction; auto-switches to OCR for scans</div>
              </div>
              {pdfOcrMode === 'auto' && <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase">Default</span>}
            </button>

            <button
              type="button"
              onClick={() => setPdfOcrMode('handwritten')}
              className={`px-3 py-2 rounded-md text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                pdfOcrMode === 'handwritten'
                  ? 'bg-white dark:bg-[#111722] border border-emerald-500/50 text-slate-900 dark:text-white shadow-sm dark:shadow-none'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold">Handwritten &amp; Scan OCR</div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">Visual page scan for ink notes, equations &amp; tables</div>
              </div>
              {pdfOcrMode === 'handwritten' && <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase">Active</span>}
            </button>
          </div>

          <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] hover:border-emerald-500/60 transition-colors text-center relative group">
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,.txt,.md,.doc,.docx,application/pdf,text/plain"
              onChange={handlePdfFileChange}
              disabled={isProcessing}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed z-10"
            />
            <div className="flex flex-col items-center justify-center gap-2.5 py-1">
              <div className="w-11 h-11 rounded-lg bg-white dark:bg-[#111722] border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sky-600 dark:text-sky-400 group-hover:border-sky-500/60 transition-colors">
                <Upload className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Upload Handwritten Note PDFs, Textbook Chapters, or Study Sheets
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                  Handles both typed syllabus PDFs and scanned handwritten notebook PDFs with high-accuracy formula transcription.
                </p>
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                PDF, TXT, MD &middot; Max 20MB &middot; Auto Handwritten Page OCR
              </div>
            </div>
          </div>

          {renderPdfWorkspaceCard()}
        </div>
      )}

      {/* Tab 3: Webpage URL Link */}
      {activeTab === 'webpage' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Globe className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                inputMode="url"
                value={webpageUrl}
                onChange={(e) => handleUrlInputChange(e.target.value)}
                onPaste={handleUrlPaste}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleFetchWebpage();
                  }
                }}
                placeholder="Paste article or Wikipedia link (e.g. https://en.wikipedia.org/wiki/Photosynthesis)"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none focus:border-emerald-500 transition-colors font-mono"
              />
            </div>
            <button
              type="button"
              onClick={() => handleFetchWebpage()}
              disabled={isProcessing || !webpageUrl.trim()}
              className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>{isProcessing ? 'Extracting...' : 'Fetch Webpage'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Paste any Wikipedia entry, educational link, or article URL to extract study text.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
              <span className="text-slate-600 dark:text-slate-400">Examples:</span>
              <button
                type="button"
                onClick={() => {
                  const testUrl = 'https://en.wikipedia.org/wiki/Electromagnetism';
                  setWebpageUrl(testUrl);
                  onChange({ ...data, webpageUrl: testUrl });
                  handleFetchWebpage(testUrl);
                }}
                className="hover:text-emerald-600 dark:hover:text-emerald-400 underline decoration-slate-300 dark:decoration-slate-700 hover:decoration-emerald-500 dark:hover:decoration-emerald-400 cursor-pointer"
              >
                Electromagnetism
              </button>
              <span>&middot;</span>
              <button
                type="button"
                onClick={() => {
                  const testUrl = 'https://en.wikipedia.org/wiki/Photosynthesis';
                  setWebpageUrl(testUrl);
                  onChange({ ...data, webpageUrl: testUrl });
                  handleFetchWebpage(testUrl);
                }}
                className="hover:text-emerald-600 dark:hover:text-emerald-400 underline decoration-slate-300 dark:decoration-slate-700 hover:decoration-emerald-500 dark:hover:decoration-emerald-400 cursor-pointer"
              >
                Photosynthesis
              </button>
            </div>
          </div>

          {isProcessing && renderWebpageVisualLoader()}
          {renderScrapedWebpageViewer()}
        </div>
      )}

      {/* Common Document Metadata: Title & Extracted Content Area */}
      {showDefaultTextEditor && (
      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
            <span>Source Title / Subject Identifier</span>
            <span className="text-[10px] font-mono text-slate-500 uppercase">Optional</span>
          </label>
          <input
            type="text"
            value={data.sourceTitle}
            onChange={(e) => onChange({ ...data, sourceTitle: e.target.value })}
            placeholder="e.g., Physics Unit 4 Electrostatics Notes"
            className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <span>{activeTab === 'webpage' ? 'Visible Page Content (Plain Text)' : 'Study Notes & Extracted Content'}</span>
              {data.sourceContent && (
                <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {data.sourceContent.trim().split(/\s+/).filter(Boolean).length} words
                </span>
              )}
            </label>
            {data.sourceContent && (
              <button
                type="button"
                onClick={handleClearSource}
                className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
          <textarea
            rows={5}
            value={data.sourceContent}
            onChange={(e) => onChange({ ...data, sourceContent: e.target.value })}
            placeholder={
              activeTab === 'notes'
                ? 'Transcribed text and LaTeX mathematical formulas appear here automatically after uploading a photo or handwritten PDF. You can edit or add notes directly.'
                : activeTab === 'pdf'
                ? 'Extracted PDF text or scanned handwritten PDF transcript will appear here automatically. You can review or edit before starting.'
                : activeTab === 'webpage'
                ? 'Extracted webpage article text will appear here automatically.'
                : 'Paste your revision notes, formula cheat sheets, summaries, or lecture transcripts here...'
            }
            className="w-full p-3.5 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs font-mono focus:outline-none focus:border-emerald-500 transition-colors leading-relaxed"
          />

          {data.sourceContent && /^https?:\/\/[^\s]+$/i.test(data.sourceContent.trim()) && (
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Webpage URL detected in notes</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const url = data.sourceContent.trim();
                  setActiveTab('webpage');
                  setWebpageUrl(url);
                  handleFetchWebpage(url);
                }}
                className="px-3 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Extract Content
              </button>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Fullscreen Complete Webpage Modal */}
      {isWebpageModalOpen && renderedWebpageHtml && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 bg-black/75 dark:bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
            onClick={() => setIsWebpageModalOpen(false)}
          >
            <div
              className="w-full max-w-6xl rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl flex flex-col max-h-[94dvh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111722] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {data.sourceTitle || webpageHostLabel}
                    </h3>
                    {(data.webpageUrl || webpageUrl) && (
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {data.webpageUrl || webpageUrl}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(data.webpageUrl || webpageUrl) && (
                    <a
                      href={data.webpageUrl || webpageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 text-[11px] font-mono flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Original</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsWebpageModalOpen(false)}
                    className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Close webpage preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="bg-white w-full flex-1 min-h-0">
                <iframe
                  title={data.sourceTitle || 'Scraped Webpage Fullscreen'}
                  srcDoc={renderedWebpageHtml}
                  sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                  className="w-full h-[80dvh] bg-white border-0 block"
                />
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

    </div>
  );
};
