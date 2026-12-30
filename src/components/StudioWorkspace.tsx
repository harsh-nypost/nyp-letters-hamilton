import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Send,
} from 'lucide-react';
import {
  AUDIENCES,
  type AudienceName,
  type GlobalGuides,
  type MiddlewareBuildResponse,
  type ParsedArticle,
  type SavedBuildRecord,
} from '../types/newsletter';
import { buildMiddlewarePayload } from '../utils/middlewarePayload';
import { getWebIndexUrl, parseMiddlewareBuildResponse } from '../utils/middlewareResponse';
import { WebPreviewPane } from './WebPreviewPane';

interface StudioWorkspaceProps {
  guides: GlobalGuides;
  middlewareBuildUrl: string;
  hasServerMiddlewareUrl: boolean;
  activeBuild: SavedBuildRecord | null;
  onChangeActiveBuild: (next: SavedBuildRecord | null) => void;
  onSaveBuild: (record: SavedBuildRecord) => Promise<void>;
  onOpenConnections: () => void;
}

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
  guides,
  middlewareBuildUrl,
  hasServerMiddlewareUrl,
  activeBuild,
  onChangeActiveBuild,
  onSaveBuild,
  onOpenConnections,
}) => {
  const [audience, setAudience] = useState<AudienceName>(
    activeBuild?.audience || 'Morning Report'
  );
  const [topicName, setTopicName] = useState(activeBuild?.topicName || '');
  const [urlsInput, setUrlsInput] = useState(
    activeBuild?.articleUrls ? activeBuild.articleUrls.join('\n') : ''
  );
  const [editorPrompt, setEditorPrompt] = useState(activeBuild?.editorPrompt || '');
  const [parsedArticles, setParsedArticles] = useState<ParsedArticle[]>([]);

  const [buildResponse, setBuildResponse] = useState<MiddlewareBuildResponse | null>(
    activeBuild?.response || null
  );
  const [webIndexHtml, setWebIndexHtml] = useState<string>(activeBuild?.webIndexHtml || '');
  const [isFetchingHtml, setIsFetchingHtml] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [isParsing, setIsParsing] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showExcludedFor, setShowExcludedFor] = useState<Record<string, boolean>>({});

  // Sync workspace fields when a saved build is loaded from Saved Builds
  useEffect(() => {
    if (!activeBuild) return;
    setAudience(activeBuild.audience);
    setTopicName(activeBuild.topicName);
    setUrlsInput((activeBuild.articleUrls || []).join('\n'));
    setEditorPrompt(activeBuild.editorPrompt || '');
    setBuildResponse(activeBuild.response);
    setWebIndexHtml(activeBuild.webIndexHtml || '');
    setFetchError(null);
  }, [activeBuild?.id]);

  const fetchWebHtml = async (resp: MiddlewareBuildResponse) => {
    const webUrl = getWebIndexUrl(resp);
    if (!webUrl) {
      setFetchError('No valid web/index.html URL was included in the build response.');
      return;
    }

    setIsFetchingHtml(true);
    setFetchError(null);
    try {
      const res = await fetch('/api/middleware/fetch-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: webUrl }),
      });
      const data = (await res.json()) as { html?: string; error?: string };
      if (!res.ok || !data.html) {
        setFetchError(
          data.error ||
            'Could not reach that signed URL from the server. Open it directly or paste the HTML source.'
        );
        return;
      }
      setWebIndexHtml(data.html);
    } catch (err) {
      setFetchError(
        err instanceof Error
          ? err.message
          : 'Network error fetching web/index.html.'
      );
    } finally {
      setIsFetchingHtml(false);
    }
  };

  const handleParseArticles = async () => {
    const urls = urlsInput
      .split(/\n+/)
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length === 0) {
      setErrorMsg('Paste at least one NYP article link or post ID to parse.');
      return;
    }

    setIsParsing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/articles/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls }),
      });
      const data = (await res.json()) as { articles?: ParsedArticle[]; error?: string };
      if (!res.ok || !data.articles) {
        setErrorMsg(data.error || 'Could not parse NYP articles.');
        return;
      }
      setParsedArticles(data.articles);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error parsing articles.');
    } finally {
      setIsParsing(false);
    }
  };

  const toggleMediaKeep = (articleId: string, mediaId: string, currentlyKept: boolean) => {
    setParsedArticles((prev) =>
      prev.map((art) => {
        if (art.id !== articleId) return art;
        if (currentlyKept) {
          const target = art.keptMedia.find((m) => m.id === mediaId);
          if (!target) return art;
          return {
            ...art,
            keptMedia: art.keptMedia.filter((m) => m.id !== mediaId),
            excludedMedia: [
              ...art.excludedMedia,
              { ...target, keep: false, reason: 'Excluded manually by editor' },
            ],
          };
        }
        const target = art.excludedMedia.find((m) => m.id === mediaId);
        if (!target) return art;
        return {
          ...art,
          excludedMedia: art.excludedMedia.filter((m) => m.id !== mediaId),
          keptMedia: [
            ...art.keptMedia,
            { ...target, keep: true, reason: 'Restored manually by editor' },
          ],
        };
      })
    );
  };

  const applyBuildResponse = (resp: MiddlewareBuildResponse, shouldFetchHtml = true) => {
    setBuildResponse(resp);
    setWebIndexHtml('');
    setFetchError(null);
    setSaveNotice(null);

    if (resp.topicName && !topicName.trim()) {
      setTopicName(resp.topicName);
    }
    if (
      resp.audience &&
      AUDIENCES.includes(resp.audience as AudienceName)
    ) {
      setAudience(resp.audience as AudienceName);
    }
    if (resp.editorialDirection?.prompt && !editorPrompt.trim()) {
      setEditorPrompt(resp.editorialDirection.prompt);
    }

    const urls = urlsInput
      .split(/\n+/)
      .map((u) => u.trim())
      .filter(Boolean);
    const record: SavedBuildRecord = {
      id: resp.editionId || resp.buildId,
      buildId: resp.buildId,
      editionId: resp.editionId,
      audience: AUDIENCES.includes(resp.audience as AudienceName)
        ? (resp.audience as AudienceName)
        : audience,
      topicName: resp.topicName || topicName.trim() || resp.editionId,
      editorPrompt: resp.editorialDirection?.prompt || editorPrompt.trim(),
      articleUrls:
        urls.length > 0
          ? urls
          : (resp.articles || []).map((a) => a.articleUrl).filter(Boolean),
      status: 'ready',
      response: resp,
      updatedAt: new Date().toISOString(),
    };
    onChangeActiveBuild(record);

    if (shouldFetchHtml) {
      void fetchWebHtml(resp);
    }
  };

  const handleBuildViaMiddleware = async () => {
    const urls = urlsInput
      .split(/\n+/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (!topicName.trim()) {
      setErrorMsg('Give your newsletter topic a name before generating.');
      return;
    }
    if (parsedArticles.length === 0 && urls.length === 0) {
      setErrorMsg('Paste at least one NYP article link or post ID before generating.');
      return;
    }
    if (!middlewareBuildUrl.trim() && !hasServerMiddlewareUrl) {
      setErrorMsg(
        'No middleware build endpoint is configured yet. Add your AWS CloudFront URL in Connections.'
      );
      return;
    }

    setIsBuilding(true);
    setErrorMsg(null);
    setSaveNotice(null);
    try {
      let articlesToSend = parsedArticles;
      if (articlesToSend.length === 0 && urls.length > 0) {
        const parseRes = await fetch('/api/articles/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls }),
        });
        const parseData = (await parseRes.json()) as { articles?: ParsedArticle[]; error?: string };
        if (!parseRes.ok || !parseData.articles || parseData.articles.length === 0) {
          setErrorMsg(parseData.error || 'Could not parse NYP articles.');
          return;
        }
        articlesToSend = parseData.articles;
        setParsedArticles(articlesToSend);
      }

      const payload = buildMiddlewarePayload({
        audience,
        topicName,
        editorPrompt,
        guides,
        articleUrls: urls,
        parsedArticles: articlesToSend,
      });

      const res = await fetch('/api/middleware/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpointUrl: middlewareBuildUrl.trim() || undefined,
          payload,
        }),
      });
      const data = (await res.json()) as { response?: unknown; error?: string };
      if (!res.ok || !data.response) {
        setErrorMsg(data.error || 'Middleware build request failed.');
        return;
      }
      const parsed = parseMiddlewareBuildResponse(data.response);
      if (!parsed.ok) {
        setErrorMsg(`Middleware returned an unexpected response: ${parsed.error}`);
        return;
      }
      applyBuildResponse(parsed.data, true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Network error calling middleware service.'
      );
    } finally {
      setIsBuilding(false);
    }
  };

  const handleSaveBuild = async () => {
    if (!buildResponse) return;
    setIsSaving(true);
    setSaveNotice(null);
    setErrorMsg(null);
    try {
      const urls = urlsInput
        .split(/\n+/)
        .map((u) => u.trim())
        .filter(Boolean);
      const record: SavedBuildRecord = {
        id: buildResponse.editionId || buildResponse.buildId,
        buildId: buildResponse.buildId,
        editionId: buildResponse.editionId,
        audience: AUDIENCES.includes(buildResponse.audience as AudienceName)
          ? (buildResponse.audience as AudienceName)
          : audience,
        topicName: topicName.trim() || buildResponse.topicName || buildResponse.editionId,
        editorPrompt: editorPrompt.trim() || buildResponse.editorialDirection?.prompt || '',
        articleUrls:
          urls.length > 0
            ? urls
            : (buildResponse.articles || []).map((a) => a.articleUrl).filter(Boolean),
        status: 'ready',
        response: buildResponse,
        webIndexHtml: webIndexHtml || undefined,
        updatedAt: new Date().toISOString(),
      };
      await onSaveBuild(record);
      onChangeActiveBuild(record);
      setSaveNotice('Build saved to archive.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save build.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Column: Editorial Inputs & Middleware Payload */}
      <div className="xl:col-span-5 space-y-5">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 border border-[#9c403c]/40 bg-[#9c403c]/5 text-xs text-[#6f2c29]"
          >
            {errorMsg}
          </div>
        )}

        {saveNotice && (
          <div className="p-3 border border-[#274c43]/30 bg-[#eef4f2] text-xs text-[#1f3b34]">
            {saveNotice}
          </div>
        )}

        {/* Step 1: Topic & Audience */}
        <section className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1e242b]">
              01. Topic &amp; Audience
            </h2>
          </div>

          <div>
            <label
              htmlFor="topic-name-input"
              className="block text-xs font-medium text-[#524E47] mb-1"
            >
              Topic Name
            </label>
            <input
              id="topic-name-input"
              type="text"
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              placeholder=""
              className="w-full px-3 py-2 text-sm border border-[#D6D0C4] bg-[#FAF9F6] text-[#1e242b] focus:outline-none focus:border-[#27323e]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#524E47] mb-1.5">
              Newsletter Audience
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {AUDIENCES.map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setAudience(aud)}
                  className={`px-3 py-2 text-xs font-medium text-left border transition-colors truncate ${
                    audience === aud
                      ? 'border-[#9c403c] bg-[#9c403c] text-[#f4f2ec]'
                      : 'border-[#D6D0C4] bg-[#FAF9F6] text-[#1e242b] hover:border-[#27323e]'
                  }`}
                >
                  {aud}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Step 2: NYP Articles & Deterministic Media Stripping */}
        <section className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1e242b]">
              02. NYP Source Articles &amp; Media Filter
            </h2>
            <span className="text-xs text-[#6E6A63] font-mono-tabular whitespace-nowrap shrink-0">
              {parsedArticles.length} parsed
            </span>
          </div>

          <div>
            <label
              htmlFor="article-urls-input"
              className="block text-xs font-medium text-[#524E47] mb-1"
            >
              Paste NYP Article Links, Post IDs, or WP REST URLs (one per line)
            </label>
            <textarea
              id="article-urls-input"
              rows={3}
              value={urlsInput}
              onChange={(e) => setUrlsInput(e.target.value)}
              placeholder=""
              className="w-full p-2.5 text-xs font-mono-tabular border border-[#D6D0C4] bg-[#FAF9F6] text-[#1e242b] focus:outline-none focus:border-[#27323e]"
            />
          </div>

          <button
            type="button"
            onClick={handleParseArticles}
            disabled={isParsing}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#27323e] text-[#f4f2ec] hover:bg-[#1d242c] disabled:opacity-60 transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            {isParsing ? 'Fetching NYP REST API & Filtering Media...' : 'Parse Articles & Story Media'}
          </button>

          {parsedArticles.length > 0 && (
            <div className="space-y-3 pt-1">
              {parsedArticles.map((art) => (
                <div
                  key={art.id}
                  className="p-3.5 border border-[#E5E0D8] bg-[#FAF9F6] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#6E6A63]">
                        {art.section} &middot; {art.author} &middot; {art.sourceMode}
                        {art.postId ? ` · #${art.postId}` : ''}
                      </p>
                      <h3 className="text-xs font-semibold text-[#1e242b] leading-snug mt-0.5">
                        {art.title}
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-[#1e242b] shrink-0">
                      {art.keptMedia.length} kept
                    </span>
                  </div>

                  {art.keptMedia.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-[#524E47] flex items-center gap-1">
                        <ImageIcon className="w-3 h-3 text-[#9c403c]" />
                        Kept Story Media
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        {art.keptMedia.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center gap-2.5 p-2 bg-white border border-[#E5E0D8]"
                          >
                            <img
                              src={m.url}
                              alt={m.alt}
                              referrerPolicy="no-referrer"
                              className="w-16 h-11 object-cover bg-[#EAE5DC] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] text-[#1e242b] truncate font-medium">
                                {m.caption || m.alt}
                              </p>
                              <p className="text-[10px] text-[#6E6A63] truncate">{m.reason}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleMediaKeep(art.id, m.id, true)}
                              className="text-[11px] text-[#6E6A63] hover:text-[#9c403c] shrink-0"
                            >
                              Exclude
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {art.excludedMedia.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setShowExcludedFor((p) => ({ ...p, [art.id]: !p[art.id] }))
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-[#6E6A63] hover:text-[#1e242b]"
                      >
                        <EyeOff className="w-3 h-3" />
                        {art.excludedMedia.length} non-story images filtered out
                        {showExcludedFor[art.id] ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>
                      {showExcludedFor[art.id] && (
                        <div className="mt-2 space-y-1.5">
                          {art.excludedMedia.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center justify-between gap-2 p-2 bg-white/70 border border-[#E5E0D8] text-[11px]"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-[#524E47]">
                                  {m.context}:
                                </span>{' '}
                                <span className="text-[#6E6A63]">{m.reason}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleMediaKeep(art.id, m.id, false)}
                                className="text-[#9c403c] hover:underline shrink-0"
                              >
                                Keep
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Step 3: Editorial Direction, JSON Payload & Middleware Build */}
        <section className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1e242b]">
              03. Editorial Direction &amp; Motion Prompt
            </h2>
            <span className="text-[11px] text-[#6E6A63]">Applies Global Guides</span>
          </div>

          <div>
            <label
              htmlFor="editor-prompt-input"
              className="block text-xs font-medium text-[#524E47] mb-1"
            >
              How should this newsletter look, weave, and move?
            </label>
            <textarea
              id="editor-prompt-input"
              rows={3}
              value={editorPrompt}
              onChange={(e) => setEditorPrompt(e.target.value)}
              placeholder=""
              className="w-full p-2.5 text-xs leading-relaxed border border-[#D6D0C4] bg-[#FAF9F6] text-[#1e242b] focus:outline-none focus:border-[#27323e]"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={handleBuildViaMiddleware}
              disabled={isBuilding}
              data-testid="generate-newsletter-btn"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#9c403c] text-[#f4f2ec] hover:bg-[#843431] disabled:opacity-60 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              {isBuilding ? 'Generating Newsletter...' : 'Generate Newsletter'}
            </button>
          </div>

          {!middlewareBuildUrl.trim() && !hasServerMiddlewareUrl && (
            <p className="text-[11px] text-[#6E6A63]">
              Middleware endpoint not set yet.{' '}
              <button
                type="button"
                onClick={onOpenConnections}
                className="text-[#9c403c] font-medium hover:underline"
              >
                Configure AWS CloudFront in Connections
              </button>
              .
            </p>
          )}
        </section>
      </div>

      {/* Right Column: Middleware web/index.html Preview */}
      <div className="xl:col-span-7 xl:sticky xl:top-6">
        <WebPreviewPane
          response={buildResponse}
          webIndexHtml={webIndexHtml}
          isFetchingHtml={isFetchingHtml}
          fetchError={fetchError}
          isSaving={isSaving}
          onChangeWebIndexHtml={setWebIndexHtml}
          onRefetchHtml={() => buildResponse && void fetchWebHtml(buildResponse)}
          onSaveBuild={handleSaveBuild}
        />
      </div>
    </div>
  );
};
