import type { MediaCandidate, MediaContext } from '../types/newsletter.ts';

export const FIXED_NYP_REST_API_TEMPLATE =
  'https://nypost.com/wp-json/nypost/v1.4/posts/ids/{id}';

export function extractSlugFromNypUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const segments = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) return null;
    const last = segments[segments.length - 1];
    // Strip trailing .html or query extensions if present
    return last.replace(/\.(html?|php)$/i, '') || null;
  } catch {
    return null;
  }
}

export function extractNypPostId(rawInput: string): string | null {
  const trimmed = (rawInput || '').trim();
  if (/^\d{5,12}$/.test(trimmed)) {
    return trimmed;
  }
  // Matches /wp-json/nypost/v1.4/posts/ids/42953897, /wp-json/wp/v2/article/42953897, /wp-json/wp/v2/posts/42953897, ?p=42953897, ?post_id=42953897, or trailing /42953897/
  const pathIdMatch =
    trimmed.match(/\/posts\/ids\/(\d{5,12})/i) ||
    trimmed.match(/\/wp\/v2\/(?:posts|article|articles|story|stories|news|pages)\/(\d{5,12})/i) ||
    trimmed.match(/[?&](?:p|post_id|id)=(\d{5,12})/i) ||
    trimmed.match(/\/(\d{6,12})\/?(?:\?.*)?$/);
  return pathIdMatch ? pathIdMatch[1] : null;
}

