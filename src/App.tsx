import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  deleteEditionFromCloud,
  listBuildsFromCloud,
  loadGlobalGuidesFromCloud,
  saveBuildToCloud,
  saveGlobalGuidesToCloud,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import type { GlobalGuides, NypApiSettings, SavedBuildRecord } from './types/newsletter';
import { DEFAULT_GLOBAL_GUIDES } from './utils/defaultGuides';
import { StudioWorkspace } from './components/StudioWorkspace';
import { GlobalGuidesPanel } from './components/GlobalGuidesPanel';
import { SavedIssuesPanel } from './components/SavedIssuesPanel';
import { ConnectionsModal } from './components/ConnectionsModal';

type ActiveView = 'studio' | 'guides' | 'issues';

const LS_GUIDES_KEY = 'postdispatch_global_guides_v4';
const LS_BUILDS_KEY = 'postdispatch_saved_builds_v1';
const LS_API_KEY = 'postdispatch_nyp_settings_v2';

function readLocalGuides(): GlobalGuides {
  try {
    const raw = localStorage.getItem(LS_GUIDES_KEY);
    if (!raw) return DEFAULT_GLOBAL_GUIDES;
    return { ...DEFAULT_GLOBAL_GUIDES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_GLOBAL_GUIDES;
  }
}

function readLocalBuilds(): SavedBuildRecord[] {
  try {
    const raw = localStorage.getItem(LS_BUILDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readLocalApiSettings(): NypApiSettings {
  try {
    const raw = localStorage.getItem(LS_API_KEY);
    if (!raw) {
      return {
        apiBaseUrl: 'https://nypost.com/wp-json/nypost/v1.4/posts/ids/{id}',
        apiKey: '',
        middlewareBuildUrl: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<NypApiSettings>;
    return {
      apiBaseUrl: parsed.apiBaseUrl || 'https://nypost.com/wp-json/nypost/v1.4/posts/ids/{id}',
      apiKey: '',
      middlewareBuildUrl: typeof parsed.middlewareBuildUrl === 'string' ? parsed.middlewareBuildUrl : '',
    };
  } catch {
    return {
      apiBaseUrl: 'https://nypost.com/wp-json/nypost/v1.4/posts/ids/{id}',
      apiKey: '',
      middlewareBuildUrl: '',
    };
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('studio');
  const [guides, setGuides] = useState<GlobalGuides>(() => readLocalGuides());
  const [savedBuilds, setSavedBuilds] = useState<SavedBuildRecord[]>(() => readLocalBuilds());
  const [activeBuild, setActiveBuild] = useState<SavedBuildRecord | null>(null);
  const [apiSettings, setApiSettings] = useState<NypApiSettings>(() => readLocalApiSettings());
  const [hasServerNypKey, setHasServerNypKey] = useState(false);
  const [hasServerMiddlewareUrl, setHasServerMiddlewareUrl] = useState(false);
  const [hasServerMiddlewareKey, setHasServerMiddlewareKey] = useState(false);
  const [serverMiddlewareHost, setServerMiddlewareHost] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);

  useEffect(() => {
    fetch('/api/config/status')
      .then((r) => r.json())
      .then(
        (data: {
          hasServerNypKey?: boolean;
          hasMiddlewareUrl?: boolean;
          hasMiddlewareKey?: boolean;
          middlewareHost?: string | null;
          defaultApiBaseUrl?: string;
        }) => {
          if (data.hasServerNypKey) setHasServerNypKey(true);
          if (data.hasMiddlewareUrl) setHasServerMiddlewareUrl(true);
          if (data.hasMiddlewareKey) setHasServerMiddlewareKey(true);
          if (data.middlewareHost) setServerMiddlewareHost(data.middlewareHost);
        }
      )
      .catch(() => {
        // ignore startup check failure
      });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const cloudGuides = await loadGlobalGuidesFromCloud(nextUser.uid);
          if (cloudGuides) {
            setGuides(cloudGuides);
            localStorage.setItem(LS_GUIDES_KEY, JSON.stringify(cloudGuides));
          }
          const cloudBuilds = await listBuildsFromCloud(nextUser.uid);
          if (cloudBuilds.length > 0) {
            setSavedBuilds((prev) => {
              const localMap = new Map(prev.map((p) => [p.id, p]));
              for (const cb of cloudBuilds) {
                if (!localMap.has(cb.id)) {
                  localMap.set(cb.id, cb);
                }
              }
              return Array.from(localMap.values()).sort(
                (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
              );
            });
          }
        } catch (err) {
          console.error('Cloud sync read notice:', err);
        }
      }
    });
    return unsub;
  }, []);

  const handleSaveGuides = async (next: GlobalGuides) => {
    setGuides(next);
    localStorage.setItem(LS_GUIDES_KEY, JSON.stringify(next));
    if (authReady && user) {
      await saveGlobalGuidesToCloud(user.uid, next);
    }
  };

  const handleSaveBuild = async (record: SavedBuildRecord) => {
    const updated: SavedBuildRecord = {
      ...record,
      updatedAt: new Date().toISOString(),
    };
    setSavedBuilds((prev) => {
      const next = [updated, ...prev.filter((p) => p.id !== updated.id)];
      try {
        localStorage.setItem(LS_BUILDS_KEY, JSON.stringify(next.slice(0, 20)));
      } catch {
        const compact = next.slice(0, 12).map((item) => ({ ...item, webIndexHtml: undefined }));
        localStorage.setItem(LS_BUILDS_KEY, JSON.stringify(compact));
      }
      return next;
    });
    if (authReady && user) {
      await saveBuildToCloud(user.uid, updated);
    }
  };

  const handleDeleteBuild = async (id: string) => {
    setSavedBuilds((prev) => {
      const next = prev.filter((p) => p.id !== id);
      localStorage.setItem(LS_BUILDS_KEY, JSON.stringify(next));
      return next;
    });
    if (authReady && user) {
      try {
        await deleteEditionFromCloud(id);
      } catch (err) {
        console.error('Cloud delete error:', err);
      }
    }
  };

  const handleSaveApiSettings = (next: NypApiSettings) => {
    setApiSettings(next);
    localStorage.setItem(LS_API_KEY, JSON.stringify(next));
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1e242b] flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="bg-white border-b border-[#E5E0D8]">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveView('studio')}
            className="inline-flex items-center gap-2.5 font-editorial text-xl font-extrabold tracking-tight text-[#1e242b] whitespace-nowrap shrink-0 text-left"
          >
            <img
              src="/assets/aistudio/letters-from-hamilton-128_5a14ad29.png"
              alt=""
              className="w-8 h-8 object-contain shrink-0"
            />
            Letters from Hamilton
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#524E47]"
          >
            <button
              type="button"
              onClick={() => setActiveView('studio')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeView === 'studio'
                  ? 'text-[#1e242b] border-b-2 border-[#9c403c]'
                  : 'hover:text-[#1e242b]'
              }`}
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveView('guides')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeView === 'guides'
                  ? 'text-[#1e242b] border-b-2 border-[#9c403c]'
                  : 'hover:text-[#1e242b]'
              }`}
            >
              Global Guides
            </button>
            <button
              type="button"
              onClick={() => setActiveView('issues')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeView === 'issues'
                  ? 'text-[#1e242b] border-b-2 border-[#9c403c]'
                  : 'hover:text-[#1e242b]'
              }`}
            >
              Saved Builds
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setConnectionsOpen(true)}
              className="px-4 py-2 text-xs font-semibold bg-[#27323e] text-[#f4f2ec] hover:bg-[#1d242c] transition-colors whitespace-nowrap shrink-0"
            >
              Connections
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden px-4 pb-3 flex items-center gap-4 overflow-x-auto border-t border-[#F0ECE4] pt-2 text-xs font-medium text-[#524E47]">
          <button
            type="button"
            onClick={() => setActiveView('studio')}
            className={`whitespace-nowrap shrink-0 ${
              activeView === 'studio' ? 'text-[#9c403c] font-semibold' : ''
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => setActiveView('guides')}
            className={`whitespace-nowrap shrink-0 ${
              activeView === 'guides' ? 'text-[#9c403c] font-semibold' : ''
            }`}
          >
            Global Guides
          </button>
          <button
            type="button"
            onClick={() => setActiveView('issues')}
            className={`whitespace-nowrap shrink-0 ${
              activeView === 'issues' ? 'text-[#9c403c] font-semibold' : ''
            }`}
          >
            Saved Builds
          </button>
          <button
            type="button"
            onClick={() => setConnectionsOpen(true)}
            className="whitespace-nowrap shrink-0"
          >
            Connections
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeView === 'studio' && (
          <StudioWorkspace
            guides={guides}
            middlewareBuildUrl={apiSettings.middlewareBuildUrl}
            hasServerMiddlewareUrl={hasServerMiddlewareUrl}
            activeBuild={activeBuild}
            onChangeActiveBuild={setActiveBuild}
            onSaveBuild={handleSaveBuild}
            onOpenConnections={() => setConnectionsOpen(true)}
          />
        )}

        {activeView === 'guides' && (
          <GlobalGuidesPanel
            guides={guides}
            onSaveGuides={handleSaveGuides}
            isCloudSynced={Boolean(user)}
          />
        )}

        {activeView === 'issues' && (
          <SavedIssuesPanel
            builds={savedBuilds}
            onLoadBuild={(build) => {
              setActiveBuild(build);
              setActiveView('studio');
            }}
            onDeleteBuild={handleDeleteBuild}
            isCloudSynced={Boolean(user)}
          />
        )}
      </main>

      <ConnectionsModal
        isOpen={connectionsOpen}
        onClose={() => setConnectionsOpen(false)}
        apiSettings={apiSettings}
        onSaveApiSettings={handleSaveApiSettings}
        hasServerNypKey={hasServerNypKey}
        hasServerMiddlewareUrl={hasServerMiddlewareUrl}
        hasServerMiddlewareKey={hasServerMiddlewareKey}
        serverMiddlewareHost={serverMiddlewareHost}
        user={user}
        onSignIn={async () => {
          await signInWithGoogle();
        }}
        onSignOut={signOutUser}
      />
    </div>
  );
}
