import React, { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { AUDIENCES, type AudienceName, type GlobalGuides } from '../types/newsletter';
import { DEFAULT_GLOBAL_GUIDES } from '../utils/defaultGuides';

interface GlobalGuidesPanelProps {
  guides: GlobalGuides;
  onSaveGuides: (next: GlobalGuides) => Promise<void>;
  isCloudSynced: boolean;
}

export const GlobalGuidesPanel: React.FC<GlobalGuidesPanelProps> = ({
  guides,
  onSaveGuides,
  isCloudSynced,
}) => {
  const [draftGuides, setDraftGuides] = useState<GlobalGuides>(guides);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    try {
      await onSaveGuides(draftGuides);
      setSavedNotice(
        isCloudSynced
          ? 'Global guides saved to browser and synced to your Firestore cloud workspace.'
          : 'Global guides saved locally. Sign in via Connections to sync across devices.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraftGuides(DEFAULT_GLOBAL_GUIDES);
    setSavedNotice('Restored default guides in editor. Click Save Global Guides to apply.');
  };

  const updateVoice = (audience: AudienceName, value: string) => {
    setDraftGuides((prev) => ({
      ...prev,
      audienceVoices: {
        ...prev.audienceVoices,
        [audience]: value,
      },
    }));
  };

  return (
    <form onSubmit={handleSave} className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#C8102E]">
            Global Configuration
          </p>
          <h1 className="font-editorial text-3xl font-bold text-[#141413] mt-1">
            Global Style Guide &amp; Layout Blueprint
          </h1>
          <p className="text-sm text-[#524E47] mt-1">
            Applied automatically across Morning Report, Page Six, California Morning Report, and Sports.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#D6D0C4] bg-white text-[#141413] hover:bg-[#FAF9F6] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#C8102E] text-white hover:bg-[#A60D26] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Global Guides'}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="p-3 border border-emerald-700/30 bg-emerald-50 text-xs text-emerald-900">
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E0D8] p-5 space-y-2">
          <label htmlFor="global-style-guide" className="block text-sm font-semibold text-[#141413]">
            Global Style Guide
          </label>
          <p className="text-xs text-[#6E6A63]">
            Voice rules, source-word fidelity instructions, typography, color tokens, and media rules.
          </p>
          <textarea
            id="global-style-guide"
            rows={12}
            value={draftGuides.styleGuide}
            onChange={(e) =>
              setDraftGuides((prev) => ({ ...prev, styleGuide: e.target.value }))
            }
            className="w-full p-3 text-xs leading-relaxed border border-[#D6D0C4] bg-[#FAF9F6] text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div className="bg-white border border-[#E5E0D8] p-5 space-y-2">
          <label htmlFor="global-layout-guide" className="block text-sm font-semibold text-[#141413]">
            Global Layout Guide
          </label>
          <p className="text-xs text-[#6E6A63]">
            Defines module sequence from top masthead and animated unit down to quick hits and footer.
          </p>
          <textarea
            id="global-layout-guide"
            rows={12}
            value={draftGuides.layoutGuide}
            onChange={(e) =>
              setDraftGuides((prev) => ({ ...prev, layoutGuide: e.target.value }))
            }
            className="w-full p-3 text-xs leading-relaxed border border-[#D6D0C4] bg-[#FAF9F6] text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E5E0D8] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#141413]">
            Audience Voice Directives
          </h2>
          <p className="text-xs text-[#6E6A63]">
            Customize how the AI adapts cadence and framing for each newsletter brand.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AUDIENCES.map((aud) => (
            <div key={aud} className="space-y-1.5">
              <label
                htmlFor={`voice-${aud}`}
                className="block text-xs font-semibold text-[#141413]"
              >
                {aud}
              </label>
              <textarea
                id={`voice-${aud}`}
                rows={3}
                value={draftGuides.audienceVoices[aud] || ''}
                onChange={(e) => updateVoice(aud, e.target.value)}
                className="w-full p-2.5 text-xs leading-relaxed border border-[#D6D0C4] bg-[#FAF9F6] text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};
