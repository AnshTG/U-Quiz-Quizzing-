import React, { useState, useMemo, useEffect } from 'react';
import { QuizConfig, FeatureKey, MaintenanceConfig, UserProfile } from '../types';
import {
  CLASSES,
  NCERT_DATA,
  STRENGTHS
} from '../constants';
import {
  BookOpen,
  Check,
  Search,
  Clock,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Bell,
  ShieldCheck,
  Sliders,
  Layers,
  Library,
  ExternalLink,
  FileText,
  Info,
  AlertTriangle,
  RefreshCw,
  Globe
} from 'lucide-react';
import { ShareReminderModal } from './ShareReminderModal';
import { CustomSourceUploader, CustomSourceData } from './CustomSourceUploader';
import { fetchWebpageContent } from '../services/geminiService';
import { CopyErrorButton } from './CopyErrorButton';
import {
  SeniorCatalogueData,
  CatalogueBook,
  getCachedSeniorCatalogue,
  fetchSeniorCatalogue,
  subscribeToSeniorCatalogue,
  formatCatalogueChapterTopic,
  formatCatalogueSubjectLabel,
  getCatalogueBookPartLabel,
  INTEGRATED_GRAMMAR_TOPICS,
} from '../services/seniorCatalogue';

interface SetupViewProps {
  initialConfig?: Partial<QuizConfig>;
  onGenerateQuiz: (config: QuizConfig) => void;
  onCancel: () => void;
  backLabel?: string;
  maintenanceConfig?: MaintenanceConfig;
  onFeatureBlocked?: (featureKey: FeatureKey) => void;
  isAdminUnlocked?: boolean;
  user?: UserProfile | null;
}

