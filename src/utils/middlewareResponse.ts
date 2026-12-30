import type { MiddlewareBuildResponse } from '../types/newsletter.ts';

export function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isLoopbackUrl(raw: string): boolean {
  try {
    const host = new URL(raw.trim()).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

export function normalizeCloudFrontBuildUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function formatBytes(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getWebIndexUrl(response: MiddlewareBuildResponse | null): string | null {
  if (!response?.files) return null;
  const candidate = response.files['web/index.html'];
  return isSafeHttpUrl(candidate) ? candidate.trim() : null;
}

export function parseMiddlewareBuildResponse(
  input: unknown
): { ok: true; data: MiddlewareBuildResponse } | { ok: false; error: string } {
  let obj: unknown = input;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return { ok: false, error: 'Paste a middleware build response JSON object first.' };
    }
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return { ok: false, error: 'Invalid JSON syntax. Check commas, quotes, and brackets.' };
    }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, error: 'Middleware response must be a JSON object.' };
  }

  const record = obj as Record<string, unknown>;
  const buildId = typeof record.buildId === 'string' ? record.buildId.trim() : '';
  const editionId = typeof record.editionId === 'string' ? record.editionId.trim() : '';
  const status = typeof record.status === 'string' ? record.status.trim() : '';

  if (!buildId) {
    return { ok: false, error: 'Missing required string field: buildId.' };
  }
  if (!editionId) {
    return { ok: false, error: 'Missing required string field: editionId.' };
  }
  if (!status) {
    return { ok: false, error: 'Missing required string field: status.' };
  }

  const cleanFiles: Record<string, string> = {};
  if (record.files && typeof record.files === 'object' && !Array.isArray(record.files)) {
    for (const [k, v] of Object.entries(record.files as Record<string, unknown>)) {
      if (isSafeHttpUrl(v)) {
        cleanFiles[k] = v.trim();
      }
    }
  }

  const cleanSizes: Record<string, number> = {};
  if (record.sizes && typeof record.sizes === 'object' && !Array.isArray(record.sizes)) {
    for (const [k, v] of Object.entries(record.sizes as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleanSizes[k] = v;
      }
    }
  }

  const cleanChecks: Record<string, boolean> = {};
  if (record.checks && typeof record.checks === 'object' && !Array.isArray(record.checks)) {
    for (const [k, v] of Object.entries(record.checks as Record<string, unknown>)) {
      if (typeof v === 'boolean') {
        cleanChecks[k] = v;
      }
    }
  }

  const warnings = Array.isArray(record.warnings)
    ? record.warnings.filter((w): w is string => typeof w === 'string')
    : [];

  const fileNames = Array.isArray(record.fileNames)
    ? record.fileNames.filter((f): f is string => typeof f === 'string')
    : Object.keys(cleanFiles);

  const data: MiddlewareBuildResponse = {
    buildId,
    editionId,
    audience: typeof record.audience === 'string' ? record.audience : 'Morning Report',
    topicName: typeof record.topicName === 'string' ? record.topicName : editionId,
    schemaVersion: typeof record.schemaVersion === 'string' ? record.schemaVersion : '1.1',
    editorialDirection:
      record.editorialDirection && typeof record.editorialDirection === 'object'
        ? (record.editorialDirection as MiddlewareBuildResponse['editorialDirection'])
        : undefined,
    visualPlan:
      record.visualPlan && typeof record.visualPlan === 'object'
        ? (record.visualPlan as MiddlewareBuildResponse['visualPlan'])
        : undefined,
    generatedAt: typeof record.generatedAt === 'string' ? record.generatedAt : undefined,
    articles: Array.isArray(record.articles)
      ? (record.articles as MiddlewareBuildResponse['articles'])
      : undefined,
    createdAt: typeof record.createdAt === 'string' ? record.createdAt : undefined,
    status,
    checks: Object.keys(cleanChecks).length > 0 ? cleanChecks : undefined,
    warnings,
    fileNames,
    sizes: Object.keys(cleanSizes).length > 0 ? cleanSizes : undefined,
    files: Object.keys(cleanFiles).length > 0 ? cleanFiles : undefined,
  };

  return { ok: true, data };
}
