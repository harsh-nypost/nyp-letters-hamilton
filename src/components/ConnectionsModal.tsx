import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  KeyRound,
  Link2,
  LogIn,
  LogOut,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { NypApiSettings } from '../types/newsletter';
import { normalizeCloudFrontBuildUrl } from '../utils/middlewareResponse';

interface ConnectionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiSettings: NypApiSettings;
  onSaveApiSettings: (next: NypApiSettings) => void;
  hasServerNypKey: boolean;
  hasServerMiddlewareUrl: boolean;
  hasServerMiddlewareKey: boolean;
  serverMiddlewareHost: string | null;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

interface PingResult {
  ok: boolean;
  message: string;
  viaCloudFront?: boolean;
  cfPop?: string;
}

export const ConnectionsModal: React.FC<ConnectionsModalProps> = ({
  isOpen,
  onClose,
  apiSettings,
  onSaveApiSettings,
  hasServerNypKey,
  hasServerMiddlewareUrl,
  hasServerMiddlewareKey,
  serverMiddlewareHost,
  user,
  onSignIn,
  onSignOut,
}) => {
  const [form, setForm] = useState<NypApiSettings>(apiSettings);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [pingResult, setPingResult] = useState<PingResult | null>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(apiSettings);
      setPingResult(null);
    }
  }, [isOpen, apiSettings]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized: NypApiSettings = {
      ...form,
      middlewareBuildUrl: normalizeCloudFrontBuildUrl(form.middlewareBuildUrl),
    };
    onSaveApiSettings(normalized);
    onClose();
  };

  const handleTestConnection = async () => {
    const candidate = normalizeCloudFrontBuildUrl(form.middlewareBuildUrl);
    if (!candidate && !hasServerMiddlewareUrl) {
      setPingResult({
        ok: false,
        message: 'Enter your AWS CloudFront HTTPS endpoint URL before testing.',
      });
      return;
    }

    setIsTesting(true);
    setPingResult(null);
    try {
      const res = await fetch('/api/middleware/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpointUrl: candidate || undefined }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        viaCloudFront?: boolean;
        cfPop?: string;
      };
      if (res.ok && data.ok) {
        setPingResult({
          ok: true,
          message: data.message || 'Endpoint reachable.',
          viaCloudFront: data.viaCloudFront,
          cfPop: data.cfPop,
        });
      } else {
        setPingResult({
          ok: false,
          message: data.error || data.message || 'Could not reach the endpoint.',
        });
      }
    } catch (err) {
      setPingResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Network error testing connection.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In failed or was cancelled.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connections-dialog-title"
    >
      <div className="bg-white border border-[#E5E0D8] max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E0D8] pb-4">
          <div>
            <h2
              id="connections-dialog-title"
              className="font-editorial text-xl font-bold text-[#1e242b]"
            >
              AWS CloudFront &amp; Workspace
            </h2>
            <p className="text-xs text-[#6E6A63] mt-1">
              Connect your CloudFront middleware endpoint, verify reachability, and sync builds.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close connections dialog"
            onClick={onClose}
            className="p-1.5 text-[#524E47] hover:text-[#1e242b]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cloud Sync */}
        <div className="p-4 bg-[#FAF9F6] border border-[#E5E0D8] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#9c403c]" />
              <span className="text-xs font-semibold text-[#1e242b]">
                Firestore Cloud Sync
              </span>
            </div>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D6D0C4] bg-white text-[#1e242b] hover:bg-[#FAF9F6]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#27323e] text-[#f4f2ec] hover:bg-[#1d242c]"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In with Google
              </button>
            )}
          </div>
          <p className="text-xs text-[#6E6A63]">
            {user
              ? `Signed in as ${user.email}. Global Guides and Saved Builds sync to Firestore.`
              : 'Sign in with Google to persist Global Guides and Saved Builds to Firestore.'}
          </p>
          {authError && <p className="text-xs text-[#9c403c]">{authError}</p>}
        </div>

        {/* NYP REST API & AWS CloudFront Middleware */}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="p-4 bg-[#FAF9F6] border border-[#E5E0D8] space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1e242b]">
                <KeyRound className="w-3.5 h-3.5 text-[#9c403c]" />
                Server Secrets Status
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px]">
              <div className="flex items-center justify-between px-2.5 py-1.5 bg-white border border-[#E5E0D8]">
                <span className="font-mono-tabular text-[#524E47]">REST_API</span>
                <span className={hasServerNypKey ? 'text-[#274c43] font-medium' : 'text-[#6E6A63]'}>
                  {hasServerNypKey ? 'Connected' : 'Missing'}
                </span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 bg-white border border-[#E5E0D8]">
                <span className="font-mono-tabular text-[#524E47]">MIDDLEWARE_API_KEY</span>
                <span className={hasServerMiddlewareKey ? 'text-[#274c43] font-medium' : 'text-[#9c403c] font-medium'}>
                  {hasServerMiddlewareKey ? 'Connected' : 'Missing'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-[#6E6A63] pt-0.5">
              NYP keys stay server-side and are stripped from every outgoing v1.1 payload. Add{' '}
              <span className="font-mono-tabular">MIDDLEWARE_API_KEY</span> in Settings &gt; Secrets
              so the server sends it in the <span className="font-mono-tabular">X-API-Key</span> header.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="middleware-build-url"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1e242b]"
              >
                <Link2 className="w-3.5 h-3.5 text-[#27323e]" />
                Middleware Build Endpoint Override
              </label>
              {hasServerMiddlewareUrl && (
                <span className="text-[11px] text-[#274c43] font-medium truncate">
                  Default: {serverMiddlewareHost || 'lfhs.nypost.com'}
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                id="middleware-build-url"
                data-testid="cloudfront-url-input"
                type="text"
                inputMode="url"
                placeholder=""
                value={form.middlewareBuildUrl}
                onChange={(e) => {
                  setForm((p) => ({ ...p, middlewareBuildUrl: e.target.value }));
                  setPingResult(null);
                }}
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono-tabular border border-[#D6D0C4] bg-white text-[#1e242b] focus:outline-none focus:border-[#27323e]"
              />
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting}
                data-testid="test-cloudfront-btn"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#C9C2B6] bg-[#FAF9F6] text-[#1e242b] hover:bg-[#EFECE6] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isTesting && <RefreshCw className="w-3 h-3 animate-spin" />}
                {isTesting ? 'Testing...' : 'Test'}
              </button>
            </div>

            {pingResult && (
              <div
                data-testid="cloudfront-ping-result"
                className={`p-2.5 border text-[11px] flex items-start gap-2 ${
                  pingResult.ok
                    ? 'border-[#274c43]/30 bg-[#eef4f2] text-[#1f3b34]'
                    : 'border-[#9c403c]/40 bg-[#9c403c]/5 text-[#6f2c29]'
                }`}
              >
                {pingResult.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#274c43]" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#9c403c]" />
                )}
                <div className="space-y-0.5">
                  <p>{pingResult.message}</p>
                  {pingResult.viaCloudFront && (
                    <p className="text-[10px] opacity-80">
                      AWS CloudFront edge detected{pingResult.cfPop ? ` (POP: ${pingResult.cfPop})` : ''}.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="p-3 bg-[#f3f1ec] border border-[#E5E0D8] text-[11px] text-[#524E47] space-y-1">
              <p className="font-semibold text-[#1e242b]">Active request contract</p>
              <ul className="list-disc list-inside space-y-0.5 leading-relaxed">
                <li>Leave blank to use <span className="font-mono-tabular">POST https://lfhs.nypost.com/v1/builds</span>.</li>
                <li>Server sends <span className="font-mono-tabular">Content-Type: application/json</span> and <span className="font-mono-tabular">X-API-Key</span> from <span className="font-mono-tabular">MIDDLEWARE_API_KEY</span>.</li>
                <li>Signed HTTPS URLs returned in <span className="font-mono-tabular">files[&quot;web/index.html&quot;]</span> render inside Email Preview.</li>
              </ul>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium border border-[#D6D0C4] text-[#1e242b] hover:bg-[#FAF9F6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#9c403c] text-[#f4f2ec] hover:bg-[#843431]"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
