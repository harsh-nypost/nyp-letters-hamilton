import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMiddlewarePayload,
  MIDDLEWARE_VISUAL_TONE,
  stripApiKeyFromUrl,
} from './middlewarePayload';
import { DEFAULT_GLOBAL_GUIDES } from './defaultGuides';
import type { ParsedArticle } from '../types/newsletter';

test('stripApiKeyFromUrl removes secret query params without mangling endpoint', () => {
  assert.equal(
    stripApiKeyFromUrl('https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?api_key=SECRET123'),
    'https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897'
  );
  assert.equal(
    stripApiKeyFromUrl('https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?foo=1&api_key=SECRET&bar=2'),
    'https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?foo=1&bar=2'
  );
  assert.equal(stripApiKeyFromUrl(null), null);
});

test('buildMiddlewarePayload outputs exact schemaVersion 1.1 shape with raw restApiResponse and stripped media', () => {
  const sampleArt: ParsedArticle = {
    id: 'art-1',
    url: 'https://nypost.com/2026/12/30/metro/mta-grand-central-commuter-surge-hits-post-pandemic-high/',
    postId: '42953897',
    slug: 'mta-grand-central-commuter-surge-hits-post-pandemic-high',
    title: 'Grand Central rush hour surge hits 4.3M daily riders as MTA eyes express upgrades',
    subtitle: 'Morning commuters packed Lexington Avenue platforms before 8:30 a.m. Tuesday.',
    author: 'Nolan Hicks',
    publishedAt: '2026-12-30T06:15:00Z',
    section: 'Metro',
    sourceMode: 'live-api',
    restApiEndpoint: 'https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?api_key=SHOULD_STRIP',
    restApiResponse: {
      id: 42953897,
      headline: 'Grand Central rush hour surge hits 4.3M daily riders as MTA eyes express upgrades',
      content: '<p>Raw body</p>',
    },
    bodyParagraphs: ['Straphangers pouring into Grand Central Terminal pushed weekday ridership to 4.3 million trips.'],
    keyQuotes: ['"The Lexington Avenue spine is carrying every ounce of that weight."'],
    keyFacts: ['4.3 million combined weekday trips'],
    keptMedia: [
      {
        id: 'nyp-lead-0',
        url: 'https://nypost.com/wp-content/uploads/grand-central-hero.jpg',
        caption: 'Grand Central concourse',
        credit: 'NY Post Photo',
        alt: 'Commuters',
        context: 'hero',
        keep: true,
        reason: 'Primary lead media',
      },
    ],
    excludedMedia: [
      {
        id: 'mr-ex-1',
        url: 'https://nypost.com/wp-content/uploads/authors/nolan-hicks-avatar.jpg',
        caption: 'Author headshot',
        credit: '',
        alt: 'Avatar',
        context: 'author',
        keep: false,
        reason: 'Excluded author byline avatar.',
      },
    ],
  };

  const payload = buildMiddlewarePayload({
    audience: 'Morning Report',
    topicName: 'Grand Central Rush Hour Surge',
    editorPrompt: 'Open with the Grand Central morning rush numbers.',
    guides: DEFAULT_GLOBAL_GUIDES,
    articleUrls: [sampleArt.url],
    parsedArticles: [sampleArt],
    generatedAt: '2026-12-30T19:28:32.000Z',
  });

  assert.equal(payload.schemaVersion, '1.1');
  assert.equal(payload.generatedAt, '2026-12-30T19:28:32.000Z');
  assert.equal(payload.audience, 'Morning Report');
  assert.equal(payload.topicName, 'Grand Central Rush Hour Surge');
  assert.equal(payload.editorialDirection.prompt, 'Open with the Grand Central morning rush numbers.');
  assert.equal(payload.editorialDirection.styleGuide, DEFAULT_GLOBAL_GUIDES.styleGuide);
  assert.equal(payload.editorialDirection.layoutGuide, DEFAULT_GLOBAL_GUIDES.layoutGuide);
  assert.equal(payload.editorialDirection.audienceVoice, DEFAULT_GLOBAL_GUIDES.audienceVoices['Morning Report']);
  assert.equal(payload.editorialDirection.visualDirection.tone, MIDDLEWARE_VISUAL_TONE);
  assert.equal(payload.editorialDirection.visualDirection.setting, 'subway-tunnel');
  assert.equal(payload.editorialDirection.visualDirection.carrierMotif, 'train');
  assert.equal(payload.editorialDirection.visualDirection.mechanic, 'route-transit');
  assert.deepEqual(payload.articleLinks, [sampleArt.url]);
  assert.equal(payload.articles.length, 1);

  const a = payload.articles[0];
  assert.equal(a.id, 'art-1');
  assert.equal(a.postId, '42953897');
  assert.equal(a.restApiEndpoint, 'https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897');
  assert.equal(a.restApiResponse?.headline, sampleArt.title);
  assert.equal(a.restApiResponse?.content, '<p>Raw body</p>');
  assert.equal(a.restApiResponse?.dek, sampleArt.subtitle);
  assert.equal(a.restApiResponse?.byline, sampleArt.author);
  assert.equal(a.restApiResponse?.section, sampleArt.section);
  assert.equal(a.parsed.title, sampleArt.title);
  assert.equal(a.parsed.bodyParagraphs.length, 1);
  assert.equal(a.strippedMedia.kept.length, 1);
  assert.equal(a.strippedMedia.excluded.length, 1);
});

