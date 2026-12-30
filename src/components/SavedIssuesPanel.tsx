import React, { useState } from 'react';
import { FolderOpen, Trash2 } from 'lucide-react';
import { AUDIENCES, type AudienceName, type SavedBuildRecord } from '../types/newsletter';

interface SavedIssuesPanelProps {
  builds: SavedBuildRecord[];
  onLoadBuild: (build: SavedBuildRecord) => void;
  onDeleteBuild: (id: string) => void;
  isCloudSynced: boolean;
}

export const SavedIssuesPanel: React.FC<SavedIssuesPanelProps> = ({
  builds,
  onLoadBuild,
  onDeleteBuild,
  isCloudSynced,
}) => {
  const [filterAudience, setFilterAudience] = useState<'All' | AudienceName>('All');

  const filtered = builds.filter((b) =>
    filterAudience === 'All' ? true : b.audience === filterAudience
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9c403c]">
            Build Archive
          </p>
          <h1 className="font-editorial text-3xl font-bold text-[#1e242b] mt-1">
            Saved Newsletter Builds
          </h1>
          <p className="text-sm text-[#524E47] mt-1">
            {isCloudSynced
              ? 'Synced with your Firestore workspace.'
              : 'Stored in this browser. Sign in via Connections to sync across devices.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAE5DC]">
          <button
            type="button"
            onClick={() => setFilterAudience('All')}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filterAudience === 'All' ? 'bg-white text-[#1e242b]' : 'text-[#524E47]'
            }`}
          >
            All Audiences
          </button>
          {AUDIENCES.map((aud) => (
            <button
              key={aud}
              type="button"
              onClick={() => setFilterAudience(aud)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterAudience === aud ? 'bg-white text-[#1e242b]' : 'text-[#524E47]'
              }`}
            >
              {aud}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E0D8] p-12 text-center">
          <h2 className="font-editorial text-xl font-bold text-[#1e242b]">
            No saved builds yet
          </h2>
          <p className="text-sm text-[#6E6A63] mt-2">
            Click Generate Newsletter in Studio to build via your middleware, then click Save Build.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E0D8] divide-y divide-[#E5E0D8]">
          {filtered.map((b) => (
            <div
              key={b.id}
              className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6A63]">
                  <span className="font-semibold text-[#9c403c]">{b.audience}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="font-mono-tabular">{b.editionId}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="font-mono-tabular">build {b.buildId}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="font-mono-tabular">
                    {new Date(b.updatedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <h3 className="font-editorial text-lg font-bold text-[#1e242b] truncate">
                  {b.topicName}
                </h3>
                <p className="text-xs text-[#524E47] truncate">
                  Status: {b.response?.status || b.status}
                  {b.response?.warnings?.length
                    ? ` · ${b.response.warnings.length} warning${b.response.warnings.length === 1 ? '' : 's'}`
                    : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadBuild(b)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#27323e] text-[#f4f2ec] hover:bg-[#1d242c] transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Open in Studio
                </button>
                <button
                  type="button"
                  aria-label={`Delete '${b.topicName}'`}
                  onClick={() => onDeleteBuild(b.id)}
                  className="p-2 border border-[#D6D0C4] text-[#524E47] hover:text-[#9c403c] hover:border-[#9c403c] transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
