import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCode2,
  FileText,
  Monitor,
  RefreshCw,
  Smartphone,
  XCircle,
} from 'lucide-react';
import type { MiddlewareBuildResponse } from '../types/newsletter';
import {
  formatBytes,
  getWebIndexUrl,
  isSafeHttpUrl,
} from '../utils/middlewareResponse';

interface WebPreviewPaneProps {
  response: MiddlewareBuildResponse | null;
  webIndexHtml: string;
  isFetchingHtml: boolean;
  fetchError: string | null;
  isSaving: boolean;
  onChangeWebIndexHtml: (html: string) => void;
  onRefetchHtml: () => void;
  onSaveBuild: () => void;
}

export const WebPreviewPane: React.FC<WebPreviewPaneProps> = ({
  response,
  webIndexHtml,
  isFetchingHtml,
  fetchError,
  isSaving,
  onChangeWebIndexHtml,
  onRefetchHtml,
  onSaveBuild,
}) => {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [showWarnings, setShowWarnings] = useState(true);
  const [showArtifacts, setShowArtifacts] = useState(true);
  const [showHtmlPaste, setShowHtmlPaste] = useState(false);

  const webUrl = getWebIndexUrl(response);
  const warningCount = response?.warnings?.length ?? 0;
  const checkEntries = Object.entries(response?.checks || {});
  const primaryScene = response?.visualPlan?.scenes?.[0];

  const artifactNames = Array.from(
    new Set([
      ...(response?.fileNames || []),
      ...Object.keys(response?.files || {}),
    ])
  ).sort((a, b) => {
    if (a === 'web/index.html') return -1;
    if (b === 'web/index.html') return 1;
    return a.localeCompare(b);
  });

  return (
    <div className="bg-white border border-[#E5E0D8] flex flex-col">
      {/* Top Preview Toolbar */}
      <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#f3f1ec] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-4 h-4 text-[#9c403c] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1e242b] truncate">
              Email Preview
            </p>
            {response && (
              <p
                data-testid="build-meta-line"
                className="text-[11px] font-mono-tabular text-[#524E47] truncate"
              >
                {response.editionId} &middot; {response.buildId}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex border border-[#D6D0C4] bg-white">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-label="Desktop preview"
              className={`p-1.5 transition-colors ${
                viewport === 'desktop'
                  ? 'bg-[#27323e] text-[#f4f2ec]'
                  : 'text-[#524E47] hover:text-[#1e242b]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-label="Mobile preview"
              className={`p-1.5 transition-colors ${
                viewport === 'mobile'
                  ? 'bg-[#27323e] text-[#f4f2ec]'
                  : 'text-[#524E47] hover:text-[#1e242b]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>

          {response && (
            <button
              type="button"
              onClick={onSaveBuild}
              disabled={isSaving}
              data-testid="save-build-btn"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-[#9c403c] text-[#f4f2ec] hover:bg-[#843431] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              {isSaving ? 'Saving...' : 'Save Build'}
            </button>
          )}
        </div>
      </div>

      {/* Build Status / Checks / Visual Plan Strip */}
      {response && (
        <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#FAF9F6] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1e242b]">
                Status:
                <span className="font-mono-tabular uppercase text-[#274c43]">
                  {response.status}
                </span>
              </span>
              <span className="text-[#D6D0C4]" aria-hidden="true">|</span>
              <span className="text-[#524E47] font-mono-tabular">
                v{response.schemaVersion}
              </span>
              {response.sizes?.['web/index.html'] !== undefined && (
                <>
                  <span className="text-[#D6D0C4]" aria-hidden="true">|</span>
                  <span className="text-[#524E47] font-mono-tabular">
                    web/index.html: {formatBytes(response.sizes['web/index.html'])}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {checkEntries.map(([name, passed]) => (
                <span
                  key={name}
                  data-testid={`check-${name}`}
                  className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                    passed ? 'text-[#274c43]' : 'text-[#9c403c]'
                  }`}
                >
                  {passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {name}
                </span>
              ))}
              {webUrl && (
                <button
                  type="button"
                  onClick={onRefetchHtml}
                  disabled={isFetchingHtml}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#27323e] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isFetchingHtml ? 'animate-spin' : ''}`} />
                  Reload
                </button>
              )}
            </div>
          </div>

          {primaryScene && (
            <div className="p-2.5 bg-white border border-[#E5E0D8] text-[11px] text-[#524E47] space-y-0.5">
              <p className="font-semibold text-[#1e242b]">
                Visual Plan: {primaryScene.type} &middot; {primaryScene.setting} &middot;{' '}
                {primaryScene.carrierMotif} ({primaryScene.mechanic})
                {response.visualPlan?.palette ? ` · palette: ${response.visualPlan.palette}` : ''}
              </p>
              <p>{primaryScene.motionSummary}</p>
              {primaryScene.status && (
                <p className="text-[#6E6A63]">{primaryScene.status}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Warnings List */}
      {response && warningCount > 0 && (
        <div className="border-b border-[#E5E0D8] bg-[#f8f3e8]">
          <button
            type="button"
            onClick={() => setShowWarnings((prev) => !prev)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[#5c4318]"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#8a6523]" />
              {warningCount} Build {warningCount === 1 ? 'Warning' : 'Warnings'}
            </span>
            {showWarnings ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          {showWarnings && (
            <ul
              data-testid="build-warnings-list"
              className="px-4 pb-3 space-y-1 text-[11px] text-[#4f3a15] list-disc list-inside"
            >
              {response.warnings?.map((w, idx) => (
                <li key={idx} className="leading-relaxed">
                  {w}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Main Preview Stage */}
      <div className="p-4 sm:p-5 bg-[#ece9e2] min-h-[520px] flex flex-col items-center">
        {!response && !webIndexHtml ? (
          <div className="my-auto max-w-md text-center space-y-3 py-14">
            <img
              src="/assets/aistudio/letters-from-hamilton-1024_dfb24be8.png"
              alt="Letters from Hamilton"
              className="w-32 h-32 object-contain mx-auto"
            />
            <h3 className="font-editorial text-xl font-bold text-[#1e242b]">
              Quill at the ready.
            </h3>
            <p className="text-xs leading-relaxed text-[#524E47]">
              Drop in your links and editorial notes on the left, then click{' '}
              <strong>Generate Newsletter</strong> — Hamilton will take it from there.
            </p>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-3">
            {isFetchingHtml && (
              <div className="w-full p-3 bg-white border border-[#D6D0C4] text-xs text-[#524E47] flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#27323e]" />
                Fetching web/index.html from build storage...
              </div>
            )}

            {fetchError && (
              <div className="w-full p-3.5 bg-white border border-[#9c403c]/40 text-xs text-[#5e2a28] space-y-2">
                <p className="font-semibold">Could not fetch web/index.html automatically</p>
                <p className="text-[11px] leading-relaxed">{fetchError}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {webUrl && (
                    <a
                      href={webUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#27323e] hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open signed web/index.html URL
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowHtmlPaste((p) => !p)}
                    className="font-semibold text-[#9c403c] hover:underline"
                  >
                    {showHtmlPaste ? 'Hide HTML paste box' : 'Paste web/index.html source'}
                  </button>
                </div>
              </div>
            )}

            {showHtmlPaste && (
              <div className="w-full bg-white border border-[#D6D0C4] p-3 space-y-2">
                <label
                  htmlFor="paste-web-html"
                  className="block text-[11px] font-semibold text-[#1e242b]"
                >
                  Paste web/index.html contents to preview directly
                </label>
                <textarea
                  id="paste-web-html"
                  rows={5}
                  value={webIndexHtml}
                  onChange={(e) => onChangeWebIndexHtml(e.target.value)}
                  placeholder=""
                  className="w-full p-2 text-[11px] font-mono bg-[#FAF9F6] border border-[#D6D0C4] text-[#1e242b]"
                />
              </div>
            )}

            {webIndexHtml ? (
              <div
                className={`bg-white border border-[#D6D0C4] transition-all overflow-hidden ${
                  viewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
                }`}
              >
                <iframe
                  data-testid="web-index-iframe"
                  title="Middleware web/index.html newsletter preview"
                  sandbox="allow-scripts"
                  srcDoc={webIndexHtml}
                  className="w-full h-[640px] border-0 bg-white"
                />
              </div>
            ) : (
              !isFetchingHtml && (
                <div className="w-full bg-white border border-[#D6D0C4] p-8 text-center space-y-3">
                  <p className="text-xs text-[#524E47]">
                    Build metadata loaded. Preview <strong>web/index.html</strong> by reloading its
                    signed URL or pasting its HTML source.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {webUrl && (
                      <a
                        href={webUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#27323e] text-[#f4f2ec]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open web/index.html
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowHtmlPaste(true)}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#C9C2B6] bg-[#FAF9F6] text-[#1e242b] hover:bg-[#f3f1ec]"
                    >
                      Paste HTML Source
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Returned Build Files */}
      {response && artifactNames.length > 0 && (
        <div className="border-t border-[#E5E0D8] bg-white">
          <button
            type="button"
            onClick={() => setShowArtifacts((prev) => !prev)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[#1e242b] hover:bg-[#FAF9F6]"
          >
            <span>Build Files ({artifactNames.length})</span>
            {showArtifacts ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          {showArtifacts && (
            <div
              data-testid="build-files-list"
              className="divide-y divide-[#F0ECE4] border-t border-[#F0ECE4]"
            >
              {artifactNames.map((name) => {
                const fileUrl = response.files?.[name];
                const isPrimary = name === 'web/index.html';
                const safeHref = isSafeHttpUrl(fileUrl) ? fileUrl : null;
                return (
                  <div
                    key={name}
                    className={`px-4 py-2 flex items-center justify-between gap-3 text-xs ${
                      isPrimary ? 'bg-[#f3f1ec]' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isPrimary ? 'text-[#9c403c]' : 'text-[#6E6A63]'
                        }`}
                      />
                      <span
                        className={`font-mono-tabular truncate ${
                          isPrimary ? 'font-semibold text-[#1e242b]' : 'text-[#524E47]'
                        }`}
                      >
                        {name}
                      </span>
                      {isPrimary && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9c403c] shrink-0">
                          Main
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] font-mono-tabular text-[#6E6A63]">
                        {formatBytes(response.sizes?.[name])}
                      </span>
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#27323e] hover:underline"
                        >
                          Open
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
