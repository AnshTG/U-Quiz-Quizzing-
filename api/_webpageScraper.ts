import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  extractReadableTextFromHtml,
  sanitizeFullWebpageHtml,
  markdownToStyledHtml,
  cleanVisiblePageText,
  stripMarkdownToPlainText,
} from '../services/webpageHtmlFormatter.js';
import {
  getOrderedCandidateModels,
  isTransientDemandError,
  markModelRateLimited,
} from './_geminiModels.js';

export interface ScrapedWebpageResult {
  title: string;
  text: string;
  html: string;
  wordCount: number;
  url: string;
  siteName?: string;
  description?: string;
  fetchMethod: 'wikipedia' | 'gdoc' | 'direct' | 'reader' | 'search';
}

export function isSafePublicUrlHostname(hostnameInput: string): boolean {
  const hostname = (hostnameInput || '').toLowerCase().trim();
  if (!hostname) return false;
  const isLoopback =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname === '[::1]';
  const isMetadata =
    hostname === '169.254.169.254' || hostname.includes('metadata.google.internal');
  const isPrivateIp =
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname);
  const isNumericIpTrick = /^\d+$/.test(hostname) || /^0x[0-9a-f]+$/i.test(hostname);
  return !(isLoopback || isMetadata || isPrivateIp || isNumericIpTrick);
}

function isBotChallenge(rawText: string): boolean {
  const lower = rawText.toLowerCase();
  return (
    lower.includes('cf-browser-verification') ||
    lower.includes('challenge-platform') ||
    lower.includes('just a moment...') ||
    lower.includes('checking your browser') ||
    lower.includes('enable javascript and cookies') ||
    lower.includes('turnstile') ||
    lower.includes('client challenge') ||
    lower.includes('robot verification') ||
    lower.includes('ddos protection') ||
    lower.includes('attention required! | cloudflare') ||
    lower.includes('please verify you are a human')
  );
}