export const SetupView: React.FC<SetupViewProps> = ({
  initialConfig,
  onGenerateQuiz,
  onCancel,
  backLabel,
  maintenanceConfig,
  onFeatureBlocked,
  isAdminUnlocked = false,
  user,
}) => {
  const [generationMode, setGenerationMode] = useState<'syllabus' | 'catalog9_12' | 'custom'>(
    initialConfig?.sourceType && initialConfig.sourceType !== 'syllabus' ? 'custom' : 'syllabus'
  );

  useEffect(() => {
    if (initialConfig?.sourceType && initialConfig.sourceType !== 'syllabus') {
      setGenerationMode('custom');
    }
  }, [initialConfig?.sourceType]);

  const [selectedClass, setSelectedClass] = useState<string | null>(
    initialConfig?.class || null
  );
  const [selectedSubject, setSelectedSubject] = useState<string | null>(
    initialConfig?.subject || null
  );
  const [selectedTopics, setSelectedTopics] = useState<string[]>(
    initialConfig?.topics || []
  );

  // Class 9-12 Verified Catalogue Mode State (independent from existing NCERT_DATA flow)
  const [seniorCatalogue, setSeniorCatalogue] = useState<SeniorCatalogueData | null>(() =>
    getCachedSeniorCatalogue()
  );
  const [catalogLoading, setCatalogLoading] = useState<boolean>(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogClass, setCatalogClass] = useState<number | null>(null);
  const [catalogSubject, setCatalogSubject] = useState<string | null>(null);
  const [catalogBookIndex, setCatalogBookIndex] = useState<number>(0);
  const [catalogTopics, setCatalogTopics] = useState<string[]>([]);
  const [catalogTopicSearch, setCatalogTopicSearch] = useState<string>('');
  const [showCatalogScopeInfo, setShowCatalogScopeInfo] = useState<boolean>(false);

  const [strength, setStrength] = useState<'Easy' | 'Medium' | 'Hard' | null>(
    initialConfig?.strength || null
  );
  const [quantity, setQuantity] = useState<number | null>(
    initialConfig?.quantity || null
  );
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number | null>(
    initialConfig?.timeLimitMinutes !== undefined ? initialConfig.timeLimitMinutes : null
  );
  const [questionType, setQuestionType] = useState<'single' | 'multiple' | 'both'>(
    initialConfig?.questionType || 'single'
  );
  const [includeWebImages, setIncludeWebImages] = useState<boolean>(
    initialConfig?.includeWebImages ?? false
  );

  const [customInstructions, setCustomInstructions] = useState<string>(
    initialConfig?.customInstructions || ''
  );

  const [customSourceData, setCustomSourceData] = useState<CustomSourceData>({
    sourceType: (initialConfig?.sourceType as any) || 'notes',
    sourceTitle: initialConfig?.sourceTitle || '',
    sourceContent: initialConfig?.sourceContent || '',
    sourceFileBase64: initialConfig?.sourceFileBase64,
    sourceMimeType: initialConfig?.sourceMimeType,
  });

  const [topicSearch, setTopicSearch] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState<boolean>(false);
  const [isAutoFetching, setIsAutoFetching] = useState<boolean>(false);

  const loadSeniorCatalogue = async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await fetchSeniorCatalogue();
      setSeniorCatalogue(data);
    } catch (err: any) {
      if (!seniorCatalogue) {
        setCatalogError(err?.message || 'Unable to load Class 9-12 syllabus catalogue.');
      }
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    const unsub = subscribeToSeniorCatalogue((updated) => {
      setSeniorCatalogue(updated);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (generationMode === 'catalog9_12' && !seniorCatalogue && !catalogLoading) {
      loadSeniorCatalogue();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generationMode]);

  const activeSyllabusData = NCERT_DATA;
  const availableClasses = CLASSES;

  const availableSubjects = useMemo(() => {
    if (!selectedClass) return [];
    return Array.from(
      new Set(
        activeSyllabusData.filter(d => d.className === selectedClass).map(d => d.subjectName)
      )
    );
  }, [activeSyllabusData, selectedClass]);

  const availableTopics = useMemo(() => {
    if (!selectedClass || !selectedSubject) return [];
    return Array.from(
      new Set(
        activeSyllabusData
          .filter(d => d.className === selectedClass && d.subjectName === selectedSubject)
          .map(d => d.chapterName)
      )
    );
  }, [activeSyllabusData, selectedClass, selectedSubject]);

  const filteredTopics = useMemo(() => {
    if (!topicSearch.trim()) return availableTopics;
    return availableTopics.filter(t =>
      t.toLowerCase().includes(topicSearch.toLowerCase())
    );
  }, [availableTopics, topicSearch]);

  const handleClassChange = (cls: string) => {
    setSelectedClass(cls);
    setSelectedSubject(null);
    setSelectedTopics([]);
    setValidationError(null);
  };

  const handleSubjectChange = (subj: string) => {
    setSelectedSubject(subj);
    setSelectedTopics([]);
    setValidationError(null);
  };

  const toggleTopic = (topic: string) => {
    setSelectedTopics(prev =>
      prev.includes(topic) ? prev.filter(t => t !== topic) : [...prev, topic]
    );
    setValidationError(null);
  };

  const handleSelectAll = () => {
    setSelectedTopics(availableTopics);
    setValidationError(null);
  };

  const handleDeselectAll = () => {
    setSelectedTopics([]);
  };

  // Class 9-12 Catalogue Derived Data & Handlers
  const catalogClasses = useMemo(() => {
    if (seniorCatalogue?.metadata?.classesIncluded?.length) {
      return seniorCatalogue.metadata.classesIncluded;
    }
    return [9, 10, 11, 12];
  }, [seniorCatalogue]);

  const catalogBooksForClass = useMemo(() => {
    if (!seniorCatalogue || catalogClass === null) return [];
    return seniorCatalogue.books.filter((b) => b.class === catalogClass);
  }, [seniorCatalogue, catalogClass]);

  const catalogSubjectsForClass = useMemo(() => {
    if (catalogClass === null) return [];
    const order = seniorCatalogue?.metadata?.requestedSubjects || [
      'Mathematics',
      'SST',
      'Science',
      'Hindi',
      'English',
      'IT',
      'Hindi Grammar',
      'English Grammar',
    ];
    const bookSubjects = Array.from(new Set(catalogBooksForClass.map((b) => b.subject)));
    const combined = [...bookSubjects, 'Hindi Grammar', 'English Grammar'];
    return Array.from(new Set(combined)).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [catalogBooksForClass, catalogClass, seniorCatalogue]);

  const isCatalogGrammarSubject =
    catalogSubject === 'Hindi Grammar' || catalogSubject === 'English Grammar';

  const catalogBooksForSubject = useMemo(() => {
    if (!catalogSubject || isCatalogGrammarSubject) return [];
    return catalogBooksForClass.filter((b) => b.subject === catalogSubject);
  }, [catalogBooksForClass, catalogSubject, isCatalogGrammarSubject]);

  const activeCatalogBook: CatalogueBook | undefined =
    catalogBooksForSubject[catalogBookIndex] || catalogBooksForSubject[0];

  const catalogChapterItems = useMemo(() => {
    if (!catalogSubject) return [];
    if (isCatalogGrammarSubject) {
      const list =
        INTEGRATED_GRAMMAR_TOPICS[catalogSubject as 'Hindi Grammar' | 'English Grammar'] || [];
      return list.map((label, idx) => ({
        topic: label,
        title: label,
        number: idx + 1,
        partLabel: 'Integrated Grammar' as string | null,
        section: undefined as string | undefined,
        pdfUrl: undefined as string | undefined,
      }));
    }
    if (!activeCatalogBook) return [];
    const chapters = activeCatalogBook.chapters.map((ch) => ({
      topic: formatCatalogueChapterTopic(activeCatalogBook, ch),
      title: ch.title,
      number: ch.number,
      partLabel: getCatalogueBookPartLabel(activeCatalogBook, ch.number),
      section: ch.section,
      pdfUrl: ch.pdfUrl,
    }));
    const readings = Array.isArray(activeCatalogBook.additionalReadings)
      ? activeCatalogBook.additionalReadings.map((r, idx) => ({
          topic: `${r.section ? `[${r.section}] ` : ''}${r.title}`,
          title: r.title,
          number: activeCatalogBook.chapters.length + idx + 1,
          partLabel: r.section || 'Additional Reading',
          section: undefined as string | undefined,
          pdfUrl: undefined as string | undefined,
        }))
      : [];
    return [...chapters, ...readings];
  }, [catalogSubject, isCatalogGrammarSubject, activeCatalogBook]);

  const filteredCatalogItems = useMemo(() => {
    const q = catalogTopicSearch.trim().toLowerCase();
    if (!q) return catalogChapterItems;
    return catalogChapterItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        String(item.number).includes(q) ||
        (item.partLabel || '').toLowerCase().includes(q) ||
        (item.section || '').toLowerCase().includes(q)
    );
  }, [catalogChapterItems, catalogTopicSearch]);

  const handleCatalogClassChange = (clsNum: number) => {
    setCatalogClass(clsNum);
    setCatalogSubject(null);
    setCatalogBookIndex(0);
    setCatalogTopics([]);
    setCatalogTopicSearch('');
    setValidationError(null);
  };

  const handleCatalogSubjectChange = (subj: string) => {
    setCatalogSubject(subj);
    setCatalogBookIndex(0);
    setCatalogTopics([]);
    setCatalogTopicSearch('');
    setValidationError(null);
  };

  const handleCatalogBookChange = (idx: number) => {
    setCatalogBookIndex(idx);
    setCatalogTopics([]);
    setCatalogTopicSearch('');
    setValidationError(null);
  };

  const toggleCatalogTopic = (topic: string) => {
    setCatalogTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
    setValidationError(null);
  };

  const handleCatalogSelectAll = () => {
    setCatalogTopics(filteredCatalogItems.map((item) => item.topic));
    setValidationError(null);
  };

  const handleCatalogDeselectAll = () => {
    setCatalogTopics([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAdminUnlocked && maintenanceConfig?.features?.quiz_generation?.isUnderMaintenance) {
      onFeatureBlocked?.('quiz_generation');
      return;
    }

    if (generationMode === 'custom') {
      let finalContent = customSourceData.sourceContent.trim();
      let finalTitle = customSourceData.sourceTitle.trim();
      let finalType = customSourceData.sourceType;
      let hasContent = !!finalContent || !!customSourceData.sourceFileBase64;

      if (!hasContent && customSourceData.sourceType === 'webpage' && customSourceData.webpageUrl?.trim()) {
        const rawUrl = customSourceData.webpageUrl.trim().replace(/^["'<(\[]+|[>"')\]]+$/g, '');
        try {
          setIsAutoFetching(true);
          setValidationError(null);
          const result = await fetchWebpageContent(rawUrl);
          finalContent = result.text;
          finalTitle = finalTitle || result.title;
          setCustomSourceData(prev => ({
            ...prev,
            sourceTitle: finalTitle,
            sourceContent: finalContent,
            webpageUrl: result.url || rawUrl,
            webpageHtml: result.html,
            webpageSiteName: result.siteName,
            webpageFetchMethod: result.fetchMethod,
          }));
          hasContent = true;
        } catch (err: any) {
          setValidationError(`Failed to extract text from "${rawUrl}": ${err.message || 'Please check the URL or paste notes directly.'}`);
          setIsAutoFetching(false);
          return;
        } finally {
          setIsAutoFetching(false);
        }
      }

      if (!customSourceData.sourceFileBase64 && customSourceData.sourceType === 'notes' && /^https?:\/\/[^\s]+$/i.test(customSourceData.sourceContent.trim())) {
        const rawUrl = customSourceData.sourceContent.trim();
        try {
          setIsAutoFetching(true);
          setValidationError(null);
          const result = await fetchWebpageContent(rawUrl);
          finalContent = result.text;
          finalTitle = finalTitle || result.title;
          finalType = 'webpage';
          setCustomSourceData(prev => ({
            ...prev,
            sourceType: 'webpage',
            sourceTitle: finalTitle,
            sourceContent: finalContent,
            webpageUrl: result.url || rawUrl,
            webpageHtml: result.html,
            webpageSiteName: result.siteName,
            webpageFetchMethod: result.fetchMethod,
          }));
          hasContent = true;
        } catch (err: any) {
          setValidationError(`Failed to extract text from link: ${err.message}`);
          setIsAutoFetching(false);
          return;
        } finally {
          setIsAutoFetching(false);
        }
      }

      if (!hasContent) {
        if (customSourceData.sourceType === 'webpage') {
          setValidationError('Please enter a webpage URL or paste notes into the study content field.');
        } else {
          setValidationError('Please upload a notes image, PDF document, webpage link, or paste study content in the Custom Source section.');
        }
        return;
      }
      if (!strength) {
        setValidationError('Please choose a Difficulty Level (Easy, Medium, or Hard).');
        return;
      }
      if (!quantity) {
        setValidationError('Please choose the Number of Questions (5, 10, 15, 20, or 25).');
        return;
      }
      if (timeLimitMinutes === null) {
        setValidationError('Please select a Timer mode (Untimed or timed test).');
        return;
      }

      onGenerateQuiz({
        class: selectedClass || 'Custom Study',
        subject: selectedSubject || 'Custom Assessment',
        topics: [finalTitle || `${finalType.toUpperCase()} Notes`],
        strength,
        quantity,
        timeLimitMinutes,
        questionType,
        includeWebImages,
        sourceType: finalType,
        sourceTitle: finalTitle || 'Custom Study Material',
        sourceContent: finalContent,
        sourceFileBase64: customSourceData.sourceFileBase64,
        sourceMimeType: customSourceData.sourceMimeType,
        customInstructions: customInstructions.trim() || undefined,
      });
      return;
    }

    if (generationMode === 'catalog9_12') {
      if (catalogClass === null) {
        setValidationError('Please select a Class (Class 9, 10, 11, or 12) in the Class 9–12 Catalogue.');
        return;
      }
      if (!catalogSubject) {
        setValidationError('Please select a Subject in the Class 9–12 Catalogue.');
        return;
      }
      if (!isCatalogGrammarSubject && !activeCatalogBook) {
        setValidationError('Please select a Textbook in the Class 9–12 Catalogue.');
        return;
      }
      if (catalogTopics.length === 0) {
        setValidationError('Please select at least one Chapter or Topic to generate questions.');
        return;
      }
      if (!strength) {
        setValidationError('Please choose a Difficulty Level (Easy, Medium, or Hard).');
        return;
      }
      if (!quantity) {
        setValidationError('Please choose the Number of Questions (5, 10, 15, 20, or 25).');
        return;
      }
      if (timeLimitMinutes === null) {
        setValidationError('Please select a Timer mode (Untimed or timed test).');
        return;
      }

      const subjectLabel = isCatalogGrammarSubject
        ? `${catalogSubject} (Integrated CBSE Syllabus)`
        : formatCatalogueSubjectLabel(activeCatalogBook!);

      onGenerateQuiz({
        class: `Class ${catalogClass}`,
        subject: subjectLabel,
        topics: catalogTopics,
        strength,
        quantity,
        timeLimitMinutes,
        questionType,
        includeWebImages,
        syllabusYear: '2026-27',
        sourceType: 'syllabus',
        customInstructions: customInstructions.trim() || undefined,
      });
      return;
    }

    if (!selectedClass) {
      setValidationError('Please select a Grade Level / Class.');
      return;
    }
    if (!selectedSubject) {
      setValidationError('Please select a Subject.');
      return;
    }
    if (selectedTopics.length === 0) {
      setValidationError('Please select at least one Chapter or Topic to generate questions.');
      return;
    }
    if (!strength) {
      setValidationError('Please choose a Difficulty Level (Easy, Medium, or Hard).');
      return;
    }
    if (!quantity) {
      setValidationError('Please choose the Number of Questions (5, 10, 15, 20, or 25).');
      return;
    }
    if (timeLimitMinutes === null) {
      setValidationError('Please select a Timer mode (Untimed or timed test).');
      return;
    }

    onGenerateQuiz({
      class: selectedClass,
      subject: selectedSubject,
      topics: selectedTopics,
      strength,
      quantity,
      timeLimitMinutes,
      questionType,
      includeWebImages,
      sourceType: 'syllabus',
      customInstructions: customInstructions.trim() || undefined,
    });
  };

  const hasCustomSourceInput =
    !!customSourceData.sourceContent.trim() ||
    !!customSourceData.sourceFileBase64 ||
    (customSourceData.sourceType === 'webpage' && !!customSourceData.webpageUrl?.trim());

  const completedSteps = generationMode === 'custom'
    ? [
        hasCustomSourceInput,
        !!strength,
        !!quantity,
        timeLimitMinutes !== null,
        !!questionType,
      ].filter(Boolean).length
    : generationMode === 'catalog9_12'
      ? [
          catalogClass !== null,
          !!catalogSubject && (isCatalogGrammarSubject || !!activeCatalogBook),
          catalogTopics.length > 0,
          !!strength,
          !!quantity,
          timeLimitMinutes !== null,
          !!questionType,
        ].filter(Boolean).length
      : [
          !!selectedClass,
          !!selectedSubject,
          selectedTopics.length > 0,
          !!strength,
          !!quantity,
          timeLimitMinutes !== null,
          !!questionType,
        ].filter(Boolean).length;

  const totalSteps = generationMode === 'custom' ? 5 : 7;
  const isFormComplete = completedSteps === totalSteps;

  const quantityOptions = [5, 10, 15, 20, 25];
  const timeLimitOptions = [
    { value: 0, label: 'Untimed (Self-Paced)' },
    { value: 5, label: '5 Mins · Fast Sprint' },
    { value: 10, label: '10 Mins · Standard Test' },
    { value: 15, label: '15 Mins · Comprehensive' },
    { value: 20, label: '20 Mins · Exam Simulation' },
  ];

  const questionTypeOptions: { value: 'single' | 'multiple' | 'both'; title: string; desc: string }[] = [
    {
      value: 'single',
      title: 'Single Choice Only',
      desc: 'Standard MCQs with exactly 1 correct option.',
    },
    {
      value: 'multiple',
      title: 'Multiple Choice Only',
      desc: 'Advanced MCQs where more than 1 option is correct.',
    },
    {
      value: 'both',
      title: 'Mixed Format (Both)',
      desc: 'Combination of single and multi-correct questions.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7 pb-5 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <div className="flex items-center gap-2.5 mb-2 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel || 'Back to Home'}</span>
            </button>
            <span className="text-slate-400 dark:text-slate-600">&middot;</span>
            <span className="font-mono uppercase tracking-wider text-[11px]">Assessment Builder</span>
          </div>

          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-slate-900 dark:text-white tracking-tight">
              Create Custom Assessment
            </h1>
            <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {completedSteps}/{totalSteps} Steps Ready
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Build practice tests from the official NCERT syllabus or upload notes with optical handwriting scanning.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsReminderModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 text-xs font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap shadow-sm dark:shadow-none"
        >
          <Bell className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          <span>Share Quiz Reminder</span>
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="mb-6 p-1 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-1.5 shadow-sm dark:shadow-none">
        <button
          type="button"
          onClick={() => {
            setGenerationMode('syllabus');
            setValidationError(null);
          }}
          className={`py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
            generationMode === 'syllabus'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#111722]'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>NCERT Curriculum Mode</span>
          <span className="hidden lg:inline text-[11px] font-mono opacity-80">Classes 1–12</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setGenerationMode('catalog9_12');
            setValidationError(null);
          }}
          className={`py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
            generationMode === 'catalog9_12'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#111722]'
          }`}
        >
          <Library className={`w-4 h-4 shrink-0 ${generationMode === 'catalog9_12' ? 'text-slate-950' : 'text-sky-600 dark:text-sky-400'}`} />
          <span>Class 9–12 Catalogue</span>
          <span className="hidden lg:inline text-[11px] font-mono opacity-80">
            {seniorCatalogue?.metadata?.includedBookCount || 106} Books
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setGenerationMode('custom');
            setValidationError(null);
          }}
          className={`py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
            generationMode === 'custom'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#111722]'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span>Custom Sources &amp; Notes</span>
          <span className="hidden lg:inline text-[11px] font-mono opacity-80">OCR, PDF, Web</span>
        </button>
      </div>

      {/* Validation Banner */}
      {validationError && (
        <div className="mb-6 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="text-xs sm:text-sm font-medium break-words">{validationError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CopyErrorButton compact errorText={validationError} />
            <button
              type="button"
              onClick={() => setValidationError(null)}
              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left 2 Columns */}
        <div key={generationMode} className="lg:col-span-2 space-y-5 anim-tab-content">

          {/* MODE 1: NCERT SYLLABUS */}
          {generationMode === 'syllabus' && (
            <>
              {/* STEP 1: Grade Level / Class */}
              <div className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] shadow-sm dark:shadow-none">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <span className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums transition-colors ${selectedClass ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40' : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'}`}>
                      01
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">Grade / Class Level</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">Choose your class for NCERT curriculum content</p>
                    </div>
                  </div>
                  {selectedClass && (
                    <span className="anim-slide-down text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> {selectedClass}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 stagger-children">
                  {availableClasses.map((cls) => {
                    const isSelected = selectedClass === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => handleClassChange(cls)}
                        className={`p-2.5 rounded-lg border text-center font-bold text-xs transition-all cursor-pointer ${
                          isSelected
                            ? 'anim-option-selected bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* STEP 2: Subject Selection */}
              <div className={`p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] shadow-sm dark:shadow-none transition-opacity ${!selectedClass ? 'opacity-60' : ''}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <span className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums ${selectedSubject ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40' : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'}`}>
                      02
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">Subject</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">Choose the subject for {selectedClass || 'your class'}</p>
                    </div>
                  </div>
                  {selectedSubject && (
                    <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> {selectedSubject}
                    </span>
                  )}
                </div>

                {!selectedClass ? (
                  <p className="text-xs text-slate-500 font-mono">Select a Grade Level in Step 01 first.</p>
                ) : availableSubjects.length === 0 ? (
                  <p className="text-xs text-slate-500 font-mono">No subjects cataloged for {selectedClass}.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {availableSubjects.map((subj) => {
                      const isSelected = selectedSubject === subj;
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => handleSubjectChange(subj)}
                          className={`p-3 rounded-lg border text-left font-bold text-xs transition-colors cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-emerald-500/15 border-emerald-500 text-slate-900 dark:text-white'
                              : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <span>{subj}</span>
                          {isSelected && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* STEP 3: Chapter / Topic Selection */}
              <div className={`p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] shadow-sm dark:shadow-none transition-opacity ${!selectedSubject ? 'opacity-60' : ''}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3">
                    <span className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums ${selectedTopics.length > 0 ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40' : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'}`}>
                      03
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">Chapters &amp; Topics</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">Select one or more chapters to cover</p>
                    </div>
                  </div>
                  {selectedTopics.length > 0 && (
                    <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 tabular-nums">
                      <Check className="w-3.5 h-3.5" /> {selectedTopics.length} Selected
                    </span>
                  )}
                </div>

                {!selectedSubject ? (
                  <p className="text-xs text-slate-500 font-mono">Select a Subject in Step 02 first.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={topicSearch}
                          onChange={(e) => setTopicSearch(e.target.value)}
                          placeholder="Filter syllabus chapters..."
                          className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={handleDeselectAll}
                        className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                      >
                        Clear
                      </button>
                    </div>

                    <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                      {filteredTopics.map((topic) => {
                        const isSelected = selectedTopics.includes(topic);
                        return (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => toggleTopic(topic)}
                            className={`w-full p-2.5 rounded-lg border text-left text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white font-medium'
                                : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <span className="truncate">{topic}</span>
                            <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              isSelected ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-slate-300 dark:border-slate-700'
                            }`}>
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* MODE 1B: CLASS 9 TO 12 VERIFIED CATALOGUE */}
          {generationMode === 'catalog9_12' && (
            <>
              {catalogLoading && !seniorCatalogue ? (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] text-center space-y-2 shadow-sm dark:shadow-none">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-sky-600 dark:text-sky-400 mx-auto">
                    <Library className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white font-display">
                    Loading Class 9–12 Syllabus Catalogue...
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                    Preparing textbooks and chapter entries across Classes 9 to 12.
                  </p>
                </div>
              ) : catalogError && !seniorCatalogue ? (
                <div className="p-5 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                        Could Not Load Class 9–12 Syllabus Catalogue
                      </h3>
                      <p className="text-xs text-rose-600 dark:text-rose-200/80">{catalogError}</p>
                    </div>
                    <CopyErrorButton compact errorText={catalogError} />
                  </div>
                  <button
                    type="button"
                    onClick={loadSeniorCatalogue}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Loading</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* STEP 1: Class (9–12) */}
                  <div className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] space-y-4 shadow-sm dark:shadow-none">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums transition-colors ${
                            catalogClass !== null
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                              : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          01
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                            Class Level (9–12 Catalogue)
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            Selected subjects catalogue: Maths, SST, Science, Hindi, English, IT &amp; Grammar
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCatalogScopeInfo((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 cursor-pointer transition-colors"
                        >
                          <Info className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                          <span>{showCatalogScopeInfo ? 'Hide Notes' : 'Scope & Notes'}</span>
                        </button>
                        {catalogClass !== null && (
                          <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Class {catalogClass}
                          </span>
                        )}
                      </div>
                    </div>

                    {showCatalogScopeInfo && seniorCatalogue && (
                      <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-cyan-500/30 dark:border-cyan-500/25 space-y-2 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                        <div className="font-mono font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wider">
                          {seniorCatalogue.metadata.title} &middot; {seniorCatalogue.metadata.includedBookCount} Books &middot; {seniorCatalogue.metadata.chapterSlotCount} Chapters
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400">
                          {seniorCatalogue.metadata.importantLimitations.map((lim, i) => (
                            <li key={i}>{lim}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {catalogClasses.map((clsNum) => {
                        const isSelected = catalogClass === clsNum;
                        const clsBooks = seniorCatalogue?.books.filter((b) => b.class === clsNum) || [];
                        const clsChapters = clsBooks.reduce(
                          (sum, b) => sum + (b.chapters?.length || b.chapterCount || 0),
                          0
                        );
                        return (
                          <button
                            key={clsNum}
                            type="button"
                            onClick={() => handleCatalogClassChange(clsNum)}
                            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="text-xs font-bold font-display">Class {clsNum}</div>
                            <div
                              className={`text-[10px] font-mono mt-0.5 tabular-nums ${
                                isSelected ? 'text-slate-900/80 font-semibold' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {clsBooks.length} books &middot; {clsChapters} ch
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* STEP 2: Subject & Textbook */}
                  <div className={`p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] shadow-sm dark:shadow-none transition-opacity ${catalogClass === null ? 'opacity-60' : ''}`}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums ${
                            catalogSubject
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                              : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          02
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                            Subject &amp; Textbook
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            Choose a subject and textbook for {catalogClass !== null ? `Class ${catalogClass}` : 'your class'}
                          </p>
                        </div>
                      </div>
                      {catalogSubject && (
                        <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> {catalogSubject}
                        </span>
                      )}
                    </div>

                    {catalogClass === null ? (
                      <p className="text-xs text-slate-500 font-mono">
                        Select a Class Level in Step 01 first.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {catalogSubjectsForClass.map((subj) => {
                            const isSelected = catalogSubject === subj;
                            const isGrammar = subj === 'Hindi Grammar' || subj === 'English Grammar';
                            const bookCount = isGrammar
                              ? 0
                              : catalogBooksForClass.filter((b) => b.subject === subj).length;
                            return (
                              <button
                                key={subj}
                                type="button"
                                onClick={() => handleCatalogSubjectChange(subj)}
                                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  isSelected
                                    ? 'bg-emerald-500/15 border-emerald-500 text-slate-900 dark:text-white'
                                    : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">{subj}</div>
                                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                    {isGrammar ? 'Integrated' : `${bookCount} ${bookCount === 1 ? 'book' : 'books'}`}
                                  </div>
                                </div>
                                {isSelected && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>

                        {/* Integrated Grammar note */}
                        {isCatalogGrammarSubject && seniorCatalogue?.subjectNotes && (
                          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-teal-500/30 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5 leading-relaxed">
                            <Info className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                            <span>
                              {seniorCatalogue.subjectNotes[0]?.note ||
                                'Grammar is integrated into language curricula and textbook exercises rather than published as standalone NCERT textbooks.'}
                            </span>
                          </div>
                        )}

                        {/* Textbook Picker */}
                        {catalogSubject && !isCatalogGrammarSubject && catalogBooksForSubject.length > 0 && (
                          <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
                            <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                              Select Textbook ({catalogBooksForSubject.length})
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {catalogBooksForSubject.map((book, bIdx) => {
                                const isBookSelected = bIdx === catalogBookIndex;
                                return (
                                  <button
                                    key={`${book.bookTitle}-${bIdx}`}
                                    type="button"
                                    onClick={() => handleCatalogBookChange(bIdx)}
                                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                                      isBookSelected
                                        ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
                                        : 'bg-slate-50 dark:bg-[#07090E] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                                    }`}
                                  >
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                                        {book.sourceSubject && book.sourceSubject !== book.subject && (
                                          <span className="px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-300">
                                            {book.sourceSubject}
                                          </span>
                                        )}
                                        {book.course && (
                                          <span className="px-1.5 py-0.5 rounded bg-teal-500/10 border border-teal-500/30 text-teal-700 dark:text-teal-300">
                                            {book.course}
                                          </span>
                                        )}
                                        {book.academicYearPrinted && (
                                          <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
                                            Ed. {book.academicYearPrinted}
                                          </span>
                                        )}
                                        {book.bookCode && (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase">
                                            {book.bookCode}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-xs font-bold leading-snug">{book.bookTitle}</div>
                                    </div>

                                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                      <span>{book.chapters.length} Chapters</span>
                                      {book.bookUrl && (
                                        <a
                                          href={book.bookUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          onClick={(e) => e.stopPropagation()}
                                          className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
                                        >
                                          <span>NCERT Link</span>
                                          <ExternalLink className="w-2.5 h-2.5" />
                                        </a>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>

                            {activeCatalogBook?.notes && (
                              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-cyan-500/30 dark:border-cyan-500/25 text-[11px] text-slate-700 dark:text-slate-300 flex items-start gap-2 leading-relaxed">
                                <Info className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                                <span>{activeCatalogBook.notes}</span>
                              </div>
                            )}

                            {catalogSubject === 'Hindi' &&
                              (catalogClass === 11 || catalogClass === 12) &&
                              seniorCatalogue?.coverageGaps && (
                                <div className="p-2.5 rounded-lg bg-amber-500/10 dark:bg-amber-500/5 border border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200/90 flex items-start gap-2 leading-relaxed">
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                  <span>
                                    Hindi Core textbooks are included above. Class {catalogClass} Hindi Elective (Antra / Antral) remains a separate course and is not mixed into Core.
                                  </span>
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* STEP 3: Chapters & Topics */}
                  <div
                    className={`p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] shadow-sm dark:shadow-none transition-opacity ${
                      !catalogSubject || (!isCatalogGrammarSubject && !activeCatalogBook) ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums ${
                            catalogTopics.length > 0
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                              : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          03
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                            Chapters &amp; Topics
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {activeCatalogBook
                              ? `Select chapters from ${activeCatalogBook.bookTitle}`
                              : isCatalogGrammarSubject
                                ? `Select ${catalogSubject} focus areas`
                                : 'Select one or more chapters to test'}
                          </p>
                        </div>
                      </div>
                      {catalogTopics.length > 0 && (
                        <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 tabular-nums">
                          <Check className="w-3.5 h-3.5" /> {catalogTopics.length} Selected
                        </span>
                      )}
                    </div>

                    {!catalogSubject || (!isCatalogGrammarSubject && !activeCatalogBook) ? (
                      <p className="text-xs text-slate-500 font-mono">
                        Select a Subject and Textbook in Step 02 first.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={catalogTopicSearch}
                              onChange={(e) => setCatalogTopicSearch(e.target.value)}
                              placeholder="Filter catalogue chapters..."
                              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleCatalogSelectAll}
                            className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                          >
                            Select All
                          </button>
                          <button
                            type="button"
                            onClick={handleCatalogDeselectAll}
                            className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                          >
                            Clear
                          </button>
                        </div>

                        <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                          {filteredCatalogItems.length === 0 ? (
                            <p className="text-xs text-slate-500 font-mono py-4 text-center">
                              No chapters matched &ldquo;{catalogTopicSearch}&rdquo;.
                            </p>
                          ) : (
                            filteredCatalogItems.map((item) => {
                              const isSelected = catalogTopics.includes(item.topic);
                              return (
                                <div
                                  key={item.topic}
                                  onClick={() => toggleCatalogTopic(item.topic)}
                                  className={`w-full p-2.5 rounded-lg border text-left text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                    isSelected
                                      ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white font-medium'
                                      : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    {item.partLabel && (
                                      <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-sky-700 dark:text-sky-300 font-mono text-[10px] shrink-0">
                                        {item.partLabel}
                                      </span>
                                    )}
                                    {item.section && (
                                      <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-teal-700 dark:text-teal-300 font-mono text-[10px] shrink-0">
                                        {item.section}
                                      </span>
                                    )}
                                    <span className="truncate">{item.topic}</span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {item.pdfUrl && (
                                      <a
                                        href={item.pdfUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-[10px] font-mono text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
                                        title="Open chapter PDF"
                                      >
                                        <FileText className="w-3 h-3" />
                                        <span>PDF</span>
                                      </a>
                                    )}
                                    <div
                                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                        isSelected ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-slate-300 dark:border-slate-700'
                                      }`}
                                    >
                                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                    </div>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {/* MODE 2: CUSTOM SOURCES */}
          {generationMode === 'custom' && (
            <div className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] space-y-4 shadow-sm dark:shadow-none">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40">
                    01
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">Study Material &amp; Notes Source</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Upload notes photos, PDFs, webpages, or paste study text</p>
                  </div>
                </div>
                {hasCustomSourceInput && (
                  <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Linked
                  </span>
                )}
              </div>

              <CustomSourceUploader
                data={customSourceData}
                onChange={setCustomSourceData}
                maintenanceConfig={maintenanceConfig}
                onFeatureBlocked={onFeatureBlocked}
                isAdminUnlocked={isAdminUnlocked}
                user={user}
              />
            </div>
          )}

          {/* COMMON: ASSESSMENT FOCUS & PREFERENCES */}
          <div className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] space-y-3 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
                    <span>Assessment Focus &amp; Preferences</span>
                    <span className="text-[10px] font-mono font-semibold text-slate-500 uppercase">
                      Optional
                    </span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Specify preferred topic weightage, formula focus, or question style</p>
                </div>
              </div>

              {customInstructions && (
                <button
                  type="button"
                  onClick={() => setCustomInstructions('')}
                  className="text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <textarea
                rows={3}
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="Optional focus guidance (e.g., emphasize numerical calculations, assertion-reasoning items, or conceptual applications)..."
                className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none focus:border-amber-500 transition-colors leading-relaxed"
              />
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-[11px] flex items-start gap-2.5 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-800 dark:text-slate-200">Syllabus Guardrail: </span>
                  <span>
                    Preferences adjust topic emphasis only. Four-option formatting, objective grading, and curriculum accuracy remain enforced.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* TEST CONDITIONS: DIFFICULTY, QUANTITY, FORMAT, TIMER */}
          <div className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] space-y-6 shadow-sm dark:shadow-none">

            {/* Difficulty Level */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums ${strength ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40' : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'}`}>
                    {generationMode === 'custom' ? '02' : '04'}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">Difficulty Level</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Calibrate problem complexity and reasoning depth</p>
                  </div>
                </div>
                {strength && (
                  <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> {strength}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {STRENGTHS.map((lvl) => {
                  const isSelected = strength === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setStrength(lvl as any)}
                      className={`p-3 rounded-lg border text-center font-bold text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? lvl === 'Easy'
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : lvl === 'Medium'
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-rose-500 text-white border-rose-400'
                          : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Number of Questions */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums ${quantity ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40' : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'}`}>
                    {generationMode === 'custom' ? '03' : '05'}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">Number of Questions</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Select your assessment batch size</p>
                  </div>
                </div>
                {quantity && (
                  <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 tabular-nums">
                    <Check className="w-3.5 h-3.5" /> {quantity} Questions
                  </span>
                )}
              </div>

              <div className="grid grid-cols-5 gap-2">
                {quantityOptions.map((qty) => {
                  const isSelected = quantity === qty;
                  return (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setQuantity(qty)}
                      className={`p-3 rounded-lg border text-center font-mono font-bold text-xs tabular-nums transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {qty} Qs
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question Format */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 tabular-nums">
                    {generationMode === 'custom' ? '04' : '06'}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">Question Format</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Choose single choice, multiple choice, or mixed format</p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> {questionType === 'single' ? 'Single' : questionType === 'multiple' ? 'Multiple' : 'Mixed'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {questionTypeOptions.map((opt) => {
                  const isSelected = questionType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setQuestionType(opt.value)}
                      className={`p-3.5 rounded-lg border text-left text-xs transition-colors cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
                          : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-900 dark:text-white text-xs">{opt.title}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                      </div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Timer Mode */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center border tabular-nums ${timeLimitMinutes !== null ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40' : 'bg-slate-100 dark:bg-[#111722] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'}`}>
                    {generationMode === 'custom' ? '05' : '07'}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">Time Allocation</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Self-paced practice or timed exam countdown</p>
                  </div>
                </div>
                {timeLimitMinutes !== null && (
                  <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 tabular-nums">
                    <Check className="w-3.5 h-3.5" /> {timeLimitMinutes === 0 ? 'Untimed' : `${timeLimitMinutes} Mins`}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {timeLimitOptions.map((opt) => {
                  const isSelected = timeLimitMinutes === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTimeLimitMinutes(opt.value)}
                      className={`p-3 rounded-lg border text-left text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500 text-slate-900 dark:text-white'
                          : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Clock className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`} />
                        <span>{opt.label}</span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Internet Image Questions Toggle */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800/80">
              <button
                type="button"
                role="switch"
                aria-checked={includeWebImages}
                onClick={() => setIncludeWebImages((prev) => !prev)}
                className={`w-full p-4 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-4 ${
                  includeWebImages
                    ? 'bg-emerald-500/10 border-emerald-500/50 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                      includeWebImages
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                        : 'bg-white dark:bg-[#07090E] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900 dark:text-white font-display">
                        Include Internet Image Questions
                      </span>
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                          includeWebImages
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {includeWebImages ? 'On' : 'Off'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Finds verified educational images online first and writes 1–2 questions directly from those images (remaining items stay text-only).
                    </p>
                  </div>
                </div>

                <div
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                    includeWebImages ? 'bg-emerald-500 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </div>
              </button>
            </div>

          </div>

        </div>

        {/* Right 1 Column: Live Summary & Launch Action */}
        <div className="lg:col-span-1 space-y-6">

          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] sticky top-20 space-y-5 shadow-sm dark:shadow-none">

            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Configuration Summary
                </span>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {completedSteps}/{totalSteps} Ready
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white font-display mt-1.5">
                {generationMode === 'custom'
                  ? (customSourceData.sourceTitle || 'Custom Material Assessment')
                  : generationMode === 'catalog9_12'
                    ? (catalogClass !== null && catalogSubject
                        ? `Class ${catalogClass} ${catalogSubject}`
                        : 'Class 9–12 Catalogue')
                    : (selectedClass && selectedSubject ? `${selectedClass} ${selectedSubject}` : 'Configure Your Quiz')}
              </h2>
            </div>

            <div className="space-y-2.5 text-xs">
              {generationMode === 'syllabus' ? (
                <>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="text-slate-600 dark:text-slate-400">Class Level</span>
                    <span className={selectedClass ? 'text-slate-900 dark:text-slate-200 font-semibold font-mono' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                      {selectedClass || 'Unselected'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="text-slate-600 dark:text-slate-400">Subject</span>
                    <span className={selectedSubject ? 'text-slate-900 dark:text-slate-200 font-semibold' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                      {selectedSubject || 'Unselected'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="text-slate-600 dark:text-slate-400">Chapters</span>
                    <span className={selectedTopics.length > 0 ? 'text-emerald-700 dark:text-emerald-400 font-semibold font-mono tabular-nums' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                      {selectedTopics.length > 0 ? `${selectedTopics.length} Selected` : 'None'}
                    </span>
                  </div>
                </>
              ) : generationMode === 'catalog9_12' ? (
                <>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="text-slate-600 dark:text-slate-400">Class Level</span>
                    <span className={catalogClass !== null ? 'text-slate-900 dark:text-slate-200 font-semibold font-mono' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                      {catalogClass !== null ? `Class ${catalogClass}` : 'Unselected'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60 gap-2">
                    <span className="text-slate-600 dark:text-slate-400 shrink-0">Subject</span>
                    <span className={catalogSubject ? 'text-slate-900 dark:text-slate-200 font-semibold truncate text-right' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                      {catalogSubject || 'Unselected'}
                    </span>
                  </div>

                  {!isCatalogGrammarSubject && activeCatalogBook && (
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60 gap-2">
                      <span className="text-slate-600 dark:text-slate-400 shrink-0">Textbook</span>
                      <span className="text-sky-700 dark:text-sky-300 font-medium truncate text-right">
                        {activeCatalogBook.bookTitle}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="text-slate-600 dark:text-slate-400">Chapters</span>
                    <span className={catalogTopics.length > 0 ? 'text-emerald-700 dark:text-emerald-400 font-semibold font-mono tabular-nums' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                      {catalogTopics.length > 0 ? `${catalogTopics.length} Selected` : 'None'}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="text-slate-600 dark:text-slate-400">Source Type</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold font-mono">
                      {customSourceData.sourceType === 'notes' ? 'Notes OCR' : customSourceData.sourceType === 'pdf' ? 'Document / PDF' : customSourceData.sourceType === 'webpage' ? 'Webpage Link' : 'Pasted Notes'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="text-slate-600 dark:text-slate-400">Extracted Text</span>
                    <span className={customSourceData.sourceContent.trim() || customSourceData.sourceFileBase64 ? 'text-emerald-700 dark:text-emerald-400 font-semibold font-mono tabular-nums' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                      {customSourceData.sourceContent.trim() ? `${customSourceData.sourceContent.trim().split(/\s+/).filter(Boolean).length} Words` : customSourceData.sourceFileBase64 ? 'Attached' : 'Empty'}
                    </span>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                <span className="text-slate-600 dark:text-slate-400">Difficulty</span>
                <span className={strength ? 'text-amber-600 dark:text-amber-400 font-semibold font-mono' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                  {strength || 'Unselected'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                <span className="text-slate-600 dark:text-slate-400">Question Count</span>
                <span className={quantity ? 'text-sky-700 dark:text-sky-400 font-semibold font-mono tabular-nums' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                  {quantity ? `${quantity} Questions` : 'Unselected'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                <span className="text-slate-600 dark:text-slate-400">Format</span>
                <span className="text-teal-700 dark:text-teal-400 font-semibold font-mono">
                  {questionType === 'single' ? 'Single Choice' : questionType === 'multiple' ? 'Multiple Choice' : 'Mixed (Both)'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                <span className="text-slate-600 dark:text-slate-400">Visual Questions</span>
                <span className={includeWebImages ? 'text-emerald-700 dark:text-emerald-400 font-semibold font-mono' : 'text-slate-500 dark:text-slate-400 font-mono'}>
                  {includeWebImages ? 'Web-First On' : 'Text Only'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                <span className="text-slate-600 dark:text-slate-400">Time Limit</span>
                <span className={timeLimitMinutes !== null ? 'text-emerald-700 dark:text-emerald-400 font-semibold font-mono tabular-nums' : 'text-slate-400 dark:text-slate-600 font-mono'}>
                  {timeLimitMinutes === null ? 'Unselected' : timeLimitMinutes === 0 ? 'Untimed' : `${timeLimitMinutes} Mins`}
                </span>
              </div>

              {customInstructions && (
                <div className="py-1.5">
                  <span className="text-slate-600 dark:text-slate-400 block mb-1">Focus Note</span>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono bg-slate-50 dark:bg-[#07090E] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 line-clamp-2">
                    &ldquo;{customInstructions}&rdquo;
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="submit"
                disabled={isAutoFetching}
                className={`w-full py-3.5 px-5 rounded-lg font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isAutoFetching
                    ? 'bg-emerald-600 text-slate-950 opacity-90 cursor-wait'
                    : isFormComplete
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-slate-100 dark:bg-[#111722] border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <span>
                  {isAutoFetching
                    ? 'Extracting Study Material...'
                    : isFormComplete
                    ? 'Start Assessment'
                    : 'Complete Options Above'}
                </span>
                {!isAutoFetching && <ArrowRight className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setIsReminderModalOpen(true)}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-50 dark:bg-[#07090E] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                <span>Share Quiz Reminder</span>
              </button>
            </div>

          </div>

        </div>

      </form>

      {isReminderModalOpen && (
        <ShareReminderModal
          quizTitle={
            generationMode === 'custom'
              ? customSourceData.sourceTitle?.trim() || 'Custom Study Material'
              : generationMode === 'catalog9_12'
                ? [catalogClass !== null ? `Class ${catalogClass}` : '', catalogSubject || ''].filter(Boolean).join(' ') || 'Class 9–12 Assessment'
                : [selectedClass?.trim(), selectedSubject?.trim()].filter(Boolean).join(' ') || 'NCERT Assessment'
          }
          config={{
            class:
              generationMode === 'catalog9_12'
                ? (catalogClass !== null ? `Class ${catalogClass}` : 'Class 9–12')
                : (selectedClass?.trim() || 'NCERT'),
            subject:
              generationMode === 'catalog9_12'
                ? (catalogSubject || 'Class 9–12 Catalogue')
                : (selectedSubject?.trim() || (generationMode === 'custom' ? 'Custom Study Notes' : 'General')),
            topics:
              generationMode === 'custom'
                ? [customSourceData.sourceTitle?.trim() || 'Custom Material']
                : generationMode === 'catalog9_12'
                  ? (catalogTopics.length > 0 ? catalogTopics : ['Class 9–12 Catalogue Chapters'])
                  : selectedTopics.length > 0
                    ? selectedTopics
                    : ['NCERT Chapters'],
            quantity: quantity || 10,
            strength: strength || 'Medium',
            timeLimitMinutes: timeLimitMinutes !== null ? timeLimitMinutes : undefined,
          }}
          onClose={() => setIsReminderModalOpen(false)}
        />
      )}

    </div>
  );
};
