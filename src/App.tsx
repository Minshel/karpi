import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Image as TauriImage } from '@tauri-apps/api/image';
import type {
  InstanceConfig,
  LanguageCode,
  LauncherConfig,
  LaunchProgressEvent,
  NavTab,
  PendingCatalogOpen,
} from './types';
import { TRANSLATIONS } from './i18n';
import { generateTintedLogo } from './utils/tintLogo';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { InstancesView } from './components/InstancesView';
import { ModsCatalogView } from './components/ModsCatalogView';
import { HomeView, ProfileView, SettingsView } from './components/HomeProfileSettings';
import { CrashReportWindow } from './components/CrashReportWindow';

interface ToastMsg {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export function App() {
  const isCrashWindow =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('crash') === '1';

  if (isCrashWindow) {
    return <CrashReportWindow />;
  }

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [config, setConfig] = useState<LauncherConfig | null>(null);
  const [instances, setInstances] = useState<InstanceConfig[]>([]);
  const [modsTargetInstanceId, setModsTargetInstanceId] = useState<string>('');
  const [selectedInstanceViewId, setSelectedInstanceViewId] = useState<string | null>(null);
  const [pendingCatalogOpen, setPendingCatalogOpen] = useState<PendingCatalogOpen | null>(null);
  const [launchProgress, setLaunchProgress] = useState<LaunchProgressEvent | null>(null);
  const [runningInstanceId, setRunningInstanceId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [bgDataUrl, setBgDataUrl] = useState<string>('');
  const [tintedLogoUrl, setTintedLogoUrl] = useState<string>('');

  const lang: LanguageCode = (config?.language as LanguageCode) || 'en';
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  useEffect(() => {
    const hex = config?.accent_color || '#653d65';
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      const root = document.documentElement.style;
      root.setProperty('--accent', hex);
      root.setProperty('--accent-hover', hex);
      root.setProperty('--accent-dim', `rgba(${r}, ${g}, ${b}, 0.22)`);

      // Relative luminance (0..1)
      const toLin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      const lum = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);

      // Contrast text ON accent background (buttons/tabs)
      root.setProperty('--on-accent', lum > 0.35 ? '#0c0d10' : '#ffffff');

      // Readable accent text ON dark background (lighten dark colors automatically)
      if (lum < 0.22) {
        const mix = (c: number) => Math.round(c + (255 - c) * 0.52);
        root.setProperty('--accent-text', `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`);
      } else {
        root.setProperty('--accent-text', hex);
      }

      generateTintedLogo(hex)
        .then(async (res) => {
          setTintedLogoUrl(res.dataUrl);
          if (res.rgba.length > 0) {
            try {
              const tauriImg = await TauriImage.new(res.rgba, res.size, res.size);
              await getCurrentWindow().setIcon(tauriImg);
            } catch {}
          }
        })
        .catch(() => {});
    }
  }, [config?.accent_color]);

  useEffect(() => {
    if (!config?.background_image) {
      setBgDataUrl('');
      return;
    }
    invoke<string>('read_image_data_url', { path: config.background_image })
      .then((url) => setBgDataUrl(url))
      .catch(() => setBgDataUrl(''));
  }, [config?.background_image]);