function decodeResponseBuffer(buffer: ArrayBuffer, contentTypeHeader: string): string {
  let charset = 'utf-8';
  const headerMatch = contentTypeHeader.match(/charset=([^;\s]+)/i);
  if (headerMatch?.[1]) {
    charset = headerMatch[1].replace(/["']/g, '').trim().toLowerCase();
  }
  try {
    const initial = new TextDecoder(charset).decode(buffer);
    if (!headerMatch) {
      const metaCharsetMatch = initial.slice(0, 4096).match(/<meta[^>]+charset\s*=\s*["']?([a-zA-Z0-9_-]+)/i);
      const detected = metaCharsetMatch?.[1]?.toLowerCase();
      if (detected && detected !== 'utf-8' && detected !== 'utf8') {
        try {
          return new TextDecoder(detected).decode(buffer);
        } catch {
          return initial;
        }
      }
    }
    return initial;
  } catch {
    return new TextDecoder('utf-8').decode(buffer);
  }
}

export async function scrapeWebpageFull(
  rawUrl: string,
  options?: {
    aiClient?: GoogleGenAI | null;
  }
): Promise<{ status: number; data?: ScrapedWebpageResult; error?: string }> {
  let cleanUrl = (rawUrl || '').trim().replace(/^["'<(\[]+|[>"')\]]+$/g, '').trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    cleanUrl = `https://${cleanUrl}`;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(cleanUrl);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return { status: 400, error: 'Only HTTP and HTTPS URLs are supported.' };
    }
    if (!isSafePublicUrlHostname(parsedUrl.hostname)) {
      return {
        status: 403,
        error: 'Access to internal, loopback, or cloud infrastructure addresses is blocked.',
      };
    }
  } catch {
    return { status: 400, error: 'Invalid URL format provided.' };
  }

  // PATH 1: Dedicated Wikipedia / Wikimedia REST & Action API (parallel plain text + complete HTML)
  const wikiMatch = cleanUrl.match(
    /https?:\/\/(?:([a-z0-9-]+)(?:\.m)?\.)?(wikipedia|wikibooks|wikiversity|wikimedia)\.org\/(?:wiki\/([^#?]+)|w\/index\.php\?title=([^#?&]+))/i
  );
  if (wikiMatch) {
    try {
      const lang = wikiMatch[1] ? wikiMatch[1].toLowerCase() : 'en';
      const domain = `${wikiMatch[2].toLowerCase()}.org`;
      const rawTitle = wikiMatch[3] || wikiMatch[4] || '';
      const pageTitle = decodeURIComponent(rawTitle)
        .split('#')[0]
        .split('?')[0]
        .replace(/_/g, ' ')
        .trim();

      if (pageTitle) {
        const wikiBaseUrl = `https://${lang}.${domain}/wiki/`;
        const wikiApiUrl = `https://${lang}.${domain}/w/api.php?action=query&format=json&prop=extracts&explaintext=1&titles=${encodeURIComponent(
          pageTitle
        )}&redirects=1&origin=*`;
        const restHtmlUrl = `https://${lang}.${domain}/api/rest_v1/page/html/${encodeURIComponent(pageTitle)}`;

        const [wikiResSettled, restHtmlSettled] = await Promise.allSettled([
          fetch(wikiApiUrl, {
            headers: {
              'User-Agent': 'UQuizScholar/2.0 (Academic Study Assessment; https://uquiz.edu)',
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(12000),
          }),
          fetch(restHtmlUrl, {
            headers: {
              'User-Agent': 'UQuizScholar/2.0 (Academic Study Assessment; https://uquiz.edu)',
              Accept: 'text/html',
            },
            signal: AbortSignal.timeout(12000),
          }),
        ]);

        let resolvedTitle = pageTitle;
        let resolvedText = '';
        let resolvedHtml = '';

        if (wikiResSettled.status === 'fulfilled' && wikiResSettled.value.ok) {
          const wikiData = await wikiResSettled.value.json();
          const pages = wikiData.query?.pages || {};
          const pageId = Object.keys(pages)[0];
          if (pageId && pageId !== '-1' && pages[pageId]?.extract) {
            const page = pages[pageId];
            resolvedTitle = page.title || pageTitle;
            resolvedText = (page.extract as string)
              .replace(/={2,4}\s*(References|External links|See also|Notes|Further reading|Bibliography)\s*={2,4}[\s\S]*/i, '')
              .trim();
            if (/often refers to:|may also refer to:|may refer to:/i.test(resolvedText)) {
              resolvedText +=
                '\n\n[Encyclopedia Scope: Multi-disciplinary overview. Assessment questions will synthesize facts across the referenced terms.]';
            }
          }
        }

        if (restHtmlSettled.status === 'fulfilled' && restHtmlSettled.value.ok) {
          const rawRestHtml = await restHtmlSettled.value.text();
          if (rawRestHtml && rawRestHtml.length > 200) {
            resolvedHtml = sanitizeFullWebpageHtml(rawRestHtml, wikiBaseUrl, {
              title: resolvedTitle,
              isWikipedia: true,
            });
            if (!resolvedText) {
              resolvedText = extractReadableTextFromHtml(rawRestHtml, resolvedTitle).text;
            }
          }
        }

        // Fallback to search generator if title had minor typo
        if (!resolvedText) {
          const searchApiUrl = `https://${lang}.${domain}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
            pageTitle
          )}&gsrlimit=1&prop=extracts&explaintext=1&format=json&origin=*`;
          const searchRes = await fetch(searchApiUrl, {
            headers: {
              'User-Agent': 'UQuizScholar/2.0 (Academic Study Assessment; https://uquiz.edu)',
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(10000),
          });
          if (searchRes.ok) {
            const searchData = await searchRes.json();
            const pages = searchData.query?.pages || {};
            const pageId = Object.keys(pages)[0];
            if (pageId && pages[pageId]?.extract) {
              const page = pages[pageId];
              resolvedTitle = page.title || pageTitle;
              resolvedText = (page.extract as string)
                .replace(/={2,4}\s*(References|External links|See also|Notes|Further reading|Bibliography)\s*={2,4}[\s\S]*/i, '')
                .trim();

              if (!resolvedHtml) {
                try {
                  const matchedHtmlRes = await fetch(
                    `https://${lang}.${domain}/api/rest_v1/page/html/${encodeURIComponent(resolvedTitle)}`,
                    {
                      headers: {
                        'User-Agent': 'UQuizScholar/2.0 (Academic Study Assessment; https://uquiz.edu)',
                        Accept: 'text/html',
                      },
                      signal: AbortSignal.timeout(8000),
                    }
                  );
                  if (matchedHtmlRes.ok) {
                    const h = await matchedHtmlRes.text();
                    resolvedHtml = sanitizeFullWebpageHtml(h, wikiBaseUrl, {
                      title: resolvedTitle,
                      isWikipedia: true,
                    });
                  }
                } catch {
                  // use markdown HTML fallback below
                }
              }
            }
          }
        }

        if (!resolvedText) {
          const restSummaryUrl = `https://${lang}.${domain}/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`;
          const restRes = await fetch(restSummaryUrl, {
            headers: {
              'User-Agent': 'UQuizScholar/2.0 (Academic Study Assessment; https://uquiz.edu)',
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(8000),
          });
          if (restRes.ok) {
            const restData = await restRes.json();
            if (restData?.extract) {
              resolvedTitle = restData.title || pageTitle;
              resolvedText = `${resolvedTitle}\n\n${restData.extract}`;
            }
          }
        }

        const cleanedPlainText = cleanVisiblePageText(resolvedText);
        const wordCount = cleanedPlainText.split(/\s+/).filter(Boolean).length;
        if (wordCount >= 15) {
          const finalUrl = `https://${lang}.${domain}/wiki/${encodeURIComponent(resolvedTitle.replace(/ /g, '_'))}`;
          const finalHtml =
            resolvedHtml ||
            markdownToStyledHtml(resolvedText, {
              title: resolvedTitle,
              url: finalUrl,
              subtitle: `${lang.toUpperCase()} ${wikiMatch[2]} Article`,
            });
          return {
            status: 200,
            data: {
              title: resolvedTitle,
              text: cleanedPlainText.slice(0, 48000),
              html: finalHtml,
              wordCount,
              url: cleanUrl,
              siteName: 'Wikipedia',
              fetchMethod: 'wikipedia',
            },
          };
        }
      }
    } catch (wikiErr) {
      console.warn('Wikipedia API fetch notice, falling back to standard fetch:', wikiErr);
    }
  }

  // PATH 2: Google Docs (exports both txt and styled html in parallel)
  const gdocsMatch = cleanUrl.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/i);
  if (gdocsMatch) {
    try {
      const docId = gdocsMatch[1];
      const browserUA =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';
      const [txtSettled, htmlSettled] = await Promise.allSettled([
        fetch(`https://docs.google.com/document/d/${docId}/export?format=txt`, {
          headers: { 'User-Agent': browserUA },
          signal: AbortSignal.timeout(12000),
        }),
        fetch(`https://docs.google.com/document/d/${docId}/export?format=html`, {
          headers: { 'User-Agent': browserUA },
          signal: AbortSignal.timeout(12000),
        }),
      ]);

      let docText = '';
      if (txtSettled.status === 'fulfilled' && txtSettled.value.ok) {
        docText = (await txtSettled.value.text()).trim();
      }
      let docHtml = '';
      let docTitle = 'Google Doc Study Notes';
      if (htmlSettled.status === 'fulfilled' && htmlSettled.value.ok) {
        const rawDocHtml = await htmlSettled.value.text();
        if (rawDocHtml && rawDocHtml.length > 80) {
          const meta = extractReadableTextFromHtml(rawDocHtml, 'Google Doc Study Notes');
          if (meta.title && meta.title !== 'Google Docs') docTitle = meta.title;
          if (!docText) docText = meta.text;
          docHtml = sanitizeFullWebpageHtml(rawDocHtml, cleanUrl, { title: docTitle });
        }
      }

      if (docText && docText.length > 40) {
        const cleanedDocText = cleanVisiblePageText(docText).slice(0, 45000);
        const wordCount = cleanedDocText.split(/\s+/).filter(Boolean).length;
        return {
          status: 200,
          data: {
            title: docTitle,
            text: cleanedDocText,
            html: docHtml || markdownToStyledHtml(docText, { title: docTitle, url: cleanUrl }),
            wordCount,
            url: cleanUrl,
            siteName: 'Google Docs',
            fetchMethod: 'gdoc',
          },
        };
      }
    } catch (gdocErr) {
      console.warn('Google Doc export notice:', gdocErr);
    }
  }

  // PATH 3: Direct Webpage Fetch with Real Browser Headers + Complete HTML Sanitization
  try {
    const response = await fetch(parsedUrl.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'no-cache',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });

    if (response.ok) {
      const ct = (response.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('application/pdf') || ct.startsWith('image/') || ct.startsWith('video/') || ct.startsWith('audio/')) {
        return {
          status: 400,
          error: `This URL points directly to a ${ct.split(';')[0]} file instead of a webpage. Use the PDF / Documents or Notes tab to upload files directly.`,
        };
      }

      const finalUrl = response.url || parsedUrl.toString();
      const buffer = await response.arrayBuffer();
      const rawHtml = decodeResponseBuffer(buffer, ct);

      if (ct.includes('text/plain') && !rawHtml.trimStart().startsWith('<')) {
        const cleanText = rawHtml.trim().slice(0, 48000);
        const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
        if (wordCount >= 15) {
          return {
            status: 200,
            data: {
              title: parsedUrl.hostname,
              text: cleanText,
              html: markdownToStyledHtml(cleanText, { title: parsedUrl.hostname, url: finalUrl }),
              wordCount,
              url: finalUrl,
              siteName: parsedUrl.hostname,
              fetchMethod: 'direct',
            },
          };
        }
      }

      const extracted = extractReadableTextFromHtml(rawHtml, parsedUrl.hostname);
      const wordCount = extracted.text.split(/\s+/).filter(Boolean).length;
      const isEmptySpaShell =
        wordCount < 45 &&
        /<div\s+id=["'](?:root|app|__next|__nuxt)["'][^>]*>\s*<\/div>/i.test(rawHtml);

      if (
        extracted.text.length >= 120 &&
        wordCount >= 25 &&
        !isEmptySpaShell &&
        !isBotChallenge(rawHtml)
      ) {
        const sanitizedHtml = sanitizeFullWebpageHtml(rawHtml, finalUrl, {
          title: extracted.title,
        });
        return {
          status: 200,
          data: {
            title: extracted.title,
            text: extracted.text,
            html: sanitizedHtml,
            wordCount,
            url: finalUrl,
            siteName: extracted.siteName || parsedUrl.hostname,
            description: extracted.description,
            fetchMethod: 'direct',
          },
        };
      }
    }
  } catch (directErr: any) {
    console.warn(`Direct fetch notice for ${cleanUrl} (${directErr?.message}). Falling back to reader...`);
  }

  // PATH 3.5: High-Resilience Jina Reader Fallback (renders JS SPAs & bypasses bot walls)
  try {
    const jinaRes = await fetch(`https://r.jina.ai/${cleanUrl}`, {
      headers: {
        Accept: 'text/plain',
        'User-Agent': 'UQuizScholar/2.0',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (jinaRes.ok) {
      const markdown = await jinaRes.text();
      if (
        markdown &&
        markdown.length > 80 &&
        !markdown.includes('Target URL returned error 404') &&
        !isBotChallenge(markdown)
      ) {
        const titleMatch = markdown.match(/^Title:\s*(.+)$/im) || markdown.match(/^#+\s+(.+)$/m);
        const title = titleMatch ? titleMatch[1].trim() : parsedUrl.hostname;
        const cleanContent = stripMarkdownToPlainText(markdown);

        const wordCount = cleanContent.split(/\s+/).filter(Boolean).length;
        if (wordCount >= 20) {
          const styledHtml = markdownToStyledHtml(markdown, {
            title,
            url: cleanUrl,
            subtitle: `Rendered Page View · ${parsedUrl.hostname}`,
          });
          return {
            status: 200,
            data: {
              title,
              text: cleanContent.slice(0, 48000),
              html: styledHtml,
              wordCount,
              url: cleanUrl,
              siteName: parsedUrl.hostname,
              fetchMethod: 'reader',
            },
          };
        }
      }
    }
  } catch (jinaErr: any) {
    console.warn('Jina reader fallback notice:', jinaErr?.message);
  }

  // PATH 4: Google Search Grounding Fallback (when direct & reader are both blocked)
  if (options?.aiClient) {
    try {
      const searchPrompt = `Extract the actual substantive educational, informational, or article content visible on the webpage at: ${cleanUrl}.
Exclude all website navigation menus, cookie banners, sidebars, footer links, ads, and UI chrome. Focus only on the core subject matter, key concepts, definitions, formulas, and factual details (600-1500 words).`;

      const fallbackModels = getOrderedCandidateModels(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
      for (const candidateModel of fallbackModels) {
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            const aiResponse: any = await Promise.race([
              options.aiClient.models.generateContent({
                model: candidateModel,
                contents: searchPrompt,
                config: {
                  tools: [{ googleSearch: {} }],
                  ...(candidateModel === 'gemini-4-hydrogen'
                    ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                    : {}),
                },
              }),
              new Promise<null>((_, reject) =>
                setTimeout(() => reject(new Error('Search grounding timeout')), 18000)
              ),
            ]);

            const extractedRaw = aiResponse?.text?.trim();
            if (extractedRaw && extractedRaw.length > 80) {
              const cleanPlain = stripMarkdownToPlainText(extractedRaw);
              const wordCount = cleanPlain.split(/\s+/).filter(Boolean).length;
              const fallbackTitle =
                parsedUrl.pathname.split('/').filter(Boolean).pop()?.replace(/[-_]/g, ' ') ||
                parsedUrl.hostname;
              const title = fallbackTitle.charAt(0).toUpperCase() + fallbackTitle.slice(1);
              return {
                status: 200,
                data: {
                  title,
                  text: cleanPlain.slice(0, 48000),
                  html: markdownToStyledHtml(extractedRaw, {
                    title,
                    url: cleanUrl,
                    subtitle: `Indexed Page Digest · ${parsedUrl.hostname}`,
                  }),
                  wordCount,
                  url: cleanUrl,
                  siteName: parsedUrl.hostname,
                  fetchMethod: 'search',
                },
              };
            }
            break;
          } catch (modelErr: any) {
            markModelRateLimited(candidateModel, modelErr);
            if (isTransientDemandError(modelErr) && attempt < 2) {
              await new Promise((r) => setTimeout(r, 500));
              continue;
            }
            break;
          }
        }
      }
    } catch (aiErr: any) {
      console.error('Search Grounding fallback failed:', aiErr);
    }
  }

  return {
    status: 400,
    error: `Could not access webpage (${cleanUrl}). The site may require a login or private network access. You can also paste the text directly into the study notes area.`,
  };
}
