import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBytes,
  getWebIndexUrl,
  isLoopbackUrl,
  isSafeHttpUrl,
  normalizeCloudFrontBuildUrl,
  parseMiddlewareBuildResponse,
} from './middlewareResponse.ts';

const SAMPLE_RESPONSE = {
  buildId: 'c1ac2e87b0a810b3',
  editionId: 'morning-report-42953897',
  audience: 'Morning Report',
  topicName: 'Grand Central Rush Hour Surge',
  schemaVersion: '1.1',
  editorialDirection: {
    prompt: 'Open with the Grand Central morning rush numbers.',
    audienceVoice: 'Full verbatim NYP reporting.',
    styleGuide: {
      sha256: '5e6acf19d3c8098b4c56622b7a8afead9101264ba629a5346f031d63c24d86b7',
      chars: 52,
    },
    layoutGuide: {
      sha256: 'dc7cb374febde3fae1cdbdd6e2a6e605b00c993a72b7e4b2c37cfcfe0fb37f59',
      chars: 48,
    },
    visualDirection: {
      tone: 'calm, desaturated, easy-on-the-eyes editorial palette',
      setting: 'subway-tunnel',
      carrierMotif: 'train',
      mechanic: 'route-transit',
      motionSummary: 'Moves an express train along the station line.',
    },
  },
  visualPlan: {
    palette: 'muted',
    tone: 'calm, desaturated, easy-on-the-eyes editorial palette',
    scenes: [
      {
        type: 'route-map',
        mechanic: 'route-transit',
        setting: 'subway-tunnel',
        carrierMotif: 'train',
        motionSummary: 'Moves an express train along the station line.',
        facts: [],
        status: 'planned: not filmed (filming is not built yet)',
      },
    ],
  },
  generatedAt: '2026-12-30T19:28:32+00:00',
  articles: [
    {
      id: 'art-1',
      postId: '42953897',
      articleUrl: 'https://nypost.com/2026/12/30/metro/mta-grand-central-commuter-surge-hits-post-pandemic-high/',
      articleHash: '554363abb6b2a1051b4ec6829d9d7052a1936fcd929aaaef20a5a434e797e3ab',
    },
  ],
  createdAt: '2026-12-30T19:34:43.122478+00:00',
  status: 'built',
  checks: {
    request: true,
    words: true,
  },
  warnings: [
    'art-1: bodyParagraphs[0] is not found in restApiResponse.content',
    'editorialDirection.prompt mentions $9, which no article contains: it cannot be shown',
    "scene 'route-map' has no fact references yet: an editor must add them before filming",
  ],
  fileNames: [
    'checks/report.json',
    'email/gmail.html',
    'manifest.json',
    'request.json',
    'web/index.html',
  ],
  sizes: {
    'request.json': 4816,
    'checks/report.json': 346,
    'email/gmail.html': 1641,
    'web/index.html': 1641,
  },
  files: {
    'checks/report.json': 'https://127.0.0.1:9297/newsletter-builds-local/checks/report.json?sig=1',
    'email/gmail.html': 'https://127.0.0.1:9297/newsletter-builds-local/email/gmail.html?sig=2',
    'manifest.json': 'https://127.0.0.1:9297/newsletter-builds-local/manifest.json?sig=3',
    'request.json': 'https://127.0.0.1:9297/newsletter-builds-local/request.json?sig=4',
    'web/index.html': 'https://127.0.0.1:9297/newsletter-builds-local/web/index.html?sig=5',
  },
};

test('parseMiddlewareBuildResponse validates exact middleware response contract', () => {
  const result = parseMiddlewareBuildResponse(JSON.stringify(SAMPLE_RESPONSE));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.buildId, 'c1ac2e87b0a810b3');
  assert.equal(result.data.editionId, 'morning-report-42953897');
  assert.equal(result.data.status, 'built');
  assert.equal(result.data.checks?.request, true);
  assert.equal(result.data.checks?.words, true);
  assert.equal(result.data.warnings?.length, 3);
  assert.equal(result.data.sizes?.['web/index.html'], 1641);
  assert.equal(
    getWebIndexUrl(result.data),
    'https://127.0.0.1:9297/newsletter-builds-local/web/index.html?sig=5'
  );
});

test('parseMiddlewareBuildResponse strips unsafe non-http(s) URLs and rejects invalid payloads', () => {
  const withUnsafe = {
    ...SAMPLE_RESPONSE,
    files: {
      'web/index.html': 'javascript:alert(1)',
      'manifest.json': 'https://example.com/manifest.json',
    },
  };
  const parsed = parseMiddlewareBuildResponse(withUnsafe);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(getWebIndexUrl(parsed.data), null);
    assert.equal(parsed.data.files?.['manifest.json'], 'https://example.com/manifest.json');
  }

  assert.equal(parseMiddlewareBuildResponse('not json').ok, false);
  assert.equal(parseMiddlewareBuildResponse({}).ok, false);
  assert.equal(parseMiddlewareBuildResponse({ buildId: 'a' }).ok, false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>'), false);
  assert.equal(isSafeHttpUrl('https://nypost.com'), true);
});

test('formatBytes formats byte sizes cleanly', () => {
  assert.equal(formatBytes(346), '346 B');
  assert.equal(formatBytes(1641), '1.6 KB');
  assert.equal(formatBytes(4816), '4.7 KB');
  assert.equal(formatBytes(undefined), '—');
});

test('normalizeCloudFrontBuildUrl and isLoopbackUrl handle CloudFront and local URLs', () => {
  assert.equal(
    normalizeCloudFrontBuildUrl('d111111abcdef8.cloudfront.net/build'),
    'https://d111111abcdef8.cloudfront.net/build'
  );
  assert.equal(
    normalizeCloudFrontBuildUrl('https://d111111abcdef8.cloudfront.net/api/build'),
    'https://d111111abcdef8.cloudfront.net/api/build'
  );
  assert.equal(normalizeCloudFrontBuildUrl('   '), '');
  assert.equal(isLoopbackUrl('https://127.0.0.1:9297/file.html'), true);
  assert.equal(isLoopbackUrl('http://localhost:3000/build'), true);
  assert.equal(isLoopbackUrl('https://d111111abcdef8.cloudfront.net/build'), false);
});
