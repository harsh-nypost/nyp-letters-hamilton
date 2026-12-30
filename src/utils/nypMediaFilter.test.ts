import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIXED_NYP_REST_API_TEMPLATE,
  buildNypRestEndpoint,
  classifyMediaCandidate,
  extractImagesFromHtml,
  extractNypPostId,
  extractPostIdFromHeaders,
  extractPostIdFromHtmlHead,
  extractSlugFromNypUrl,
  stripHtmlToParagraphs,
} from './nypMediaFilter';

test('extractSlugFromNypUrl extracts article slug cleanly', () => {
  assert.equal(
    extractSlugFromNypUrl(
      'https://nypost.com/2026/12/30/metro/mta-grand-central-commuter-surge-hits-post-pandemic-high/'
    ),
    'mta-grand-central-commuter-surge-hits-post-pandemic-high'
  );
  assert.equal(
    extractSlugFromNypUrl('https://pagesix.com/2026/12/30/celebrity-news/gala-drama.html?utm_source=x'),
    'gala-drama'
  );
  assert.equal(extractSlugFromNypUrl('not a url'), null);
});

test('extractNypPostId and buildNypRestEndpoint handle fixed NYP v1.4 REST API template', () => {
  assert.equal(
    extractNypPostId('https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?api_key='),
    '42953897'
  );
  assert.equal(extractNypPostId('42953897'), '42953897');

  const direct = buildNypRestEndpoint({
    articleInput: 'https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?api_key=',
    apiKey: 'secret-123',
  });
  assert.equal(
    direct,
    'https://nypost.com/wp-json/nypost/v1.4/posts/ids/42953897?api_key=secret-123'
  );

  const templated = buildNypRestEndpoint({
    articleInput: 'https://nypost.com/2026/12/30/metro/some-slug/',
    apiBaseUrl: FIXED_NYP_REST_API_TEMPLATE,
    apiKey: 'secret-123',
    discoveredPostId: '98765432',
  });
  assert.equal(
    templated,
    'https://nypost.com/wp-json/nypost/v1.4/posts/ids/98765432?api_key=secret-123'
  );
});

test('extractPostIdFromHeaders and extractPostIdFromHtmlHead pull post ID reliably', () => {
  const linkHeaders = new Headers({
    Link: '<https://nypost.com/?p=42953897>; rel=shortlink, <https://nypost.com/wp-json/wp/v2/posts/42953897>; rel="alternate"',
  });
  assert.equal(extractPostIdFromHeaders(linkHeaders), '42953897');

  const customHeaders = new Headers({ 'x-post-id': '42959999' });
  assert.equal(extractPostIdFromHeaders(customHeaders), '42959999');

  const nypArticleHeaders = new Headers({
    Link: '<https://nypost.com/wp-json/>; rel="https://api.w.org/", <https://nypost.com/wp-json/wp/v2/article/42953897>; rel="alternate"; title="JSON"; type="application/json", <https://wp.me/pb3Qpq-2UegN>; rel=shortlink',
  });
  assert.equal(extractPostIdFromHeaders(nypArticleHeaders), '42953897');

  const html = `<html><head><link rel="shortlink" href="https://nypost.com/?p=42951234" /></head><body class="single postid-42951234"></body></html>`;
  assert.equal(extractPostIdFromHtmlHead(html), '42951234');

  const nypArticleHtml = `<html><head><link rel="alternate" title="JSON" type="application/json" href="https://nypost.com/wp-json/wp/v2/article/42953897" /></head><body></body></html>`;
  assert.equal(extractPostIdFromHtmlHead(nypArticleHtml), '42953897');

  const missingId = buildNypRestEndpoint({
    articleInput: 'https://nypost.com/2026/12/30/metro/some-slug/',
    apiBaseUrl: FIXED_NYP_REST_API_TEMPLATE,
    apiKey: 'secret-123',
    discoveredPostId: null,
  });
  assert.equal(missingId, null);
});

test('classifyMediaCandidate excludes author avatars, recirc modules, ads, and tiny icons', () => {
  const authorImg = classifyMediaCandidate({
    url: 'https://nypost.com/wp-content/uploads/authors/john-doe-headshot.jpg',
    alt: 'John Doe',
  });
  assert.equal(authorImg.keep, false);
  assert.equal(authorImg.context, 'author');

  const recircImg = classifyMediaCandidate({
    url: 'https://nypost.com/wp-content/uploads/2026/12/other-story.jpg',
    className: 'recirc-thumbnail related-stories-img',
    alt: 'Read Next story',
  });
  assert.equal(recircImg.keep, false);
  assert.equal(recircImg.context, 'recirculation');

  const tinyThumb = classifyMediaCandidate({
    url: 'https://nypost.com/wp-content/uploads/2026/12/photo.jpg?w=80',
    alt: 'Tiny icon',
  });
  assert.equal(tinyThumb.keep, false);

  const heroPhoto = classifyMediaCandidate({
    url: 'https://nypost.com/wp-content/uploads/2026/12/subway-crowds.jpg?w=1200',
    alt: 'Commuters inside Grand Central Terminal',
    isFeatured: true,
  });
  assert.equal(heroPhoto.keep, true);
  assert.equal(heroPhoto.context, 'hero');
});

test('extractImagesFromHtml keeps story photos and filters recirculation/author images', () => {
  const html = `
    <figure><img src="/uploads/lead-scene.jpg?w=1200&#038;quality=90" alt="Main scene"><figcaption>Subway concourse</figcaption></figure>
    <div class="author-bio"><img src="https://secure.gravatar.com/avatar/123" alt="Reporter"></div>
    <div class="related-posts recirc-module"><img src="/uploads/other-story.jpg" alt="Trending"></div>
    <img src="data:image/png;base64,iVBORw0KGgo=" alt="Lazy placeholder">
  `;
  const media = extractImagesFromHtml(html, 'https://nypost.com/story/');
  assert.equal(media.length, 4);
  assert.equal(media[0].keep, true);
  assert.equal(media[0].url, 'https://nypost.com/uploads/lead-scene.jpg?w=1200&quality=90');
  assert.equal(media[1].keep, false);
  assert.equal(media[2].keep, false);
  assert.equal(media[3].keep, false);
});

test('stripHtmlToParagraphs removes scripts/recirc sidebars and extracts clean prose', () => {
  const html = `
    <script>console.log('ignored');</script>
    <aside class="recirc">Read more stories</aside>
    <p>First real news paragraph with enough characters to pass filter.</p>
    <p>Advertisement</p>
    <p>"Exact quote from the source reporting," officials said Tuesday.</p>
  `;
  const paragraphs = stripHtmlToParagraphs(html);
  assert.equal(paragraphs.length, 2);
  assert.match(paragraphs[0], /First real news paragraph/);
  assert.match(paragraphs[1], /Exact quote from the source reporting/);
});