  const notify = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  };

  const refreshInstances = async () => {
    try {
      const list = await invoke<InstanceConfig[]>('list_instances');
      setInstances(list);
      if (list.length > 0 && !list.some((i) => i.id === modsTargetInstanceId)) {
        setModsTargetInstanceId(list[0].id);
      }
    } catch (err) {
      notify(`${err}`, 'error');
    }
  };

  useEffect(() => {
    invoke<LauncherConfig>('get_config')
      .then((cfg) => setConfig(cfg))
      .catch(() => {});
    refreshInstances();

    invoke<string | null>('get_running_instance')
      .then((id) => setRunningInstanceId(id))
      .catch(() => {});

    const unlistenPromise = listen<LaunchProgressEvent>('launch-progress', (event) => {
      setLaunchProgress(event.payload);
      if (event.payload.progress >= 100) {
        setTimeout(() => setLaunchProgress(null), 1600);
      }
    });

    const unlistenGameState = listen<string | null>('game-state', (event) => {
      setRunningInstanceId(event.payload);
    });

    return () => {
      unlistenPromise.then((unlisten) => unlisten());
      unlistenGameState.then((unlisten) => unlisten());
    };
  }, []);

  const handleLaunchInstance = async (instanceId: string) => {
    try {
      await invoke('launch_instance', { instanceId });
      notify(t.gameLaunched, 'success');
      await refreshInstances();
    } catch (err) {
      setLaunchProgress(null);
      notify(`${err}`, 'error');
    }
  };

  const handleOpenModsForInstance = (instanceId: string) => {
    setModsTargetInstanceId(instanceId);
    setActiveTab('mods');
  };

  const handleOpenContentInCatalog = (target: PendingCatalogOpen) => {
    setModsTargetInstanceId(target.instanceId);
    setSelectedInstanceViewId(target.instanceId);
    setPendingCatalogOpen(target);
    setActiveTab(
      target.kind === 'resourcepack'
        ? 'resourcepacks'
        : target.kind === 'shader'
          ? 'shaders'
          : 'mods'
    );
  };

  return (
    <div
      style={{
        height: '100vh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-base)',
        border: '1px solid var(--border)',
        overflow: 'hidden',
      }}
    >
      <TitleBar accountName={config?.account?.username} logoUrl={tintedLogoUrl} t={t} />

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          instancesCount={instances.length}
          t={t}
        />

        <main
          className="pixel-grid-bg"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px 24px',
            position: 'relative',
          }}
        >
          {bgDataUrl && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundImage: `url(${bgDataUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                opacity: (config?.background_opacity ?? 20) / 100,
                pointerEvents: 'none',
                zIndex: 0,
              }}
            />
          )}
          <div key={activeTab} className="karpi-page-enter" style={{ position: 'relative', zIndex: 1 }}>
          {activeTab === 'home' && (
            <HomeView
              account={config?.account ?? null}
              instances={instances}
              launchProgress={launchProgress}
              runningInstanceId={runningInstanceId}
              onNavigate={setActiveTab}
              onLaunchInstance={handleLaunchInstance}
              t={t}
            />
          )}

          {activeTab === 'instances' && (
            <InstancesView
              instances={instances}
              defaultRamGb={config?.default_ram_gb ?? 4}
              launchProgress={launchProgress}
              runningInstanceId={runningInstanceId}
              onRefreshInstances={refreshInstances}
              onLaunchInstance={handleLaunchInstance}
              onOpenModsForInstance={handleOpenModsForInstance}
              onOpenContentInCatalog={handleOpenContentInCatalog}
              initialInstanceId={selectedInstanceViewId}
              onSelectedInstanceChange={setSelectedInstanceViewId}
              onNotify={notify}
              t={t}
            />
          )}

          {(activeTab === 'mods' || activeTab === 'resourcepacks' || activeTab === 'shaders') && (
            <ModsCatalogView
              instances={instances}
              selectedInstanceId={modsTargetInstanceId}
              onSelectInstanceId={setModsTargetInstanceId}
              onModInstalled={refreshInstances}
              onNotify={notify}
              contentKind={
                activeTab === 'resourcepacks'
                  ? 'resourcepack'
                  : activeTab === 'shaders'
                    ? 'shader'
                    : 'mod'
              }
              pendingOpen={pendingCatalogOpen}
              onClearPendingOpen={() => setPendingCatalogOpen(null)}
              onReturnToInstance={(instId) => {
                setSelectedInstanceViewId(instId);
                setActiveTab('instances');
              }}
              t={t}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              account={config?.account ?? null}
              onAccountChanged={(acc) =>
                setConfig((prev) => (prev ? { ...prev, account: acc } : prev))
              }
              onNotify={notify}
              t={t}
            />
          )}

          {activeTab === 'settings' && config && (
            <SettingsView
              config={config}
              onConfigUpdated={setConfig}
              onRefreshInstances={refreshInstances}
              onNotify={notify}
              t={t}
            />
          )}
          </div>
        </main>
      </div>

      {/* Minimalist Toasts */}
      <div
        style={{
          position: 'fixed',
          bottom: '14px',
          right: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          zIndex: 100,
          pointerEvents: 'none',
        }}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="karpi-toast-enter"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: `1px solid ${
                toast.tone === 'success'
                  ? '#22c55e'
                  : toast.tone === 'error'
                    ? '#ef4444'
                    : 'var(--accent)'
              }`,
              padding: '9px 14px',
              color: '#fff',
              fontSize: '12.5px',
              maxWidth: '380px',
            }}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
