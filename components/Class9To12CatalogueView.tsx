import React, { useState, useEffect, useMemo } from 'react';
import { QuizConfig } from '../types';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CheckSquare,
  ExternalLink,
  FileText,
  Info,
  Layers,
  Library,
  Play,
  RefreshCw,
  Search,
  Square,
  AlertTriangle,
  X,
} from 'lucide-react';
import { CopyErrorButton } from './CopyErrorButton';
import { triggerHaptic } from '../services/haptics';
import {
  SeniorCatalogueData,
  CatalogueBook,
  CatalogueChapter,
  getCachedSeniorCatalogue,
  fetchSeniorCatalogue,
  subscribeToSeniorCatalogue,
  formatCatalogueStatusLabel as formatStatusLabel,
  getCatalogueBookPartLabel as getBookPartLabel,
} from '../services/seniorCatalogue';

interface Class9To12CatalogueViewProps {
  onStartChapterQuiz: (config: QuizConfig) => void;
  onOpenGeneralCurriculum?: () => void;
  onBackHome?: () => void;
  backLabel?: string;
}

export const Class9To12CatalogueView: React.FC<Class9To12CatalogueViewProps> = ({
  onStartChapterQuiz,
  onOpenGeneralCurriculum,
  onBackHome,
  backLabel,
}) => {
  const [catalogue, setCatalogue] = useState<SeniorCatalogueData | null>(() =>
    getCachedSeniorCatalogue()
  );
  const [loading, setLoading] = useState<boolean>(!catalogue);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedClass, setSelectedClass] = useState<number>(10);
  const [selectedSubject, setSelectedSubject] = useState<string>('Mathematics');
  const [selectedBookIndex, setSelectedBookIndex] = useState<number>(0);
  const [chapterSearch, setChapterSearch] = useState<string>('');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [showNotesPanel, setShowNotesPanel] = useState<boolean>(false);

  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [quizStrength, setQuizStrength] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [quizQuantity, setQuizQuantity] = useState<number>(10);

  const loadCatalogue = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const parsed = await fetchSeniorCatalogue();
      setCatalogue(parsed);
    } catch (err: any) {
      if (!catalogue) {
        setLoadError(err?.message || 'Could not load the Class 9-12 syllabus catalogue.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsub = subscribeToSeniorCatalogue((updated) => {
      setCatalogue(updated);
    });
    loadCatalogue();
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const classList = useMemo(() => {
    if (catalogue?.metadata?.classesIncluded?.length) {
      return catalogue.metadata.classesIncluded;
    }
    return [9, 10, 11, 12];
  }, [catalogue]);

  const booksForClass = useMemo(() => {
    if (!catalogue) return [];
    return catalogue.books.filter((b) => b.class === selectedClass);
  }, [catalogue, selectedClass]);

  const availableSubjects = useMemo(() => {
    const order = catalogue?.metadata?.requestedSubjects || [
      'Mathematics',
      'SST',
      'Science',
      'Hindi',
      'English',
      'IT',
    ];
    const present = Array.from(new Set(booksForClass.map((b) => b.subject)));
    return present.sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [booksForClass, catalogue]);

  useEffect(() => {
    if (availableSubjects.length > 0 && !availableSubjects.includes(selectedSubject)) {
      setSelectedSubject(availableSubjects[0]);
      setSelectedBookIndex(0);
      setSelectedTopics([]);
      setChapterSearch('');
    }
  }, [availableSubjects, selectedSubject]);

  const booksForSubject = useMemo(() => {
    return booksForClass.filter((b) => b.subject === selectedSubject);
  }, [booksForClass, selectedSubject]);

  useEffect(() => {
    if (selectedBookIndex >= booksForSubject.length) {
      setSelectedBookIndex(0);
    }
  }, [booksForSubject.length, selectedBookIndex]);

  const activeBook: CatalogueBook | undefined = booksForSubject[selectedBookIndex] || booksForSubject[0];

  const filteredChapters = useMemo(() => {
    if (!activeBook) return [];
    const q = chapterSearch.trim().toLowerCase();
    if (!q) return activeBook.chapters;
    return activeBook.chapters.filter((ch) => {
      const partLabel = getBookPartLabel(activeBook, ch.number) || '';
      return (
        ch.title.toLowerCase().includes(q) ||
        String(ch.number).includes(q) ||
        (ch.section || '').toLowerCase().includes(q) ||
        partLabel.toLowerCase().includes(q)
      );
    });
  }, [activeBook, chapterSearch]);

  const globalSearchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q || !catalogue) return [];
    const matches: { book: CatalogueBook; chapter: CatalogueChapter }[] = [];
    for (const book of catalogue.books) {
      const bookMatches =
        book.bookTitle.toLowerCase().includes(q) ||
        book.subject.toLowerCase().includes(q) ||
        (book.sourceSubject || '').toLowerCase().includes(q) ||
        (book.course || '').toLowerCase().includes(q);
      for (const ch of book.chapters) {
        if (
          bookMatches ||
          ch.title.toLowerCase().includes(q) ||
          (ch.section || '').toLowerCase().includes(q)
        ) {
          matches.push({ book, chapter: ch });
        }
      }
    }
    return matches.slice(0, 60);
  }, [catalogue, globalSearch]);

  const classCoverageGaps = useMemo(() => {
    if (!catalogue?.coverageGaps) return [];
    return catalogue.coverageGaps.filter((g) => g.class === selectedClass);
  }, [catalogue, selectedClass]);

  const formatChapterTopic = (book: CatalogueBook, ch: CatalogueChapter) => {
    const partLabel = getBookPartLabel(book, ch.number);
    const prefix = partLabel ? `[${partLabel}] ` : ch.section ? `[${ch.section}] ` : '';
    return `${prefix}Ch. ${ch.number}: ${ch.title}`;
  };

  const formatSubjectLabel = (book: CatalogueBook) => {
    const discipline =
      book.sourceSubject && book.sourceSubject !== book.subject
        ? `${book.subject} (${book.sourceSubject})`
        : book.subject;
    const courseTag = book.course ? ` · ${book.course}` : '';
    return `${discipline}${courseTag} — ${book.bookTitle}`;
  };

  const toggleTopicSelection = (topic: string) => {
    triggerHaptic('selection');
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((item) => item !== topic) : [...prev, topic]
    );
  };

  const handleSelectAllFiltered = () => {
    if (!activeBook) return;
    triggerHaptic('tap');
    const allFilteredTopics = filteredChapters.map((ch) => formatChapterTopic(activeBook, ch));
    setSelectedTopics((prev) => Array.from(new Set([...prev, ...allFilteredTopics])));
  };

  const handleClearSelection = () => {
    triggerHaptic('tap');
    setSelectedTopics([]);
  };

  const launchQuizForBook = (book: CatalogueBook, topics: string[]) => {
    if (topics.length === 0) return;
    triggerHaptic('navigate');
    onStartChapterQuiz({
      class: `Class ${book.class}`,
      subject: formatSubjectLabel(book),
      topics,
      strength: quizStrength,
      quantity: quizQuantity,
      syllabusYear: '2026-27',
    });
  };

  const launchGrammarQuiz = (language: 'Hindi' | 'English') => {
    triggerHaptic('navigate');
    const topics =
      language === 'Hindi'
        ? [
            'उपसर्ग और प्रत्यय (Prefixes & Suffixes)',
            'समास और अलंकार (Compounds & Figures of Speech)',
            'वाक्य-विवेचन और पद-परिचय (Sentence Analysis)',
            'मुहावरे और रचनात्मक लेखन (Idioms & Writing)',
          ]
        : [
            'Tenses, Modals and Subject-Verb Concord',
            'Reported Speech (Commands, Statements & Questions)',
            'Determiners and Clauses',
            'Integrated Editing, Omission and Gap Filling',
          ];
    onStartChapterQuiz({
      class: `Class ${selectedClass}`,
      subject: `${language} Grammar (Integrated CBSE Syllabus)`,
      topics,
      strength: quizStrength,
      quantity: quizQuantity,
      syllabusYear: '2026-27',
    });
  };

  if (loading && !catalogue) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-8 text-center space-y-3 shadow-sm dark:shadow-none">
          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mx-auto">
            <Library className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white font-display">Loading Class 9–12 Syllabus Catalogue</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono">
            Preparing textbooks and chapter entries across Classes 9 to 12...
          </p>
        </div>
      </div>
    );
  }

  if (loadError && !catalogue) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-rose-700 dark:text-rose-300">Could Not Load Class 9–12 Syllabus</h2>
              <p className="text-xs text-rose-600 dark:text-rose-200/80">{loadError}</p>
            </div>
            <CopyErrorButton compact errorText={loadError} />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadCatalogue}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-[#111722] border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel || 'Back Home'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!catalogue) return null;

  const totalBooksInClass = booksForClass.length;
  const totalChaptersInClass = booksForClass.reduce((sum, b) => sum + (b.chapters?.length || b.chapterCount || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7 pb-32">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel || 'Back to Dashboard'}</span>
              </button>
            )}
            {onOpenGeneralCurriculum && (
              <button
                type="button"
                onClick={onOpenGeneralCurriculum}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-sky-700 dark:hover:text-sky-400 text-xs font-medium transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Class 1–12 Directory</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-emerald-700 dark:text-emerald-400 uppercase tracking-wider mb-1">
            <Library className="w-3.5 h-3.5" />
            <span>Class 9–12 Selected Subjects &middot; Separate Section</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold font-display text-slate-900 dark:text-white tracking-tight">
            Class 9 to 12 NCERT Catalogue
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Official NCERT textbooks across Classes 9 to 12 with integrated grammar &amp; chapter PDFs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowNotesPanel((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              showNotesPanel
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-800 dark:text-cyan-300'
                : 'bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shadow-sm dark:shadow-none'
            }`}
          >
            <Info className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>{showNotesPanel ? 'Hide Scope & Limitations' : 'Scope, Grammar & Gap Notes'}</span>
          </button>
        </div>
      </div>

      {/* Catalogue Overview Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 shadow-sm dark:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {catalogue.metadata.academicSession}
            </div>
            <h2 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white">
              {catalogue.metadata.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Requested scope: {catalogue.metadata.requestedSubjects.join(' · ')}. Browse official NCERT books, open chapter PDFs where indexed, or launch targeted chapter quizzes.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0 tabular-nums">
            <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono uppercase block">Classes</span>
              <span className="text-base font-bold text-slate-900 dark:text-white font-mono">9 – 12</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono uppercase block">Textbooks</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono">{catalogue.metadata.includedBookCount}</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono uppercase block">Chapters</span>
              <span className="text-base font-bold text-sky-600 dark:text-sky-400 font-mono">{catalogue.metadata.chapterSlotCount}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Expandable Scope, Grammar & Coverage Gaps Panel */}
      {showNotesPanel && (
        <section className="rounded-xl border border-cyan-500/30 bg-white dark:bg-[#0D1117] p-5 sm:p-6 space-y-5 anim-slide-down shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-display">
                Catalogue Notes, Integrated Grammar &amp; Elective Coverage Gaps
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowNotesPanel(false)}
              className="p-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111722] cursor-pointer"
              aria-label="Close syllabus notes"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-mono font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wider">
                Catalogue Scope &amp; Edition Notes
              </div>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed list-disc pl-4">
                {catalogue.metadata.importantLimitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              {catalogue.subjectNotes && catalogue.subjectNotes.length > 0 && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                    Hindi Grammar &amp; English Grammar (Integrated)
                  </div>
                  {catalogue.subjectNotes.map((sn, idx) => (
                    <p key={idx} className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {sn.note}
                    </p>
                  ))}
                </div>
              )}

              {catalogue.coverageGaps && catalogue.coverageGaps.length > 0 && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-amber-500/30 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Coverage Gaps (Hindi Elective Classes 11–12)</span>
                  </div>
                  <div className="space-y-2.5">
                    {catalogue.coverageGaps.map((gap, idx) => (
                      <div key={idx} className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          Class {gap.class} &middot; {gap.subject} ({formatStatusLabel(gap.status)})
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{gap.note}</p>
                        {gap.identifiedBooks && gap.identifiedBooks.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {gap.identifiedBooks.map((ib, bIdx) => (
                              <a
                                key={bIdx}
                                href={ib.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-[#111722] border border-slate-200 dark:border-slate-800 hover:border-amber-500/40 text-amber-700 dark:text-amber-300 text-[11px] font-mono"
                              >
                                <span>{ib.title}</span>
                                {ib.code && <span className="text-slate-500">({ib.code})</span>}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Global Search Across All Class 9-12 Books */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={globalSearch}
          onChange={(e) => setGlobalSearch(e.target.value)}
          placeholder="Search any chapter, textbook, course, or subject across Classes 9–12 (e.g. Ganita Manjari, Optics, Macros, Kshitij, Democracy)..."
          className="w-full pl-10 pr-10 py-3 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors shadow-sm dark:shadow-none"
        />
        {globalSearch && (
          <button
            type="button"
            onClick={() => setGlobalSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Clear global search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Global Search Results View OR Structured Class -> Subject -> Book -> Chapter Explorer */}
      {globalSearch.trim() ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white font-display">
              Search Results Across Classes 9–12 ({globalSearchMatches.length}
              {globalSearchMatches.length >= 60 ? '+' : ''})
            </h3>
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              className="text-xs font-mono text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
            >
              Return to Class Browser
            </button>
          </div>

          {globalSearchMatches.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No Class 9–12 chapters or textbooks matched &ldquo;{globalSearch}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {globalSearchMatches.map(({ book, chapter }, idx) => (
                <div
                  key={`${book.class}-${book.bookTitle}-${chapter.number}-${idx}`}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] hover:border-slate-300 dark:hover:border-slate-700 flex flex-col justify-between gap-3 shadow-sm dark:shadow-none"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold uppercase">
                        Class {book.class} &middot; {book.sourceSubject || book.subject}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">Ch. {chapter.number}</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{chapter.title}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      {book.bookTitle}
                      {book.course ? ` · ${book.course}` : ''}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    {chapter.pdfUrl ? (
                      <a
                        href={chapter.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>NCERT PDF</span>
                      </a>
                    ) : (
                      <span className="text-[11px] font-mono text-slate-500">
                        {formatStatusLabel(chapter.titleStatus)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => launchQuizForBook(book, [formatChapterTopic(book, chapter)])}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <span>Quiz</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Class Tabs (9 - 12) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
              <span className="uppercase tracking-wider font-semibold">Select Class (9–12):</span>
              <span className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                Class {selectedClass}: {totalBooksInClass} books &middot; {totalChaptersInClass} chapters
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {classList.map((clsNum) => {
                const clsBooks = catalogue.books.filter((b) => b.class === clsNum);
                const clsChapterCount = clsBooks.reduce(
                  (sum, b) => sum + (b.chapters?.length || b.chapterCount || 0),
                  0
                );
                const isSelected = selectedClass === clsNum;
                return (
                  <button
                    key={clsNum}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setSelectedClass(clsNum);
                      setSelectedBookIndex(0);
                      setSelectedTopics([]);
                      setChapterSearch('');
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-white dark:bg-[#0D1117] hover:bg-slate-50 dark:hover:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-200 shadow-sm dark:shadow-none'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm sm:text-base font-extrabold font-display">
                        Class {clsNum}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-bold tabular-nums ${
                          isSelected ? 'text-slate-900' : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {clsBooks.length} Books
                      </span>
                    </div>
                    <div
                      className={`text-[11px] font-mono mt-1 tabular-nums ${
                        isSelected ? 'text-slate-900/80' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {clsChapterCount} Verified Chapters
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Main Grid: Subject Sidebar + Books & Chapters */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
            {/* Left Sidebar: Subjects + Quiz Controls */}
            <aside className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 space-y-2.5 shadow-sm dark:shadow-none">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Subjects ({availableSubjects.length})
                  </span>
                </div>

                <div className="space-y-1.5">
                  {availableSubjects.map((subj) => {
                    const subjBooks = booksForClass.filter((b) => b.subject === subj);
                    const subjChapters = subjBooks.reduce(
                      (sum, b) => sum + (b.chapters?.length || b.chapterCount || 0),
                      0
                    );
                    const isSelected = selectedSubject === subj;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setSelectedSubject(subj);
                          setSelectedBookIndex(0);
                          setSelectedTopics([]);
                          setChapterSearch('');
                        }}
                        className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-950 dark:text-white font-bold'
                            : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{subj}</div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {subjBooks.length} {subjBooks.length === 1 ? 'book' : 'books'} &middot; {subjChapters} ch
                          </div>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold tabular-nums shrink-0 ${
                            isSelected
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {subjChapters}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Integrated Grammar Quick Practice Box */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 space-y-3 shadow-sm dark:shadow-none">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>Integrated Language Grammar</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Hindi Grammar &amp; English Grammar are integrated directly into the Class {selectedClass} language curriculum rather than published as standalone NCERT textbooks.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => launchGrammarQuiz('Hindi')}
                    className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#111722] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 text-xs font-semibold text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer text-center"
                  >
                    Hindi Grammar
                  </button>
                  <button
                    type="button"
                    onClick={() => launchGrammarQuiz('English')}
                    className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#111722] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 text-xs font-semibold text-sky-700 dark:text-sky-400 transition-colors cursor-pointer text-center"
                  >
                    English Grammar
                  </button>
                </div>
              </div>

              {/* Quick Quiz Settings */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 space-y-3 shadow-sm dark:shadow-none">
                <div className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Quiz Parameters
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono block">Difficulty</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Easy', 'Medium', 'Hard'] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setQuizStrength(level)}
                        className={`py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                          quizStrength === level
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold'
                            : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono block">Questions</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[5, 10, 15, 20].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setQuizQuantity(qty)}
                        className={`py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer tabular-nums ${
                          quizQuantity === qty
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold'
                            : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {qty}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Class 11/12 Hindi Elective Gap Callout */}
              {classCoverageGaps.length > 0 && selectedSubject === 'Hindi' && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400 uppercase">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Hindi Elective Note</span>
                  </div>
                  {classCoverageGaps.map((gap, i) => (
                    <div key={i} className="space-y-2 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                      <p>{gap.note}</p>
                      {gap.identifiedBooks && (
                        <div className="flex flex-wrap gap-1.5">
                          {gap.identifiedBooks.map((ib, j) => (
                            <a
                              key={j}
                              href={ib.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 text-amber-700 dark:text-amber-300 hover:border-amber-500/40 font-mono text-[10px]"
                            >
                              <span>{ib.title}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </aside>

            {/* Right 3 Columns: Books for Subject + Chapters */}
            <div className="lg:col-span-3 space-y-5">
              {/* Books Selector Grid */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Textbooks in Class {selectedClass} &middot; {selectedSubject} ({booksForSubject.length})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {booksForSubject.map((book, bIdx) => {
                    const isSelected = bIdx === selectedBookIndex;
                    return (
                      <button
                        key={`${book.bookTitle}-${book.bookCode || bIdx}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setSelectedBookIndex(bIdx);
                          setSelectedTopics([]);
                          setChapterSearch('');
                        }}
                        className={`p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-emerald-500/10 dark:bg-[#111722] border-emerald-500 text-slate-900 dark:text-white'
                            : 'bg-white dark:bg-[#0D1117] hover:bg-slate-50 dark:hover:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 shadow-sm dark:shadow-none'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            {book.sourceSubject && book.sourceSubject !== book.subject && (
                              <span className="px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-semibold">
                                {book.sourceSubject}
                              </span>
                            )}
                            {book.course && (
                              <span className="px-2 py-0.5 rounded bg-teal-500/10 border border-teal-500/30 text-teal-700 dark:text-teal-300 font-semibold">
                                {book.course}
                              </span>
                            )}
                            {book.academicYearPrinted && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-semibold">
                                Ed. {book.academicYearPrinted}
                              </span>
                            )}
                            {book.bookCode ? (
                              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase">
                                {book.bookCode}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                                Official Index
                              </span>
                            )}
                          </div>

                          <h3 className={`text-sm font-bold font-display leading-snug ${isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                            {book.bookTitle}
                          </h3>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800/70">
                          <span className="tabular-nums">
                            {book.chapters.length} Chapters
                            {book.additionalReadings ? ` + ${book.additionalReadings.length} Readings` : ''}
                          </span>
                          {isSelected && (
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Active
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Book Details, Notes & Chapters */}
              {activeBook && (
                <div className="space-y-4">
                  {/* Book Metadata Banner + Notes */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-bold uppercase">
                          Class {activeBook.class} &middot; {activeBook.sourceSubject || activeBook.subject}
                          {activeBook.course ? ` · ${activeBook.course}` : ''}
                        </div>
                        <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                          {activeBook.bookTitle}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {activeBook.bookUrl && (
                          <a
                            href={activeBook.bookUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111722] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-sky-300 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Official Book Link</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            launchQuizForBook(
                              activeBook,
                              activeBook.chapters.map((c) => formatChapterTopic(activeBook, c))
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Full Book Quiz</span>
                        </button>
                      </div>
                    </div>

                    {activeBook.notes && (
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-cyan-500/25 text-xs text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2.5">
                        <Info className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                        <span>{activeBook.notes}</span>
                      </div>
                    )}
                  </div>

                  {/* Chapter Filter & Bulk Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={chapterSearch}
                        onChange={(e) => setChapterSearch(e.target.value)}
                        placeholder={`Filter chapters in ${activeBook.bookTitle}...`}
                        className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleSelectAllFiltered}
                        className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-50 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Select All ({filteredChapters.length})
                      </button>
                      {selectedTopics.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearSelection}
                          className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-50 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Chapters Grid */}
                  {filteredChapters.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No chapters matching &ldquo;{chapterSearch}&rdquo; in {activeBook.bookTitle}.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {filteredChapters.map((ch) => {
                        const topicStr = formatChapterTopic(activeBook, ch);
                        const isChecked = selectedTopics.includes(topicStr);
                        const partLabel = getBookPartLabel(activeBook, ch.number);

                        return (
                          <div
                            key={`${activeBook.bookTitle}-ch-${ch.number}-${ch.title}`}
                            className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3.5 ${
                              isChecked
                                ? 'bg-emerald-500/10 border-emerald-500/50'
                                : 'bg-white dark:bg-[#0D1117] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm dark:shadow-none'
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                                  <span className="text-emerald-700 dark:text-emerald-400 font-bold uppercase tabular-nums">
                                    Chapter {ch.number}
                                  </span>
                                  {partLabel && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-sky-700 dark:text-sky-300">
                                      {partLabel}
                                    </span>
                                  )}
                                  {ch.section && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-teal-700 dark:text-teal-300">
                                      {ch.section}
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => toggleTopicSelection(topicStr)}
                                  className="text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer p-0.5"
                                  aria-label={isChecked ? `Deselect chapter ${ch.number}` : `Select chapter ${ch.number}`}
                                >
                                  {isChecked ? (
                                    <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Square className="w-4 h-4" />
                                  )}
                                </button>
                              </div>

                              <h4
                                onClick={() => toggleTopicSelection(topicStr)}
                                className="text-sm font-bold font-display text-slate-900 dark:text-white leading-snug cursor-pointer hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                              >
                                {ch.title}
                              </h4>
                            </div>

                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {ch.pdfUrl ? (
                                  <a
                                    href={ch.pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-700 dark:text-sky-400 hover:text-sky-600 dark:hover:text-sky-300 shrink-0"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>Chapter PDF</span>
                                  </a>
                                ) : (
                                  <span className="text-[11px] font-mono text-slate-500 truncate">
                                    {formatStatusLabel(ch.titleStatus)}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => launchQuizForBook(activeBook, [topicStr])}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#111722] hover:bg-emerald-500 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 text-xs font-bold transition-colors cursor-pointer shrink-0"
                              >
                                <span>Quiz</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Additional Readings (if present, e.g. Class 9 Ganga) */}
                  {Array.isArray(activeBook.additionalReadings) && activeBook.additionalReadings.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none">
                      <div className="text-xs font-mono font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
                        Additional Readings ({activeBook.additionalReadings.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {activeBook.additionalReadings.map((reading, rIdx) => {
                          const topicStr = `${reading.section ? `[${reading.section}] ` : ''}${reading.title}`;
                          return (
                            <div
                              key={rIdx}
                              className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#07090E] flex flex-col justify-between gap-2.5"
                            >
                              <div className="space-y-1">
                                {reading.section && (
                                  <span className="text-[10px] font-mono text-teal-700 dark:text-teal-400 block">
                                    {reading.section}
                                  </span>
                                )}
                                <h5 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">{reading.title}</h5>
                              </div>
                              <button
                                type="button"
                                onClick={() => launchQuizForBook(activeBook, [topicStr])}
                                className="self-end inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-[#111722] hover:bg-emerald-500 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                <span>Quiz</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Floating Action Bar for Multi-Chapter Selection */}
      {selectedTopics.length > 0 && activeBook && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-3xl rounded-xl border border-emerald-500/40 bg-white dark:bg-[#0D1117] p-3.5 sm:p-4 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-mono text-[11px] tabular-nums">
                {selectedTopics.length}
              </span>
              <span className="truncate">
                {selectedTopics.length === 1 ? 'Chapter Selected' : 'Chapters Selected'} &middot; Class {activeBook.class}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono truncate">
              {activeBook.bookTitle} &middot; {quizStrength} &middot; {quizQuantity} Questions
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClearSelection}
              className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => launchQuizForBook(activeBook, selectedTopics)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Selected Quiz</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
