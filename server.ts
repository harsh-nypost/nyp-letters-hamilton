import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  FIXED_NYP_REST_API_TEMPLATE,
  buildNypRestEndpoint,
  classifyMediaCandidate,
  decodeHtmlEntities,
  extractImagesFromHtml,
  extractNypPostId,
  extractPostIdFromHeaders,
  extractPostIdFromHtmlHead,
  extractSlugFromNypUrl,
  stripHtmlToParagraphs,
} from './src/utils/nypMediaFilter.ts';
import type { MediaCandidate, ParsedArticle } from './src/types/newsletter.ts';
import {
  normalizeRestApiResponseForMiddleware,
  stripApiKeyFromUrl,
} from './src/utils/middlewarePayload.ts';
import {
  isLoopbackUrl,
  isSafeHttpUrl,
  normalizeCloudFrontBuildUrl,
} from './src/utils/middlewareResponse.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_MIDDLEWARE_BUILD_URL = 'https://lfhs.nypost.com/v1/builds';
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2 MB cap for web/index.html proxy fetch

async function safeParseJsonResponse(res: Response): Promise<unknown | null> {
  const raw = (await res.text()).trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function extractKeyQuotes(paragraphs: string[]): string[] {
  const quotes: string[] = [];
  for (const p of paragraphs) {
    if (/[“"][^”"]{20,}[”"]/.test(p)) {
      quotes.push(p);
      if (quotes.length >= 6) break;
    }
  }
  return quotes;
}

function extractKeyFacts(paragraphs: string[]): string[] {
  const facts: string[] = [];
  for (const p of paragraphs) {
    if (/(\$[\d,.]+|\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?\s?(?:million|billion|M|B|miles?|minutes?|seconds?|days?|hours?)\b|\b\d+-\d+\b)/i.test(p)) {
      facts.push(p.length > 220 ? `${p.slice(0, 217).trim()}...` : p);
      if (facts.length >= 6) break;
    }
  }
  return facts;
}

interface RawFetchedArticle {
  url: string;
  postId: string | null;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  publishedAt: string;
  section: string;
  paragraphs: string[];
  mediaCandidates: MediaCandidate[];
  sourceMode: 'live-api' | 'web-scrape';
  restApiEndpoint: string | null;
  restApiResponse: Record<string, unknown> | null;
}

function normalizeWpPostPayload(
  payload: unknown,
  fallbackUrl: string,
  fallbackSlug: string,
  meta?: { postId?: string | null; restApiEndpoint?: string | null }
): RawFetchedArticle | null {
  let post: Record<string, unknown> | undefined;
  if (Array.isArray(payload)) {
    post = payload[0] as Record<string, unknown> | undefined;
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.posts)) {
      post = obj.posts[0] as Record<string, unknown> | undefined;
    } else if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      post = obj.data as Record<string, unknown>;
    } else if (obj.id || obj.headline || obj.title || obj.content || obj.body) {
      post = obj;
    } else {
      const firstKey = Object.keys(obj)[0];
      if (firstKey && obj[firstKey] && typeof obj[firstKey] === 'object') {
        post = obj[firstKey] as Record<string, unknown>;
      }
    }
  }

  if (!post || typeof post !== 'object') return null;

  const titleField = post.headline || post.title;
  const titleText =
    typeof titleField === 'string'
      ? titleField
      : (titleField as { decoded?: string; rendered?: string } | undefined)?.decoded ||
        (titleField as { rendered?: string } | undefined)?.rendered ||
        fallbackSlug;

  const subField = post.dek || post.subhead || post.excerpt;
  const subtitleText =
    typeof subField === 'string'
      ? subField
      : (subField as { decoded?: string; rendered?: string } | undefined)?.decoded ||
        (subField as { rendered?: string } | undefined)?.rendered ||
        '';

  const contentField = post.content || post.body;
  const htmlContent =
    typeof contentField === 'string'
      ? contentField
      : (contentField as { rendered?: string } | undefined)?.rendered || '';

  const paragraphs = stripHtmlToParagraphs(htmlContent);
  const extractedImages = extractImagesFromHtml(htmlContent, fallbackUrl);

  const leadMedia = (post.lead_media || post.featured_media_obj || post.main_image) as
    | { url?: string; src?: string; caption?: string; credit?: string; alt?: string }
    | undefined;
  const leadSrc = leadMedia?.url || leadMedia?.src;
  if (leadSrc && !extractedImages.some((m) => m.url === leadSrc)) {
    extractedImages.unshift({
      id: 'nyp-lead-0',
      url: decodeHtmlEntities(leadSrc),
      alt: leadMedia?.alt || titleText,
      caption: leadMedia?.caption || '',
      credit: leadMedia?.credit || 'NY Post',
      context: 'hero',
      keep: true,
      reason: 'Primary lead media from NYP REST API payload',
    });
  }

  const embedded = post._embedded as
    | {
        author?: Array<{ name?: string; avatar_urls?: Record<string, string> }>;
        'wp:featuredmedia'?: Array<{
          source_url?: string;
          alt_text?: string;
          caption?: { rendered?: string };
        }>;
      }
    | undefined;

  const featured = embedded?.['wp:featuredmedia']?.[0];
  if (featured?.source_url && !extractedImages.some((m) => m.url === featured.source_url)) {
    extractedImages.unshift({
      id: 'wp-featured-0',
      url: decodeHtmlEntities(featured.source_url),
      alt: featured.alt_text || 'Featured story photo',
      caption: (featured.caption?.rendered || '').replace(/<[^>]+>/g, '').trim(),
      credit: 'NY Post',
      context: 'hero',
      keep: true,
      reason: 'WordPress featured media attached to post',
    });
  }

  const authorsList = post.authors as Array<{ name?: string; display_name?: string }> | undefined;
  const authorNames = Array.isArray(post.author_names)
    ? post.author_names.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).join(', ')
    : '';
  const authorName =
    (post.byline as string) ||
    authorNames ||
    authorsList?.[0]?.name ||
    authorsList?.[0]?.display_name ||
    embedded?.author?.[0]?.name ||
    'NY Post Staff';

  const resolvedPostId =
    meta?.postId ||
    (post.id !== undefined ? String(post.id) : null) ||
    (post.ID !== undefined ? String(post.ID) : null);

  const cleanTitle = decodeHtmlEntities(titleText.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  const cleanSubtitle = decodeHtmlEntities(subtitleText.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  const cleanAuthor = decodeHtmlEntities(authorName.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  const cleanSection = ((post.section as string) || 'NY Post').trim();

  return {
    url: (post.link as string) || (post.permalink as string) || fallbackUrl,
    postId: resolvedPostId,
    slug: (post.slug as string) || fallbackSlug,
    title: cleanTitle,
    subtitle: cleanSubtitle,
    author: cleanAuthor,
    publishedAt: (post.date as string) || (post.published_at as string) || new Date().toISOString(),
    section: cleanSection,
    paragraphs,
    mediaCandidates: extractedImages,
    sourceMode: 'live-api',
    restApiEndpoint: stripApiKeyFromUrl(meta?.restApiEndpoint),
    restApiResponse: normalizeRestApiResponseForMiddleware(post, {
      title: cleanTitle,
      subtitle: cleanSubtitle,
      author: cleanAuthor,
      section: cleanSection,
    }),
  };
}

async function fetchRawArticle(rawUrl: string): Promise<RawFetchedArticle> {
  const url = rawUrl.trim();
  const slug = extractSlugFromNypUrl(url) || extractNypPostId(url) || 'nyp-article';

  const effectiveApiKey = (process.env.REST_API || process.env.NYP_API_KEY || '').trim();
  const effectiveApiUrl = FIXED_NYP_REST_API_TEMPLATE;

  let discoveredPostId = extractNypPostId(url);
  let prefetchedHtml: string | null = null;
  if (!discoveredPostId && !/\/wp-json\//i.test(url) && isSafeHttpUrl(url)) {
    try {
      const headRes = await fetch(url, {
        method: 'HEAD',
        headers: { 'User-Agent': 'PostDispatchStudio/1.0' },
        signal: AbortSignal.timeout(5000),
      });
      discoveredPostId = extractPostIdFromHeaders(headRes.headers);
    } catch {
      // fall through to GET probe
    }
  }
  if (!discoveredPostId && !/\/wp-json\//i.test(url) && isSafeHttpUrl(url)) {
    try {
      const probeRes = await fetch(url, {
        headers: { 'User-Agent': 'PostDispatchStudio/1.0' },
        signal: AbortSignal.timeout(7000),
      });
      discoveredPostId = extractPostIdFromHeaders(probeRes.headers);
      if (probeRes.ok) {
        prefetchedHtml = await probeRes.text();
        if (!discoveredPostId) {
          discoveredPostId = extractPostIdFromHtmlHead(prefetchedHtml);
        }
      }
    } catch {
      // ignore probe failure and fall through
    }
  }

  const restEndpoint = buildNypRestEndpoint({
    articleInput: url,
    apiBaseUrl: effectiveApiUrl,
    apiKey: effectiveApiKey,
    discoveredPostId,
  });

  if (restEndpoint) {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'PostDispatchStudio/1.0',
    };
    if (effectiveApiKey) {
      headers['x-api-key'] = effectiveApiKey;
    }

    const wpRes = await fetch(restEndpoint, { headers, signal: AbortSignal.timeout(12000) });
    if (wpRes.ok) {
      const payload = await safeParseJsonResponse(wpRes);
      if (payload !== null) {
        const normalized = normalizeWpPostPayload(payload, url, slug, {
          postId: discoveredPostId,
          restApiEndpoint: restEndpoint,
        });
        if (normalized) return normalized;
      }
    }
  }

  if (!isSafeHttpUrl(url)) {
    throw new Error(`Invalid article URL or unreachable post ID: ${url}`);
  }

  let html = prefetchedHtml;
  if (!html) {
    const pageRes = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; PostDispatchStudio/1.0; +https://nypost.com)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!pageRes.ok) {
      throw new Error(
        `Could not fetch article (${pageRes.status}) from ${url}. Check REST_API secret or paste a valid NYP post ID.`
      );
    }
    html = await pageRes.text();
  }

  const titleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(
    /<meta[^>]+(?:name=["']description["']|property=["']og:description["'])[^>]+content=["']([^"']+)["']/i
  );
  const authorMatch = html.match(
    /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i
  );
  const ogImageMatch = html.match(
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i
  );

  const articleBodyMatch = html.match(/<article\b[\s\S]*?<\/article>/i);
  const scopedHtml = articleBodyMatch ? articleBodyMatch[0] : html;
  const paragraphs = stripHtmlToParagraphs(scopedHtml);
  const mediaCandidates = extractImagesFromHtml(scopedHtml, url);

  if (ogImageMatch?.[1] && !mediaCandidates.some((m) => m.url === ogImageMatch[1])) {
    mediaCandidates.unshift({
      id: 'og-hero',
      url: ogImageMatch[1],
      alt: titleMatch?.[1] || 'Lead story image',
      caption: '',
      credit: '',
      context: 'hero',
      keep: true,
      reason: 'OpenGraph lead story photo',
    });
  }

  return {
    url,
    postId: discoveredPostId || null,
    slug,
    title: (titleMatch?.[1] || slug).replace(/\s+/g, ' ').trim(),
    subtitle: (descMatch?.[1] || '').replace(/\s+/g, ' ').trim(),
    author: (authorMatch?.[1] || 'NY Post Staff').trim(),
    publishedAt: new Date().toISOString(),
    section: 'NY Post',
    paragraphs,
    mediaCandidates: mediaCandidates.slice(0, 16),
    sourceMode: 'web-scrape',
    restApiEndpoint: null,
    restApiResponse: null,
  };
}

async function createServerApp() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'postdispatch-studio' });
  });

  app.get('/api/config/status', (_req, res) => {
    const hasServerNypKey = Boolean(process.env.REST_API || process.env.NYP_API_KEY);
    const defaultMwUrl = normalizeCloudFrontBuildUrl(
      process.env.MIDDLEWARE_BUILD_URL || DEFAULT_MIDDLEWARE_BUILD_URL
    );
    const hasMiddlewareUrl = isSafeHttpUrl(defaultMwUrl);
    const hasMiddlewareKey = Boolean((process.env.MIDDLEWARE_API_KEY || '').trim());
    let middlewareHost: string | null = null;
    if (hasMiddlewareUrl) {
      try {
        middlewareHost = new URL(defaultMwUrl).host;
      } catch {
        middlewareHost = null;
      }
    }
    res.json({
      hasServerNypKey,
      hasMiddlewareUrl,
      hasMiddlewareKey,
      middlewareHost,
      defaultApiBaseUrl: FIXED_NYP_REST_API_TEMPLATE,
    });
  });

  // Deterministic NYP article parser (no AI): REST API fetch + HTML/media stripping
  app.post('/api/articles/parse', async (req, res) => {
    try {
      const { urls } = req.body as { urls?: string[] };
      const cleanUrls = (urls || []).map((u) => String(u).trim()).filter(Boolean);
      if (cleanUrls.length === 0) {
        res.status(400).json({ error: 'Please paste at least one NYP article URL or post ID.' });
        return;
      }

      const parsedArticles: ParsedArticle[] = [];
      for (const rawUrl of cleanUrls.slice(0, 8)) {
        const raw = await fetchRawArticle(rawUrl);

        const keptMedia: MediaCandidate[] = [];
        const excludedMedia: MediaCandidate[] = [];
        for (const m of raw.mediaCandidates) {
          const decision = classifyMediaCandidate({
            url: m.url,
            alt: m.alt,
            caption: m.caption,
          });
          const merged: MediaCandidate = {
            ...m,
            keep: decision.keep,
            context: decision.keep ? m.context : decision.context,
            reason: decision.keep ? m.reason || decision.reason : decision.reason,
          };
          if (merged.keep) {
            keptMedia.push(merged);
          } else {
            excludedMedia.push(merged);
          }
        }

        parsedArticles.push({
          id: `art-${parsedArticles.length + 1}`,
          url: raw.url,
          slug: raw.slug,
          title: raw.title,
          subtitle: raw.subtitle,
          author: raw.author,
          publishedAt: raw.publishedAt,
          section: raw.section,
          bodyParagraphs: raw.paragraphs,
          keyQuotes: extractKeyQuotes(raw.paragraphs),
          keyFacts: extractKeyFacts(raw.paragraphs),
          keptMedia,
          excludedMedia,
          sourceMode: raw.sourceMode,
          postId: raw.postId,
          restApiEndpoint: raw.restApiEndpoint,
          restApiResponse: raw.restApiResponse,
        });
      }

      res.json({ articles: parsedArticles });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to parse articles.';
      console.error('Parse error:', error);
      res.status(500).json({ error: message });
    }
  });

  function getMiddlewareHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'LettersFromHamilton/1.0',
    };
    const apiKey = (process.env.MIDDLEWARE_API_KEY || '').trim();
    if (apiKey) {
      headers['X-API-Key'] = apiKey;
    }
    return headers;
  }

  // Test connectivity to the lfhs.nypost.com / AWS CloudFront middleware endpoint
  app.post('/api/middleware/ping', async (req, res) => {
    try {
      const { endpointUrl } = req.body as { endpointUrl?: string };
      const targetUrl = normalizeCloudFrontBuildUrl(
        endpointUrl || process.env.MIDDLEWARE_BUILD_URL || DEFAULT_MIDDLEWARE_BUILD_URL
      );
      if (!isSafeHttpUrl(targetUrl)) {
        res.status(400).json({
          ok: false,
          error: 'Enter a valid https:// AWS CloudFront endpoint URL first.',
        });
        return;
      }
      if (isLoopbackUrl(targetUrl)) {
        res.status(400).json({
          ok: false,
          error:
            'This URL points to localhost/127.0.0.1, which the hosted app server cannot reach. Enter your public https:// CloudFront distribution URL.',
        });
        return;
      }

      const startedAt = Date.now();
      const parsedTarget = new URL(targetUrl);
      const isCloudFrontHost = parsedTarget.hostname.toLowerCase().endsWith('.cloudfront.net');

      // Probe endpoint with HEAD first (avoids triggering a build POST), fall back to GET on 405/403
      let upstream: Response;
      try {
        upstream = await fetch(targetUrl, {
          method: 'HEAD',
          headers: getMiddlewareHeaders(),
          signal: AbortSignal.timeout(10000),
        });
        if (upstream.status === 405 || upstream.status === 501) {
          upstream = await fetch(targetUrl, {
            method: 'GET',
            headers: getMiddlewareHeaders(),
            signal: AbortSignal.timeout(10000),
          });
        }
      } catch (fetchErr) {
        const msg = fetchErr instanceof Error ? fetchErr.message : 'Connection failed.';
        res.status(502).json({ ok: false, error: `Could not reach ${parsedTarget.host}: ${msg}` });
        return;
      }

      const latencyMs = Date.now() - startedAt;
      const cfId = upstream.headers.get('x-amz-cf-id');
      const cfPop = upstream.headers.get('x-amz-cf-pop');
      const viaCloudFront = Boolean(cfId || cfPop || isCloudFrontHost);

      res.json({
        ok: upstream.status < 500,
        status: upstream.status,
        latencyMs,
        viaCloudFront,
        cfPop: cfPop || undefined,
        message:
          upstream.status === 405
            ? `Endpoint reached (${upstream.status} Method Not Allowed on probe — expected for POST-only build routes).`
            : upstream.status < 400
              ? `Connected to ${parsedTarget.host} (HTTP ${upstream.status}, ${latencyMs} ms).`
              : upstream.status === 401 || upstream.status === 403
                ? `Reached ${parsedTarget.host} (HTTP ${upstream.status}). Check MIDDLEWARE_API_KEY in Secrets or CloudFront auth policy.`
                : `Reached ${parsedTarget.host} (HTTP ${upstream.status}, ${latencyMs} ms).`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Connection test failed.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  // Forward schemaVersion 1.1 payload to https://lfhs.nypost.com/v1/builds (or configured override)
  app.post('/api/middleware/build', async (req, res) => {
    try {
      const { endpointUrl, payload } = req.body as {
        endpointUrl?: string;
        payload?: unknown;
      };
      const targetUrl = normalizeCloudFrontBuildUrl(
        endpointUrl || process.env.MIDDLEWARE_BUILD_URL || DEFAULT_MIDDLEWARE_BUILD_URL
      );
      if (!isSafeHttpUrl(targetUrl)) {
        res.status(400).json({
          error: 'Provide a valid https:// middleware build endpoint URL in Connections.',
        });
        return;
      }
      if (isLoopbackUrl(targetUrl)) {
        res.status(400).json({
          error:
            'localhost/127.0.0.1 is not reachable from the hosted server. Use https://lfhs.nypost.com/v1/builds or your public AWS CloudFront HTTPS URL.',
        });
        return;
      }
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'Missing schemaVersion 1.1 request payload.' });
        return;
      }

      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          ...getMiddlewareHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45000),
      });

      const parsed = await safeParseJsonResponse(upstream);
      if (!upstream.ok) {
        const hasKey = Boolean((process.env.MIDDLEWARE_API_KEY || '').trim());
        if ((upstream.status === 401 || upstream.status === 403) && !hasKey) {
          res.status(upstream.status).json({
            error: `Middleware rejected request (HTTP ${upstream.status}). Add MIDDLEWARE_API_KEY in Settings > Secrets so the server can send the X-API-Key header.`,
          });
          return;
        }
        let msg = `Middleware service returned HTTP ${upstream.status}.`;
        if (parsed && typeof parsed === 'object') {
          const obj = parsed as {
            error?: unknown;
            message?: unknown;
            detail?: unknown;
            errors?: unknown;
          };
          const formatIssue = (item: unknown): string => {
            if (typeof item === 'string') return item;
            if (item && typeof item === 'object') {
              const rec = item as { loc?: unknown; msg?: unknown; message?: unknown; field?: unknown };
              const loc = Array.isArray(rec.loc)
                ? rec.loc.filter((p) => p !== 'body').join('.')
                : typeof rec.field === 'string'
                  ? rec.field
                  : '';
              const text =
                typeof rec.msg === 'string'
                  ? rec.msg
                  : typeof rec.message === 'string'
                    ? rec.message
                    : JSON.stringify(item);
              return loc ? `${loc}: ${text}` : text;
            }
            return String(item);
          };

          const rawDetail = obj.detail ?? obj.errors ?? obj.error ?? obj.message;
          if (typeof rawDetail === 'string' && rawDetail.trim()) {
            msg = rawDetail.trim();
          } else if (Array.isArray(rawDetail) && rawDetail.length > 0) {
            msg = `HTTP ${upstream.status} validation error — ${rawDetail.map(formatIssue).join('; ')}`;
          } else if (rawDetail && typeof rawDetail === 'object') {
            msg = `HTTP ${upstream.status} — ${JSON.stringify(rawDetail).slice(0, 800)}`;
          }
        }
        console.error(`Middleware ${upstream.status} response:`, JSON.stringify(parsed));
        res.status(upstream.status).json({ error: msg, details: parsed ?? undefined });
        return;
      }
      if (!parsed || typeof parsed !== 'object') {
        res.status(502).json({
          error: 'Middleware returned an empty or non-JSON response.',
        });
        return;
      }

      res.json({ response: parsed });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to reach middleware build endpoint.';
      res.status(502).json({ error: message });
    }
  });

  // Proxy fetch signed web/index.html artifact (CloudFront or S3 presigned URL) for sandboxed iframe preview
  app.post('/api/middleware/fetch-html', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!isSafeHttpUrl(url)) {
        res.status(400).json({ error: 'Invalid web/index.html URL.' });
        return;
      }
      if (isLoopbackUrl(url)) {
        res.status(400).json({
          error:
            'This build response points to a local emulator URL (127.0.0.1 / localhost). Deploy the service behind AWS CloudFront (HTTPS) or paste the web/index.html source directly below.',
        });
        return;
      }

      const upstream = await fetch(url, {
        headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
        signal: AbortSignal.timeout(15000),
      });

      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Signed web/index.html URL returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const contentLength = Number(upstream.headers.get('content-length') || 0);
      if (contentLength > MAX_HTML_BYTES) {
        res.status(413).json({
          error: 'web/index.html exceeds the 2 MB inline preview limit. Open the signed URL directly.',
        });
        return;
      }

      const html = await upstream.text();
      if (Buffer.byteLength(html, 'utf8') > MAX_HTML_BYTES) {
        res.status(413).json({
          error: 'web/index.html exceeds the 2 MB inline preview limit. Open the signed URL directly.',
        });
        return;
      }

      res.json({ html });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not reach signed web/index.html URL from the server.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PostDispatch Studio running on http://localhost:${PORT}`);
  });
}

createServerApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