test('buildMiddlewarePayload normalizes WP v1.4 REST objects and filters non-HTTPS kept media', () => {
  const wpArticle: ParsedArticle = {
    id: 'art-wp-1',
    url: 'https://nypost.com/2026/12/30/business/sample-story/',
    postId: '42951220',
    slug: 'sample-story',
    title: 'Sample headline',
    subtitle: 'Plain text dek.',
    author: 'Ariel Zilber',
    publishedAt: '2026-12-30T14:02:52Z',
    section: 'Business',
    sourceMode: 'live-api',
    restApiEndpoint: 'https://nypost.com/wp-json/nypost/v1.4/posts/ids/42951220',
    restApiResponse: {
      id: 42951220,
      headline: null,
      title: { rendered: 'Sample &#8217; headline', decoded: 'Sample ’ headline' },
      content: { rendered: '<p>Full article body.</p>', protected: false },
      excerpt: { rendered: '<p>Plain text dek.</p>\n', protected: false },
      author_names: ['Ariel Zilber'],
      section: 'Business',
    },
    bodyParagraphs: ['Full article body.'],
    keyQuotes: [],
    keyFacts: [],
    keptMedia: [
      {
        id: 'media-1',
        url: 'data:image/png;base64,iVBORw0KGgo=',
        caption: '',
        credit: '',
        alt: 'Placeholder',
        context: 'inline',
        keep: true,
        reason: 'Placeholder',
      },
      {
        id: 'media-2',
        url: 'https://nypost.com/wp-content/uploads/real-photo.jpg',
        caption: 'Real photo',
        credit: 'NY Post',
        alt: 'Real photo',
        context: 'hero',
        keep: true,
        reason: 'Lead photo',
      },
    ],
    excludedMedia: [],
  };

  const payload = buildMiddlewarePayload({
    audience: 'Morning Report',
    topicName: 'WP Normalization Check',
    editorPrompt: 'Summarize.',
    guides: DEFAULT_GLOBAL_GUIDES,
    articleUrls: [wpArticle.url],
    parsedArticles: [wpArticle],
  });

  const a = payload.articles[0];
  assert.equal(a.restApiResponse?.headline, 'Sample ’ headline');
  assert.equal(a.restApiResponse?.content, '<p>Full article body.</p>');
  assert.equal(a.restApiResponse?.dek, 'Plain text dek.');
  assert.equal(a.restApiResponse?.byline, 'Ariel Zilber');
  assert.equal(a.parsed.title, 'Sample ’ headline');
  assert.equal(a.parsed.subtitle, 'Plain text dek.');
  assert.equal(a.strippedMedia.kept.length, 1);
  assert.equal(a.strippedMedia.kept[0].id, 'media-2');
  assert.equal(a.strippedMedia.excluded.length, 1);
  assert.equal(a.strippedMedia.excluded[0].id, 'media-1');
});

test('buildMiddlewarePayload derives gala visualDirection from Page Six inputs even without a draft', () => {
  const galaArticle: ParsedArticle = {
    id: 'art-p6-1',
    url: 'https://pagesix.com/2026/12/30/celebrity-news/upper-east-side-winter-gala-seating-shakeup/',
    slug: 'upper-east-side-winter-gala-seating-shakeup',
    title: 'Last-minute seating swap sparks whispers at Upper East Side winter benefit',
    subtitle: 'Velvet ropes stayed busy past midnight as fashion insiders packed the townhouse.',
    author: 'Ian Mohr',
    publishedAt: '2026-12-30T05:30:00Z',
    section: 'Page Six',
    sourceMode: 'web-scrape',
    bodyParagraphs: ['Flashbulbs popped along East 79th Street as guests arrived in vintage couture.'],
    keyQuotes: [],
    keyFacts: [],
    keptMedia: [],
    excludedMedia: [],
  };

  const payload = buildMiddlewarePayload({
    audience: 'Page Six',
    topicName: 'Upper East Side Gala & After-Party Drama',
    editorPrompt: 'Spotlight the A-list seating swap under the chandeliers.',
    guides: DEFAULT_GLOBAL_GUIDES,
    articleUrls: [galaArticle.url],
    parsedArticles: [galaArticle],
  });

  assert.equal(payload.editorialDirection.visualDirection.setting, 'gala-ballroom');
  assert.equal(payload.editorialDirection.visualDirection.carrierMotif, 'spotlight');
  assert.equal(payload.articles[0].postId, '');
  assert.equal(payload.articles[0].restApiEndpoint, '');
  assert.equal(payload.articles[0].restApiResponse, null);
});
