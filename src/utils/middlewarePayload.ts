import type {
  AudienceName,
  GlobalGuides,
  MiddlewarePayloadV1_1,
  NewsletterDraft,
  ParsedArticle,
} from '../types/newsletter.ts';
import {
  extractNypPostId,
  extractSlugFromNypUrl,
} from './nypMediaFilter.ts';
import {
  inferStoryMotionPlan,
  resolveDraftMotionAndPalette,
} from './storyTheme.ts';

export const MIDDLEWARE_VISUAL_TONE =
  'calm, desaturated, easy-on-the-eyes editorial palette';

/**
 * Strips query credentials (api_key, key, token, etc.) from a REST endpoint URL
 * so secrets are never forwarded to downstream middleware services.
 */
export function stripApiKeyFromUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    for (const key of ['api_key', 'apikey', 'key', 'token', 'access_token']) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return rawUrl
      .trim()
      .replace(/([?&])(api_key|apikey|key|token|access_token)=[^&]*/gi, '')
      .replace(/\?$/, '')
      .replace(/\?&/, '?');
  }
}

export interface BuildMiddlewarePayloadParams {
  audience: AudienceName;
  topicName: string;
  editorPrompt: string;
  guides: GlobalGuides;
  articleUrls: string[];
  parsedArticles: ParsedArticle[];
  draft?: NewsletterDraft | null;
  generatedAt?: string;
}

function extractWpStringField(field: unknown): string {
  if (typeof field === 'string') return field;
  if (field && typeof field === 'object') {
    const rec = field as { decoded?: unknown; rendered?: unknown };
    if (typeof rec.decoded === 'string') return rec.decoded;
    if (typeof rec.rendered === 'string') return rec.rendered;
  }
  return '';
}

function stripTagsAndTrim(input: string): string {
  return input.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Normalizes WordPress/NYP v1.4 REST API objects so headline, content, dek,
 * byline, and section are always plain strings matching lfhs.nypost.com/v1/builds.
 */
export function normalizeRestApiResponseForMiddleware(
  raw: Record<string, unknown> | null | undefined,
  fallback: { title: string; subtitle: string; author: string; section: string }
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;

  const rawHeadline =
    (typeof raw.headline === 'string' && raw.headline.trim() ? raw.headline : '') ||
    extractWpStringField(raw.title) ||
    fallback.title ||
    '';

  const rawContent = extractWpStringField(raw.content) || extractWpStringField(raw.body);

  const rawAuthorNames = Array.isArray(raw.author_names)
    ? raw.author_names.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).join(', ')
    : '';
  const rawByline =
    (typeof raw.byline === 'string' && raw.byline.trim() ? raw.byline : '') ||
    rawAuthorNames ||
    fallback.author ||
    '';

  const rawSection =
    (typeof raw.section === 'string' && raw.section.trim() ? raw.section : '') ||
    fallback.section ||
    '';

  const cleanHeadline = stripTagsAndTrim(rawHeadline);
  const cleanDek = stripTagsAndTrim(
    fallback.subtitle || extractWpStringField(raw.dek) || extractWpStringField(raw.excerpt)
  );

  return {
    ...raw,
    headline: cleanHeadline,
    content: rawContent,
    dek: cleanDek,
    byline: rawByline.trim(),
    section: rawSection.trim(),
  };
}

/**
 * Maps current editor inputs, global guides, raw NYP REST API responses,
 * stripped media, and story-native visual direction to the v1.1 middleware contract.
 */
export function buildMiddlewarePayload(
  params: BuildMiddlewarePayloadParams
): MiddlewarePayloadV1_1 {
  const {
    audience,
    topicName,
    editorPrompt,
    guides,
    articleUrls,
    parsedArticles,
    draft,
    generatedAt,
  } = params;

  const cleanLinks = Array.from(
    new Set(
      [
        ...articleUrls.map((u) => u.trim()).filter(Boolean),
        ...parsedArticles.map((a) => a.url.trim()).filter(Boolean),
      ]
    )
  );

  // Derive visual direction from the active draft if present, otherwise directly from inputs
  const motionPlan = draft
    ? resolveDraftMotionAndPalette(draft).motionPlan
    : inferStoryMotionPlan(
        [
          topicName,
          editorPrompt,
          ...parsedArticles.flatMap((a) => [
            a.title,
            a.subtitle,
            a.section,
            ...(a.bodyParagraphs || []).slice(0, 1),
          ]),
        ].join(' '),
        audience
      );

  const articles = parsedArticles.map((art, idx) => {
    const rawPostId =
      art.postId ??
      extractNypPostId(art.url) ??
      (art.restApiResponse && (art.restApiResponse.id || art.restApiResponse.ID)
        ? String(art.restApiResponse.id || art.restApiResponse.ID)
        : '');
    const postId = rawPostId ? String(rawPostId).trim() : '';

    const sanitizedEndpoint =
      stripApiKeyFromUrl(
        art.restApiEndpoint ||
          (postId
            ? `https://nypost.com/wp-json/nypost/v1.4/posts/ids/${postId}`
            : null)
      ) ?? '';

    const slug = art.slug || extractSlugFromNypUrl(art.url) || postId || `article-${idx + 1}`;

    const normalizedRestApiResponse = normalizeRestApiResponseForMiddleware(
      art.restApiResponse,
      {
        title: art.title,
        subtitle: art.subtitle,
        author: art.author,
        section: art.section,
      }
    );

    const safeTitle =
      normalizedRestApiResponse && typeof normalizedRestApiResponse.headline === 'string' && normalizedRestApiResponse.headline
        ? normalizedRestApiResponse.headline
        : art.title;
    const safeSubtitle =
      normalizedRestApiResponse && typeof normalizedRestApiResponse.dek === 'string'
        ? normalizedRestApiResponse.dek
        : art.subtitle;

    const keptMedia = [];
    const excludedMedia = [...(art.excludedMedia || [])];
    for (const item of art.keptMedia || []) {
      if (item.url && /^https:\/\//i.test(item.url.trim())) {
        keptMedia.push(item);
      } else {
        excludedMedia.push({
          ...item,
          keep: false,
          reason: item.reason || 'Excluded non-HTTPS or inline data URI placeholder.',
        });
      }
    }

    return {
      id: art.id || `art-${idx + 1}`,
      articleUrl: art.url,
      postId,
      slug,
      sourceMode: art.sourceMode,
      restApiEndpoint: sanitizedEndpoint,
      restApiResponse: normalizedRestApiResponse,
      parsed: {
        title: safeTitle,
        subtitle: safeSubtitle,
        author: art.author,
        publishedAt: art.publishedAt,
        section: art.section,
        bodyParagraphs: art.bodyParagraphs || [],
        keyQuotes: art.keyQuotes || [],
        keyFacts: art.keyFacts || [],
      },
      strippedMedia: {
        kept: keptMedia,
        excluded: excludedMedia,
      },
    };
  });

  return {
    schemaVersion: '1.1',
    generatedAt: generatedAt || new Date().toISOString(),
    audience,
    topicName: topicName.trim(),
    editorialDirection: {
      prompt: editorPrompt.trim(),
      styleGuide: guides.styleGuide,
      layoutGuide: guides.layoutGuide,
      audienceVoice: guides.audienceVoices[audience] || '',
      visualDirection: {
        tone: MIDDLEWARE_VISUAL_TONE,
        setting: motionPlan.setting,
        carrierMotif: motionPlan.carrierMotif,
        mechanic: motionPlan.mechanic,
        motionSummary: motionPlan.motionSummary,
      },
    },
    articleLinks: cleanLinks,
    articles,
  };
}
