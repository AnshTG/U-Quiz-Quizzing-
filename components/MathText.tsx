import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import katex from 'katex';
import 'katex/dist/katex.min.css';
// Ensure katex is globally exposed before mhchem loads in all environments
if (typeof window !== 'undefined' && !(window as any).katex) {
  (window as any).katex = katex;
}
if (typeof globalThis !== 'undefined' && !(globalThis as any).katex) {
  (globalThis as any).katex = katex;
}
import 'katex/contrib/mhchem';

interface MathTextProps {
  content: string;
  className?: string;
  tone?: 'surface' | 'on-dark';
}

// Map of unicode subscripts to standard digits
const UNICODE_SUBSCRIPTS: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '-', '₍': '(', '₎': ')'
};

// Map of unicode superscripts to standard chars
const UNICODE_SUPERSCRIPTS: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁽': '(', '⁾': ')'
};

function findBalancedBrace(str: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function isLikelyChemicalEquation(str: string): boolean {
  if (!/(?:->|-->|→|\\rightarrow|⇌|<=>|\\rightleftharpoons)/.test(str)) return false;
  const englishWords = /\b(?:moves|enters|glass|light|speed|ray|the|is|and|or|then|when|which|what|statement|following|reaction|calculate|find|where|with|from|into|towards|left|right)\b/i;
  if (englishWords.test(str)) return false;
  return /[A-Z][a-z]?\d|\([A-Za-z0-9]+\)\d|\b(?:NaCl|HCl|NaOH|KOH|CaO|MgO|CO|NO|SO|H2O|MnO2|MnCl2|Cl2|O2|H2|N2)\b/.test(str);
}

/**
 * Preprocesses mathematical & chemical strings to ensure formula typography & Markdown render seamlessly
 * without leaving raw dollar signs ($), raw slashes (/Omega, /times, /right), unrendered LaTeX commands,
 * form-feed artefacts (f\f22\7 or \f\f\frac{1}{2}), geometry corruptions (anglePQR, \tangleQ),
 * broken chemical formulas (\ce{\ce{...}}), or unescaped math expressions.
 */
export function sanitizeAndFormatMath(rawContent: string): string {
  if (!rawContent) return '';

  let text = String(rawContent);

  // 1. Normalize line endings, form feeds, and tabs
  text = text.replace(/\r\n/g, '\n');
  text = text.replace(/[\u000c\x0c]/g, '');
  text = text.replace(/[\t\x09]/g, ' ');

  // 2. Normalize unicode Celsius ℃ (U+2103) & Fahrenheit ℉ (U+2109) to standard °C and °F
  text = text.replace(/\u2103/g, '°C');
  text = text.replace(/\u2109/g, '°F');

  // 3. Fix corrupt fraction expressions and /f variations (e.g. /f{a}{b}, /f 1 2, /f 22/7, f\f22\7, \f\f22\7, f\f22/7, \f\f\frac{1}{2}, f\f\frac{1}{2})
  text = text.replace(/\/frac\{([^{}]+)\}\{([^{}]+)\}/gi, '\\frac{$1}{$2}');
  text = text.replace(/\/f\{([^{}]+)\}\{([^{}]+)\}/gi, '\\frac{$1}{$2}');
  text = text.replace(/(^|[\s$(=+,-])\/f\s*\{([^{}]+)\}\s*\{([^{}]+)\}/gi, '$1\\frac{$2}{$3}');
  text = text.replace(/(^|[\s$(=+,-])\/f\s+(\d+(?:\.\d+)?)\s*[/]\s*(\d+(?:\.\d+)?)/gi, '$1\\frac{$2}{$3}');
  text = text.replace(/(^|[\s$(=+,-])\/f\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)(?![0-9.])/gi, '$1\\frac{$2}{$3}');
  text = text.replace(/(?:\\*f[\\/]+f|\\+f)\s*(\d+)\s*(?:\\+|[\/])\s*(\d+)/gi, '\\frac{$1}{$2}');
  text = text.replace(/(?:\\*f\s*\\*f|\\+f|f\\+f)\s*\\*frac\{([^{}]+)\}\{([^{}]+)\}/gi, '\\frac{$1}{$2}');
  text = text.replace(/(?:\\+f|f\\+f)\s*rac\{([^{}]+)\}\{([^{}]+)\}/gi, '\\frac{$1}{$2}');
  text = text.replace(/\\+rac\{([^{}]+)\}\{([^{}]+)\}/gi, '\\frac{$1}{$2}');
  text = text.replace(/(^|[^\\])\brac\{([^{}]+)\}\{([^{}]+)\}/g, '$1\\frac{$2}{$3}');

  // 3b. Fix forward-slash /ce expressions and spaces before brace (e.g. /ce{...}, \ce {...}, /ce H2O)
  text = text.replace(/\/ce\s*\{/gi, '\\ce{');
  text = text.replace(/\\ce\s+\{/g, '\\ce{');
  text = text.replace(/(^|[\s$({[=+,><-])\/ce\b/gi, '$1\\ce');

  // 4. Fix tab-corrupted \text or units (e.g., 100extml -> 100 ml)
  text = text.replace(/(\d+)\s*ext\s*(ml|mL|l|L|g|kg|mg|cm|mm|nm|pm|km|m|s|sec|min|h|hr|hrs|Pa|kPa|atm|bar|N|J|kJ|W|kW|V|mV|A|mA|Hz|kHz|MHz|mol|mmol|K|cal|kcal|dB|rpm|cm3|cm³|m3|m³)\b/gi, '$1 $2');
  text = text.replace(/(\d+)\s*\\?text\s*\{\s*(ml|mL|l|L|g|kg|mg|cm|mm|nm|pm|km|m|s|sec|min|h|hr|hrs|Pa|kPa|atm|bar|N|J|kJ|W|kW|V|mV|A|mA|Hz|kHz|MHz|mol|mmol|K|cal|kcal|dB|rpm|cm3|cm³|m3|m³)\s*\}/gi, '$1 $2');
  text = text.replace(/\\?text\{\s*([a-zA-Z0-9\s]+)\s*\}/g, (_m, inner) => {
    if (/^angle\s*([A-Z]{1,4})$/i.test(inner.trim())) {
      return `\\angle ${inner.trim().replace(/^angle\s*/i, '')}`;
    }
    return inner;
  });

  // 5. Fix geometry angle & triangle corruptions:
  text = text.replace(/\\+tangle\s*([A-Z]{1,4})\b/gi, '\\angle $1');
  text = text.replace(/\btangle\s*([A-Z]{1,4})\b/gi, '\\angle $1');
  text = text.replace(/\\+triagle\b/gi, '\\triangle');
  text = text.replace(/\bangle\s*([A-Z]{1,4})\b/g, '\\angle $1');
  text = text.replace(/\btriangle\s+([A-Z]{3,4})\b/gi, '\\triangle $1');

  // 6. Convert standard LaTeX delimiters \( ... \) to $ ... $ and \[ ... \] to $$ ... $$
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, '$$$$1$$$');
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$');

  // 7. Fix forward-slash LaTeX commands: /Omega, /times, /right, /rightarrow, /degree, etc.
  // Handle /right specially:
  // If followed by bracket/parenthesis/period e.g. /right), /right], /right. -> \right
  text = text.replace(/\/right(?=[)\]}.|])/g, '\\right');
  // If followed by arrow e.g. /rightarrow -> \rightarrow
  text = text.replace(/\/rightarrow\b/g, '\\rightarrow');
  // If standalone /right in math or arrow context e.g. "moves /right" or "A /right B"
  text = text.replace(/(^|[\s$({[=+,><-])\/right\b(?![)\]}.|])/g, '$1\\rightarrow');
  text = text.replace(/(^|[\s$({[=+,><-])\/left\b(?![([{|.])/g, '$1\\leftarrow');
  text = text.replace(/\/left(?=[([{|.])/g, '\\left');

  // Other forward-slash commands: /Omega, /times, /degree, /Delta, etc.
  const slashKeywords = 'Omega|omega|times|degree|Delta|delta|theta|alpha|beta|gamma|lambda|mu|pi|rho|sigma|phi|sqrt|frac|pm|approx|cdot|leq|geq|le|ge|neq|ne|infty|circ|angle|triangle|ce|text|mathrm|in|notin|cup|cap|cong|sim|parallel|perp|sum|int|oint|vec|hat|nabla|lim|to|rightleftharpoons';
  // If attached to a number or symbol e.g. "5/Omega", "10/times"
  text = text.replace(new RegExp(`(\\d+)\\/(${slashKeywords})\\b`, 'gi'), '$1 \\$2');
  // Spaced or isolated e.g. " /Omega", " /times", " /degree"
  text = text.replace(new RegExp(`(^|[\\s$({[=+,><\\-])\\/(${slashKeywords})\\b`, 'gi'), '$1\\$2');

  // 8. Fix double-escaped backslashes in math commands
  text = text.replace(/\\\\(frac|sqrt|times|div|pm|approx|theta|alpha|beta|gamma|pi|Delta|lambda|mu|sigma|omega|Omega|degree|text|mathrm|ce|rightarrow|leftarrow|to|rightleftharpoons|cdot|le|ge|leq|geq|neq|ne|sin|cos|tan|log|ln|int|sum|prod|angle|triangle|circ|infty|partial|nabla|left|right|in|notin|cup|cap|cong|sim|parallel|perp|oint|vec|hat|lim)/g, '\\$1');

  // 9. Clean reaction formulas introduced by 'reaction:' or 'equation:' or chemical reactions with arrows
  // e.g. "regarding the reaction: \ce{\ce{MnO2}}+4HCl->\ce{MnCl2}+2H2O+Cl2}."
  text = text.replace(/(reaction|equation)\s*:\s*([A-Za-z0-9+()·.\s\\/{}-]+?(?:->|-->|→|\\rightarrow|⇌|<=>|\\rightleftharpoons)[A-Za-z0-9+()·.\s\\/{}-]+?)(?=[.,\n]|\s*\(Select|\s*$)/gi, (_m, label, eq) => {
    let clean = eq.replace(/\\*ce\s*\{?/gi, ' ');
    clean = clean.replace(/[{}\\]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (isLikelyChemicalEquation(clean)) {
      clean = clean.replace(/-->|→|\\rightarrow/g, '->').replace(/·/g, '.').trim();
      clean = clean.replace(/\s*->\s*/g, ' -> ').replace(/\s*\+\s*/g, ' + ');
      return `${label}: $\\ce{${clean}}$`;
    }
    return _m;
  });

  // 10. Normalize degrees
  text = text.replace(/\\degree\s*C\b/g, '^{\\circ}\\mathrm{C}');
  text = text.replace(/\\degree/g, '^{\\circ}');

  // 11. PROTECT existing math and \ce blocks before applying word-level regexes
  const protectedBlocks: string[] = [];
  const protect = (blockContent: string): string => {
    const idx = protectedBlocks.length;
    protectedBlocks.push(blockContent);
    return `__MATH_PROTECTED_${idx}__`;
  };

  // Protect $$...$$
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner) => protect(`$$${inner}$$`));
  // Protect $...$
  text = text.replace(/\$([^\$\n]+)\$/g, (_m, inner) => protect(`$${inner}$`));

  // Protect bare \ce{...} using balanced brace parser
  let ceParsedResult = '';
  let lastCeIdx = 0;
  let ceIdx = 0;
  while ((ceIdx = text.indexOf('\\ce{', lastCeIdx)) !== -1) {
    ceParsedResult += text.slice(lastCeIdx, ceIdx);
    const openBrace = ceIdx + 3; // index of '{' in '\ce{'
    const closeBrace = findBalancedBrace(text, openBrace);
    if (closeBrace === -1) {
      ceParsedResult += text.slice(ceIdx);
      lastCeIdx = text.length;
      break;
    }

    let inner = text.slice(openBrace + 1, closeBrace);

    // Unwrap any redundant nested \ce{...}
    while (inner.trim().startsWith('\\ce{')) {
      const trimmed = inner.trim();
      const innerOpen = trimmed.indexOf('{');
      const innerClose = findBalancedBrace(trimmed, innerOpen);
      if (innerClose !== -1) {
        inner = trimmed.slice(innerOpen + 1, innerClose);
      } else {
        break;
      }
    }

    // Clean hydrate dots in \ce e.g. CuSO4 \cdot 5H2O -> CuSO4 . 5H2O
    inner = inner.replace(/·/g, '.').replace(/\\cdot/g, '.');

    ceParsedResult += protect(`$\\ce{${inner.trim()}}$`);
    lastCeIdx = closeBrace + 1;
  }
  ceParsedResult += text.slice(lastCeIdx);
  text = ceParsedResult;

  // --- EVERYTHING BELOW RUNS ONLY ON PLAIN TEXT OUTSIDE FORMULAS ---

  // 13. Bare Resistance / Ohms: e.g. "5 \Omega", "5\Omega", "5 Ω", "5Ω", "5 ohm", "5 ohms"
  text = text.replace(/\b(\d+(?:\.\d+)?)\s*(?:\\Omega|Ω|\bohm\b|\bohms\b)\b/gi, (_m, num) => {
    return protect(`$${num}\\ \\Omega$`);
  });
  text = text.replace(/(?<![A-Za-z0-9])(?:\\Omega|Ω)(?![A-Za-z0-9])/g, () => {
    return protect('$\\Omega$');
  });

  // 14. Bare scientific notation & powers of 10:
  // e.g. "3 \times 10^8", "3 \times 10^{8}", "3 x 10^8", "3 × 10^8"
  text = text.replace(/\b(\d+(?:\.\d+)?)\s*(?:\\times|×|\bx\b|\*)\s*10\^([{-]?\d+}?)/gi, (_m, num, exp) => {
    const cleanExp = exp.replace(/[{}]/g, '');
    return protect(`$${num} \\times 10^{${cleanExp}}$`);
  });

  // 15. Bare temperatures with degrees:
  // e.g. "5^\circ C", "5^{\circ}C", "5^{\circ}\text{C}", "40^\circ C", "40°C", "37 °C"
  text = text.replace(/\b(\d+(?:\.\d+)?)\s*\^?(?:\\circ|°)\s*(?:\\text\{C\}|\\mathrm\{C\}|C)\b/gi, (_m, num) => {
    return protect(`$${num}^{\\circ}\\mathrm{C}$`);
  });
  text = text.replace(/\b(\d+(?:\.\d+)?)\s*\^\{\\circ\}\s*(?:\\text\{C\}|\\mathrm\{C\}|C)\b/gi, (_m, num) => {
    return protect(`$${num}^{\\circ}\\mathrm{C}$`);
  });
  text = text.replace(/\b(\d+(?:\.\d+)?)\s*°\s*F\b/gi, (_m, num) => {
    return protect(`$${num}^{\\circ}\\mathrm{F}$`);
  });
  text = text.replace(/\b(\d+(?:\.\d+)?)\s*\^?(?:\\circ|°)\b(?!\s*C)/gi, (_m, num) => {
    return protect(`$${num}^{\\circ}$`);
  });

  // 16. Bare fractions: \frac{a}{b} outside math
  text = text.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_m, a, b) => {
    return protect(`$\\frac{${a}}{${b}}$`);
  });

  // 17. Bare square roots: \sqrt{...} or \sqrt[n]{...} outside math
  text = text.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, (_m, n, a) => {
    return protect(`$\\sqrt[${n}]{${a}}$`);
  });
  text = text.replace(/\\sqrt\{([^{}]+)\}/g, (_m, a) => {
    return protect(`$\\sqrt{${a}}$`);
  });

  // 18. Bare angles & triangles: \angle PQR -> $\angle PQR$, \triangle ABC -> $\triangle ABC$
  text = text.replace(/\\(angle|triangle)\s*([A-Z]{1,4})\b/g, (_m, kind, letters) => {
    return protect(`$\\${kind} ${letters}$`);
  });

  // 19. Bare standalone math & Greek symbols: \pi, \theta, \pm, \approx, \in, \notin, etc.
  text = text.replace(/\\(theta|alpha|beta|gamma|Delta|delta|lambda|mu|sigma|omega|Omega|pi|rho|phi|approx|pm|times|div|leq|geq|le|ge|neq|ne|cdot|perp|parallel|infty|rightarrow|leftarrow|to|rightleftharpoons|in|notin|cup|cap|cong|sim|sum|int|oint|partial|nabla|lim|circ)\b/g, (_m, sym) => {
    return protect(`$\\${sym}$`);
  });

  // 20. Bare chemical equations with reaction arrows:
  // e.g. "2H2 + O2 -> 2H2O" or "CaCO3 -> CaO + CO2" or "Zn + H2SO4 -> ZnSO4 + H2"
  text = text.replace(/(?:^|\n)([0-9]*\s*[A-Z][a-zA-Z0-9()·.\s+]*\s*(?:->|-->|→|\\rightarrow|⇌|<=>|\\rightleftharpoons)\s*[0-9]*\s*[A-Z][a-zA-Z0-9()·.\s+^v]*(?:\([a-z]+\))?)(?=\n|$|\.|\s*\(Select)/g, (match, eq) => {
    if (!isLikelyChemicalEquation(eq)) return match;
    const cleanEq = eq.replace(/-->|→|\\rightarrow/g, '->').replace(/·/g, '.').trim();
    return protect(`$\\ce{${cleanEq}}$`);
  });

  // 21. Standalone chemical formulas outside math:
  // e.g. H2O, CO2, CaCO3, H2SO4, Ca(OH)2, CuSO4·5H2O, FeSO4, Fe2O3, NaCl, NaOH, HCl, MnO2, MnCl2, Cl2
  text = text.replace(/(?<![A-Za-z0-9])\b([A-Z][a-z]?_?\d*(?:[A-Z][a-z]?_?\d*|\([A-Za-z0-9]+\)_?\d+)+)(?:[·.]\s*\d*H2O)?(?![A-Za-z0-9])/g, (m) => {
    const hasNumOrStructure = /\d|_|\(\w+\)\d+/.test(m);
    const isKnownChem = /^(NaCl|HCl|NaOH|KOH|CaO|MgO|CO|NO|SO|KI|HF|HBr|HI)$/.test(m);
    if (!hasNumOrStructure && !isKnownChem) return m;
    const cleanFormula = m.replace(/_/g, '').replace(/·/g, '.');
    return protect(`$\\ce{${cleanFormula}}$`);
  });

  // --- RESTORE PROTECTED BLOCKS ---
  text = text.replace(/__MATH_PROTECTED_(\d+)__/g, (_m, id) => {
    let block = protectedBlocks[parseInt(id, 10)] || '';

    // Inside math block: fix degrees, subscripts, hydrate dots
    block = block.replace(/°\s*C\b/g, '^\\circ\\mathrm{C}');
    block = block.replace(/°\s*F\b/g, '^\\circ\\mathrm{F}');
    block = block.replace(/°/g, '^\\circ');
    block = block.replace(/\\text\{C\}/g, '\\mathrm{C}');
    block = block.replace(/\\text\{F\}/g, '\\mathrm{F}');

    // Convert unicode subscripts inside math to standard LaTeX _n
    block = block.replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, (sub: string) => {
      const converted = Array.from(sub).map((c: string) => UNICODE_SUBSCRIPTS[c] || c).join('');
      return `_{${converted}}`;
    });

    // Convert unicode superscripts inside math to standard LaTeX ^n
    block = block.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (sup: string) => {
      const converted = Array.from(sup).map((c: string) => UNICODE_SUPERSCRIPTS[c] || c).join('');
      return `^{${converted}}`;
    });

    // Clean hydrate dots in \ce{...}
    if (block.includes('\\ce{')) {
      let bResult = '';
      let bLastIdx = 0;
      let bIdx = 0;
      while ((bIdx = block.indexOf('\\ce{', bLastIdx)) !== -1) {
        bResult += block.slice(bLastIdx, bIdx);
        const bOpen = bIdx + 3;
        const bClose = findBalancedBrace(block, bOpen);
        if (bClose === -1) {
          bResult += block.slice(bIdx);
          bLastIdx = block.length;
          break;
        }
        let bInner = block.slice(bOpen + 1, bClose);
        // Normalize hydrate dots inside ce: · and \cdot to .
        bInner = bInner.replace(/·/g, '.').replace(/\\cdot/g, '.');
        bResult += `\\ce{${bInner}}`;
        bLastIdx = bClose + 1;
      }
      bResult += block.slice(bLastIdx);
      block = bResult;
    }

    return block;
  });

  // Final sanity check: ensure any bare \ce{...} that might remain outside math are wrapped in $...$
  let finalResult = '';
  let fLastIdx = 0;
  let fIdx = 0;
  while ((fIdx = text.indexOf('\\ce{', fLastIdx)) !== -1) {
    const isInsideMath = (fIdx > 0 && text[fIdx - 1] === '$');
    finalResult += text.slice(fLastIdx, fIdx);
    const fOpen = fIdx + 3;
    const fClose = findBalancedBrace(text, fOpen);
    if (fClose === -1) {
      finalResult += text.slice(fIdx);
      fLastIdx = text.length;
      break;
    }
    const fInner = text.slice(fOpen + 1, fClose);
    if (isInsideMath) {
      finalResult += `\\ce{${fInner}}`;
    } else {
      finalResult += `$\\ce{${fInner}}$`;
    }
    fLastIdx = fClose + 1;
  }
  finalResult += text.slice(fLastIdx);
  text = finalResult;

  return text;
}

const REMARK_PLUGINS = [remarkGfm, remarkMath];

const REHYPE_PLUGINS: any = [
  [
    rehypeKatex,
    {
      throwOnError: false,
      strict: false,
      macros: {
        '\\degree': '^{\\circ}',
        '°': '^{\\circ}',
        '°C': '^{\\circ}\\mathrm{C}',
        '°F': '^{\\circ}\\mathrm{F}',
        '\\tangle': '\\angle',
        '\\triagle': '\\triangle',
        '\\ohm': '\\Omega',
      },
    },
  ],
  rehypeRaw,
];

function buildMarkdownComponents(tone: 'surface' | 'on-dark'): any {
  const onDark = tone === 'on-dark';
  return {
    h1: ({ children }: any) => (
      <h1 className={`text-base sm:text-lg font-bold font-display mt-3 mb-1.5 pb-1 border-b first:mt-0 ${
        onDark ? 'text-white border-white/20' : 'text-slate-900 dark:text-white border-slate-200 dark:border-slate-800'
      }`}>
        {children}
      </h1>
    ),
    h2: ({ children }: any) => (
      <h2 className={`text-sm sm:text-base font-bold font-display mt-2.5 mb-1 first:mt-0 ${
        onDark ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
      }`}>
        {children}
      </h2>
    ),
    h3: ({ children }: any) => (
      <h3 className={`text-xs sm:text-sm font-semibold mt-2 mb-1 first:mt-0 ${
        onDark ? 'text-teal-200' : 'text-teal-700 dark:text-teal-300'
      }`}>
        {children}
      </h3>
    ),
    h4: ({ children }: any) => (
      <h4 className={`text-xs font-semibold mt-1.5 mb-0.5 first:mt-0 ${
        onDark ? 'text-white/95' : 'text-slate-800 dark:text-slate-200'
      }`}>
        {children}
      </h4>
    ),
    p: ({ children }: any) => (
      <p className={`mb-2 last:mb-0 leading-relaxed ${
        onDark ? 'text-white' : 'text-slate-800 dark:text-slate-200'
      }`}>
        {children}
      </p>
    ),
    ul: ({ children }: any) => (
      <ul className={`list-disc pl-5 mb-2.5 space-y-1 ${
        onDark ? 'text-white' : 'text-slate-800 dark:text-slate-200'
      }`}>
        {children}
      </ul>
    ),
    ol: ({ children }: any) => (
      <ol className={`list-decimal pl-5 mb-2.5 space-y-1 ${
        onDark ? 'text-white' : 'text-slate-800 dark:text-slate-200'
      }`}>
        {children}
      </ol>
    ),
    li: ({ children }: any) => (
      <li className="leading-relaxed pl-0.5">
        {children}
      </li>
    ),
    strong: ({ children }: any) => (
      <strong className={`font-bold tracking-normal ${
        onDark ? 'text-white' : 'text-slate-950 dark:text-white'
      }`}>
        {children}
      </strong>
    ),
    em: ({ children }: any) => (
      <em className={`italic ${
        onDark ? 'text-white/90' : 'text-slate-700 dark:text-slate-300'
      }`}>
        {children}
      </em>
    ),
    blockquote: ({ children }: any) => (
      <blockquote className={`border-l-2 pl-3.5 my-2.5 italic py-1.5 rounded-r-xl text-xs sm:text-sm ${
        onDark
          ? 'border-white/50 text-white/90 bg-black/15'
          : 'border-emerald-500/60 text-slate-700 dark:text-slate-300 bg-emerald-500/5'
      }`}>
        {children}
      </blockquote>
    ),
    code: ({ className, children, ...props }: any) => {
      const match = /language-(\w+)/.exec(className || '');
      const isInline = !match && !String(children).includes('\n');
      if (isInline) {
        return (
          <code className={`text-[12px] font-mono px-1.5 py-0.5 rounded border ${
            onDark
              ? 'bg-black/30 border-white/15 text-emerald-200'
              : 'bg-slate-100 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-300'
          }`} {...props}>
            {children}
          </code>
        );
      }
      return (
        <div className="my-2.5 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-800 bg-slate-900 dark:bg-slate-950">
          {match && (
            <div className="bg-slate-800 dark:bg-slate-900/80 px-3 py-1 text-[10px] font-mono text-slate-300 dark:text-slate-400 border-b border-slate-700 dark:border-slate-800 uppercase tracking-wider">
              {match[1]}
            </div>
          )}
          <pre className="p-3 overflow-x-auto text-xs font-mono text-emerald-300">
            <code className={className} {...props}>
              {children}
            </code>
          </pre>
        </div>
      );
    },
    table: ({ children }: any) => (
      <div className="overflow-x-auto my-3 rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-xs text-left">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }: any) => (
      <thead className="bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-semibold uppercase tracking-wider text-[10px]">
        {children}
      </thead>
    ),
    tbody: ({ children }: any) => (
      <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 bg-white dark:bg-slate-950/60">
        {children}
      </tbody>
    ),
    tr: ({ children }: any) => (
      <tr className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
        {children}
      </tr>
    ),
    th: ({ children }: any) => (
      <th className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
        {children}
      </th>
    ),
    td: ({ children }: any) => (
      <td className="px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300">
        {children}
      </td>
    ),
    hr: () => <hr className="border-slate-200 dark:border-slate-800 my-3" />,
  };
}

const SURFACE_MARKDOWN_COMPONENTS = buildMarkdownComponents('surface');
const ON_DARK_MARKDOWN_COMPONENTS = buildMarkdownComponents('on-dark');

export const MathText: React.FC<MathTextProps> = React.memo(({ content, className = '', tone = 'surface' }) => {
  const processedContent = useMemo(() => {
    return sanitizeAndFormatMath(content);
  }, [content]);

  if (!content) return null;

  return (
    <div className={`markdown-body ${tone === 'on-dark' ? 'text-white' : 'text-slate-800 dark:text-slate-200'} text-sm leading-relaxed space-y-2.5 ${className}`}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={tone === 'on-dark' ? ON_DARK_MARKDOWN_COMPONENTS : SURFACE_MARKDOWN_COMPONENTS}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
});

MathText.displayName = 'MathText';