export function extractPostIdFromHeaders(headers: {
  get(name: string): string | null;
}): string | null {
  const directHeaderNames = [
    'x-post-id',
    'x-wp-post-id',
    'x-nyp-post-id',
    'x-article-id',
    'x-wp-id',
  ];
  for (const name of directHeaderNames) {
    const val = headers.get(name)?.trim();
    if (val && /^\d{5,12}$/.test(val)) {
      return val;
    }
  }

  const linkHeader = headers.get('link') || '';
  if (linkHeader) {
    const match =
      linkHeader.match(/<[^>]*[?&]p=(\d{5,12})[^>]*>;\s*rel=["']?shortlink["']?/i) ||
      linkHeader.match(/<[^>]*\/wp\/v2\/(?:posts|article|articles|story|stories|news|pages)\/(\d{5,12})[^>]*>/i) ||
      linkHeader.match(/[?&]p=(\d{5,12})/i);
    if (match) return match[1];
  }

  return null;
}

export function extractPostIdFromHtmlHead(html: string): string | null {
  if (!html) return null;
  const match =
    html.match(/<link[^>]+rel=["']shortlink["'][^>]+href=["'][^"']*[?&]p=(\d{5,12})/i) ||
    html.match(/<link[^>]+href=["'][^"']*[?&]p=(\d{5,12})["'][^>]+rel=["']shortlink["']/i) ||
    html.match(/<link[^>]+rel=["']alternate["'][^>]+href=["'][^"']*\/wp-json\/wp\/v2\/(?:posts|article|articles|story|stories|news|pages)\/(\d{5,12})/i) ||
    html.match(/<link[^>]+rel=["']https:\/\/api\.w\.org\/["'][^>]*>[\s\S]{0,400}?\/wp\/v2\/(?:posts|article|articles|story|stories|news|pages)\/(\d{5,12})/i) ||
    html.match(/\/wp-json\/wp\/v2\/(?:posts|article|articles|story|stories|news|pages)\/(\d{5,12})/i) ||
    html.match(/postid-(\d{5,12})/i) ||
    html.match(/data-post-id=["'](\d{5,12})["']/i) ||
    html.match(/["']post_id["']\s*[:=]\s*["']?(\d{5,12})/i);
  return match ? match[1] : null;
}

export function buildNypRestEndpoint(options: {
  articleInput: string;
  apiBaseUrl?: string;
  apiKey?: string;
  discoveredPostId?: string | null;
}): string | null {
  const input = options.articleInput.trim();
  const key = (options.apiKey || '').trim();

  // Case 1: The user pasted a full wp-json REST URL directly as the article link
  if (/\/wp-json\//i.test(input)) {
    try {
      const u = new URL(input);
      if (key && !u.searchParams.get('api_key')) {
        u.searchParams.set('api_key', key);
      }
      return u.toString();
    } catch {
      return input;
    }
  }

  const base = (options.apiBaseUrl || '').trim();
  if (!base) return null;

  const postId = options.discoveredPostId || extractNypPostId(input);
  const slug = extractSlugFromNypUrl(input);

  // Clean trailing ?api_key= placeholder if user pasted the example template directly
  const cleanedBase = base.replace(/\?api_key=.*$/i, '').replace(/\/+$/, '');

  // Support templates with {id} or {slug} — never fall through with literal placeholders
  if (cleanedBase.includes('{id}')) {
    if (!postId) return null;
    const u = new URL(cleanedBase.replace('{id}', encodeURIComponent(postId)));
    if (key) u.searchParams.set('api_key', key);
    return u.toString();
  }
  if (cleanedBase.includes('{slug}')) {
    if (!slug) return null;
    const u = new URL(cleanedBase.replace('{slug}', encodeURIComponent(slug)));
    if (key) u.searchParams.set('api_key', key);
    return u.toString();
  }

  // Support NYP v1.4 endpoint e.g. https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?api_key=
  if (/\/posts\/ids(?:\/\d+)?$/i.test(cleanedBase)) {
    if (!postId) return null;
    const prefix = cleanedBase.replace(/\/\d+$/, '');
    const u = new URL(`${prefix}/${encodeURIComponent(postId)}`);
    if (key) u.searchParams.set('api_key', key);
    return u.toString();
  }

  // Support base domain or /wp-json/nypost/v1.4
  if (/\/wp-json\/nypost\/v[\d.]+$/i.test(cleanedBase) && postId) {
    const u = new URL(`${cleanedBase}/posts/ids/${encodeURIComponent(postId)}`);
    if (key) u.searchParams.set('api_key', key);
    return u.toString();
  }

  // Fallback standard WP v2 slug endpoint
  if (slug) {
    const wpEndpoint = cleanedBase.includes('/wp-json/')
      ? cleanedBase
      : `${cleanedBase}/wp-json/wp/v2/posts`;
    const u = new URL(wpEndpoint);
    u.searchParams.set('slug', slug);
    u.searchParams.set('_embed', '1');
    if (key) u.searchParams.set('api_key', key);
    return u.toString();
  }

  return null;
}

const NON_ARTICLE_URL_PATTERNS: Array<{ pattern: RegExp; context: MediaContext; reason: string }> = [
  { pattern: /gravatar\.com|avatar|author-photo|byline|headshot|staff-pic/i, context: 'author', reason: 'Author headshot or profile avatar' },
  { pattern: /recirc|related-posts|trending|most-popular|read-next|more-stories|recommended/i, context: 'recirculation', reason: 'Recirculation module thumbnail' },
  { pattern: /doubleclick|googlesyndication|adserver|pixel|1x1|spacer|tracking|beacon|analytics/i, context: 'ad', reason: 'Tracking pixel or advertisement asset' },
  { pattern: /logo|favicon|sprite|social-icon|share-btn|facebook|twitter|instagram|whatsapp|badge/i, context: 'icon', reason: 'Site logo, UI badge, or social sharing icon' },
];

const NON_ARTICLE_ATTR_PATTERNS: Array<{ pattern: RegExp; context: MediaContext; reason: string }> = [
  { pattern: /\b(author|byline|avatar|reporter-bio|columnist)\b/i, context: 'author', reason: 'Located inside author byline container' },
  { pattern: /\b(recirc|recirculation|related|more-from|trending|popular|sidebar|widget|promo-box|read-next)\b/i, context: 'recirculation', reason: 'Located inside recirculation or related-stories module' },
  { pattern: /\b(ad-unit|advertisement|sponsored|newsletter-signup|footer-logo)\b/i, context: 'ad', reason: 'Promotional or ad module element' },
];

export function decodeHtmlEntities(input: string): string {
  return (input || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#0*38;/g, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*34;/g, '"')
    .replace(/&#0*39;|&rsquo;|&lsquo;|&#8217;|&#8216;/gi, "'")
    .replace(/&ldquo;|&rdquo;|&#8220;|&#8221;/gi, '"')
    .replace(/&mdash;|&#8212;/gi, '—')
    .replace(/&ndash;|&#8211;/gi, '–')
    .replace(/&hellip;|&#8230;/gi, '…');
}

export function classifyMediaCandidate(input: {
  url: string;
  alt?: string;
  caption?: string;
  credit?: string;
  className?: string;
  surroundingText?: string;
  isFeatured?: boolean;
}): { context: MediaContext; keep: boolean; reason: string } {
  const url = (input.url || '').trim();
  if (!url || !/^https:\/\//i.test(url)) {
    return {
      context: 'icon',
      keep: false,
      reason: 'Non-HTTPS or inline data URI placeholder rather than a hosted story photo',
    };
  }
  if (/\.(svg|ico)(\?|$)/i.test(url)) {
    return { context: 'icon', keep: false, reason: 'Vector/icon asset rather than story photography' };
  }

  for (const rule of NON_ARTICLE_URL_PATTERNS) {
    if (rule.pattern.test(url)) {
      return { context: rule.context, keep: false, reason: rule.reason };
    }
  }

  const attrText = `${input.className || ''} ${input.alt || ''} ${input.surroundingText || ''}`;
  for (const rule of NON_ARTICLE_ATTR_PATTERNS) {
    if (rule.pattern.test(attrText)) {
      return { context: rule.context, keep: false, reason: rule.reason };
    }
  }

  const sizeMatch = url.match(/[?&](?:w|width|h|height)=(\d+)/i) || url.match(/-(\d{2,4})x(\d{2,4})\./i);
  if (sizeMatch) {
    const dim = Number(sizeMatch[1]);
    if (dim > 0 && dim < 160) {
      return { context: 'icon', keep: false, reason: `Small thumbnail (${dim}px) below editorial story photo threshold` };
    }
  }

  if (input.isFeatured) {
    return { context: 'hero', keep: true, reason: 'Featured lead photograph attached to the article' };
  }

  return { context: 'inline', keep: true, reason: 'Story-body media asset verified as relevant to article narrative' };
}

export function extractImagesFromHtml(html: string, baseUrl?: string): MediaCandidate[] {
  const results: MediaCandidate[] = [];
  const seen = new Set<string>();
  const imgTagRegex = /<img\b([^>]*?)>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = imgTagRegex.exec(html)) !== null) {
    const attrs = match[1] || '';
    const srcMatch =
      attrs.match(/\b(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i);
    if (!srcMatch) continue;

    let resolvedUrl = decodeHtmlEntities(srcMatch[1].trim());
    if (resolvedUrl.startsWith('//')) {
      resolvedUrl = `https:${resolvedUrl}`;
    } else if (resolvedUrl.startsWith('/') && baseUrl) {
      try {
        resolvedUrl = new URL(resolvedUrl, baseUrl).toString();
      } catch {
        // leave relative if invalid baseUrl
      }
    }

    if (seen.has(resolvedUrl)) continue;
    seen.add(resolvedUrl);

    const alt = (attrs.match(/\balt=["']([^"']*)["']/i)?.[1] || '').trim();
    const className = (attrs.match(/\bclass=["']([^"']*)["']/i)?.[1] || '').trim();

    const start = Math.max(0, match.index - 180);
    const end = Math.min(html.length, match.index + match[0].length + 240);
    const surrounding = html.slice(start, end);
    const figcaptionMatch = surrounding.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
    const caption = figcaptionMatch
      ? figcaptionMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      : '';

    const classification = classifyMediaCandidate({
      url: resolvedUrl,
      alt,
      caption,
      className,
      surroundingText: surrounding.replace(/<[^>]+>/g, ' '),
      isFeatured: idx === 0,
    });

    idx += 1;
    results.push({
      id: `media-${idx}`,
      url: resolvedUrl,
      alt: alt || caption || 'Article media',
      caption: caption || alt,
      credit: '',
      context: classification.context,
      keep: classification.keep,
      reason: classification.reason,
    });
  }

  return results;
}

export function stripHtmlToParagraphs(html: string): string[] {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ');

  const paragraphs: string[] = [];
  const pRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let m: RegExpExecArray | null;
  while ((m = pRegex.exec(cleaned)) !== null) {
    const text = m[1]
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&rsquo;|&lsquo;/gi, "'")
      .replace(/&ldquo;|&rdquo;/gi, '"')
      .replace(/&mdash;/gi, '—')
      .replace(/\s+/g, ' ')
      .trim();

    if (text.length >= 25 && !/^(subscribe|sign up|read more|advertisement|recommended)/i.test(text)) {
      paragraphs.push(text);
    }
  }
  return paragraphs;
}
