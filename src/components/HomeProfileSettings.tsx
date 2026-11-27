import React, { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  ExternalLink,
  FolderKanban,
  FolderOpen,
  Home,
  LogIn,
  LogOut,
  Package,
  Play,
  RefreshCw,
  Settings,
  Shield,
  Shirt,
  Upload,
  User,
} from 'lucide-react';
import type {
  InstanceConfig,
  LanguageCode,
  LauncherConfig,
  LaunchProgressEvent,
  MinecraftAccount,
  NavTab,
} from '../types';
import { LANGUAGE_OPTIONS, type Translations } from '../i18n';
import { SkinHeadAvatar, SkinViewer3D } from './SkinViewer3D';

/* ==================== HOME VIEW ==================== */
interface HomeViewProps {
  account: MinecraftAccount | null;
  instances: InstanceConfig[];
  launchProgress: LaunchProgressEvent | null;
  runningInstanceId: string | null;
  onNavigate: (tab: NavTab) => void;
  onLaunchInstance: (id: string) => void;
  t: Translations;
}

export const HomeView: React.FC<HomeViewProps> = ({
  account,
  instances,
  launchProgress,
  runningInstanceId,
  onNavigate,
  onLaunchInstance,
  t,
}) => {
  const latestInstance = instances[0] || null;
  const isLaunching =
    latestInstance && launchProgress && launchProgress.instance_id === latestInstance.id;
  const isThisRunning = latestInstance && runningInstanceId === latestInstance.id;
  const anyRunning = runningInstanceId !== null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Home size={22} color="var(--accent)" />
        <div>
          <h1 style={{ fontSize: '20px', color: '#fff' }}>{t.homeTitle}</h1>
          <p style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>{t.homeSubtitle}</p>
        </div>
      </div>

      {/* Quick Launch Card */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border)',
          padding: '18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        {latestInstance ? (
          <>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--accent-text)', letterSpacing: '0.06em' }}>
                {t.latestInstance}
              </div>
              <div style={{ fontSize: '19px', color: '#fff', margin: '3px 0' }}>
                {latestInstance.name}
              </div>
              <div style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                {latestInstance.mc_version} • {latestInstance.loader.toUpperCase()} {latestInstance.loader_version} • {t.modsCountLabel}: {latestInstance.mod_count}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => onNavigate('instances')}
                style={{
                  padding: '10px 14px',
                  border: '1px solid var(--border-bright)',
                  backgroundColor: 'var(--bg-hover)',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                {t.allInstances}
              </button>
              <button
                disabled={!!isLaunching || anyRunning}
                onClick={() => onLaunchInstance(latestInstance.id)}
                style={{
                  padding: '10px 22px',
                  border: 'none',
                  backgroundColor: anyRunning ? '#374151' : '#16a34a',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  cursor: anyRunning ? 'not-allowed' : 'pointer',
                  opacity: anyRunning && !isThisRunning ? 0.6 : 1,
                }}
              >
                <Play size={14} fill="#fff" />
                {isLaunching
                  ? `${launchProgress.progress}%`
                  : isThisRunning
                    ? t.runningLabel
                    : t.play}
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <div style={{ fontSize: '16px', color: '#fff' }}>{t.noInstancesTitle}</div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                {t.noInstancesSubtitle}
              </div>
            </div>
            <button
              onClick={() => onNavigate('instances')}
              style={{
                padding: '10px 18px',
                border: 'none',
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
                cursor: 'pointer',
              }}
            >
              {t.goToInstances}
            </button>
          </>
        )}
      </div>

      {isLaunching && (
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid #22c55e', padding: '10px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '5px' }}>
            <span>{launchProgress.stage}</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{launchProgress.progress}%</span>
          </div>
          <div style={{ width: '100%', height: '6px', backgroundColor: '#0c0d10' }}>
            <div style={{ width: `${launchProgress.progress}%`, height: '100%', backgroundColor: '#22c55e' }} />
          </div>
        </div>
      )}

      {/* Summary Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <div
          onClick={() => onNavigate('profile')}
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border)',
            padding: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <User size={22} color="var(--accent)" />
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{t.msAccountCard}</div>
            <div style={{ fontSize: '14px', color: account ? '#22c55e' : 'var(--accent-text)' }}>
              {account ? account.username : t.notLoggedIn}
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('instances')}
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border)',
            padding: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <FolderKanban size={22} color="var(--accent)" />
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{t.myInstancesCard}</div>
            <div style={{ fontSize: '14px', color: '#fff' }}>{instances.length}</div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('mods')}
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border)',
            padding: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <Package size={22} color="var(--accent)" />
          <div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{t.modsCatalogCard}</div>
            <div style={{ fontSize: '14px', color: '#fff' }}>Modrinth + CurseForge</div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== PROFILE VIEW ==================== */
interface ProfileViewProps {
  account: MinecraftAccount | null;
  onAccountChanged: (acc: MinecraftAccount | null) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  t: Translations;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  account,
  onAccountChanged,
  onNotify,
  t,
}) => {
  const [authBusy, setAuthBusy] = useState(false);
  const [loginMode, setLoginMode] = useState<'microsoft' | 'elyby'>('microsoft');
  const [elyUser, setElyUser] = useState('');
  const [elyPass, setElyPass] = useState('');
  const [skinVariant, setSkinVariant] = useState<'classic' | 'slim'>(
    account?.skin_variant === 'slim' ? 'slim' : 'classic'
  );
  const [skinBusy, setSkinBusy] = useState(false);
  const [capeBusy, setCapeBusy] = useState(false);
  const [skinCacheBust, setSkinCacheBust] = useState(0);

  const isElyby = account?.account_type === 'elyby';

  useEffect(() => {
    if (account?.skin_variant) {
      setSkinVariant(account.skin_variant === 'slim' ? 'slim' : 'classic');
    }
  }, [account?.skin_variant]);

  useEffect(() => {
    if (!account) return;
    if (!account.skin_url || (!isElyby && account.capes === undefined)) {
      invoke<MinecraftAccount>('refresh_profile_data')
        .then((acc) => onAccountChanged(acc))
        .catch(() => {});
    }
  }, [account?.uuid]);

  const handleLogin = async () => {
    setAuthBusy(true);
    onNotify(t.waitingMsBrowser, 'info');
    try {
      const acc = await invoke<MinecraftAccount>('login_microsoft');
      onAccountChanged(acc);
      onNotify(`${t.welcomeToast}, ${acc.username}!`, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleElybyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!elyUser.trim() || !elyPass) return;
    setAuthBusy(true);
    try {
      const acc = await invoke<MinecraftAccount>('login_elyby', {
        username: elyUser.trim(),
        password: elyPass,
      });
      setElyPass('');
      onAccountChanged(acc);
      onNotify(`${t.welcomeToast}, ${acc.username}!`, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefresh = async () => {
    setAuthBusy(true);
    try {
      const acc = await invoke<MinecraftAccount>('refresh_profile_data');
      onAccountChanged(acc);
      setSkinCacheBust((v) => v + 1);
      onNotify(t.sessionRefreshed, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await invoke('logout_microsoft');
    onAccountChanged(null);
    onNotify(t.loggedOutToast, 'info');
  };

  const handleUploadSkin = async () => {
    const picked = await invoke<string | null>('pick_image_file');
    if (!picked) return;
    setSkinBusy(true);
    try {
      const updated = await invoke<MinecraftAccount>('upload_minecraft_skin', {
        variant: skinVariant,
        filePath: picked,
      });
      onAccountChanged(updated);
      setSkinCacheBust((v) => v + 1);
      onNotify(t.skinUpdatedToast, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setSkinBusy(false);
    }
  };

  const handleSetCape = async (capeId: string | null) => {
    setCapeBusy(true);
    try {
      const updated = await invoke<MinecraftAccount>('set_minecraft_cape', {
        capeId,
      });
      onAccountChanged(updated);
      onNotify(t.capeUpdatedToast, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setCapeBusy(false);
    }
  };

  const handleSelectVariant = async (variant: 'classic' | 'slim') => {
    setSkinVariant(variant);
    if (isElyby || !account) return;
    setSkinBusy(true);
    try {
      const updated = await invoke<MinecraftAccount>('set_minecraft_skin_variant', { variant });
      onAccountChanged(updated);
      setSkinCacheBust((v) => v + 1);
      onNotify(t.skinUpdatedToast, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setSkinBusy(false);
    }
  };

  const capes = account?.capes ?? [];
  const activeCape = capes.find((c) => c.state === 'ACTIVE') ?? null;
  const activeCapeId = activeCape?.id ?? null;
  const activeCapeUrl = activeCape?.url ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '820px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <User size={22} color="var(--accent-text)" />
        <div>
          <h1 style={{ fontSize: '20px', color: '#fff' }}>{t.profileTitle}</h1>
          <p style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>{t.profileSubtitle}</p>
        </div>
      </div>

      {account ? (
        <>
          {/* Account Header Card */}
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: `1px solid ${isElyby ? 'var(--accent)' : '#22c55e'}`,
              padding: '18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <SkinHeadAvatar
                skinUrl={account.skin_url}
                fallbackAvatarUrl={
                  isElyby
                    ? `https://mc-heads.net/avatar/${encodeURIComponent(account.username)}/64`
                    : `https://mc-heads.net/avatar/${account.uuid}/64?t=${skinCacheBust}`
                }
                size={64}
                borderColor={isElyby ? 'var(--accent)' : '#22c55e'}
              />
              <div>
                <div style={{ fontSize: '11px', color: isElyby ? 'var(--accent-text)' : '#4ade80' }}>
                  {isElyby ? t.elybyAccountActive : t.licenseActive}
                </div>
                <div style={{ fontSize: '20px', color: '#fff' }}>{account.username}</div>
                <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                  UUID: {account.uuid}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {!isElyby && (
                <button
                  disabled={authBusy}
                  onClick={handleRefresh}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid var(--border-bright)',
                    backgroundColor: 'var(--bg-hover)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={13} /> {t.refreshBtn}
                </button>
              )}
              <button
                disabled={authBusy}
                onClick={handleLogout}
                style={{
                  padding: '8px 12px',
                  border: '1px solid var(--red)',
                  backgroundColor: 'rgba(239,68,68,0.12)',
                  color: '#fca5a5',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <LogOut size={13} /> {t.logoutBtn}
              </button>
            </div>
          </div>

          {/* Skin & Cape Management Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '14px', alignItems: 'start' }}>
            {/* Interactive 3D Character Preview */}
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <SkinViewer3D
                skinUrl={account.skin_url}
                fallbackSkinUrl={
                  isElyby ? null : `https://mc-heads.net/skin/${account.uuid}?t=${skinCacheBust}`
                }
                capeUrl={activeCapeUrl}
                variant={skinVariant}
                width={216}
                height={290}
              />
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'center' }}>
                {account.username}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {skinVariant.toUpperCase()} • 3D
              </div>
            </div>

            {/* Right Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {isElyby ? (
                <div
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    alignItems: 'flex-start',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: '#fff' }}>
                    <Shirt size={16} color="var(--accent-text)" />
                    {t.skinSectionTitle} & {t.capesSectionTitle} (Ely.by)
                  </div>
                  <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {t.elybySkinsHint}
                  </p>
                  <button
                    onClick={() => invoke('open_external_url', { url: 'https://ely.by/skins' })}
                    style={{
                      padding: '9px 16px',
                      border: 'none',
                      backgroundColor: 'var(--accent)',
                      color: 'var(--on-accent)',
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                      cursor: 'pointer',
                    }}
                  >
                    <ExternalLink size={14} /> {t.elybyManageSkinsBtn}
                  </button>
                </div>
              ) : (
                <>
                  {/* Skin Upload Card */}
                  <div
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border)',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: '#fff' }}>
                      <Shirt size={16} color="var(--accent-text)" />
                      {t.skinSectionTitle}
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {(['classic', 'slim'] as const).map((variant) => {
                        const active = skinVariant === variant;
                        return (
                          <button
                            key={variant}
                            disabled={skinBusy}
                            onClick={() => handleSelectVariant(variant)}
                            style={{
                              padding: '7px 12px',
                              border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                              backgroundColor: active ? 'var(--accent-dim)' : 'var(--bg-hover)',
                              color: active ? '#fff' : 'var(--text-secondary)',
                              fontSize: '12.5px',
                              cursor: 'pointer',
                            }}
                          >
                            {variant === 'classic' ? t.skinModelClassic : t.skinModelSlim}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      disabled={skinBusy}
                      onClick={handleUploadSkin}
                      style={{
                        alignSelf: 'flex-start',
                        padding: '9px 16px',
                        border: 'none',
                        backgroundColor: 'var(--accent)',
                        color: 'var(--on-accent)',
                        fontSize: '13px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '7px',
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={14} />
                      {skinBusy ? t.uploadingSkinBtn : t.uploadSkinBtn}
                    </button>
                  </div>

                  {/* Capes Selector Card */}
                  <div
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border)',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: '#fff' }}>
                      <Shield size={16} color="var(--accent-text)" />
                      {t.capesSectionTitle} ({capes.length})
                    </div>

                    {capes.length === 0 ? (
                      <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        {t.noCapesAvailable}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        <button
                          disabled={capeBusy}
                          onClick={() => handleSetCape(null)}
                          style={{
                            padding: '8px 12px',
                            border: activeCapeId === null ? '1px solid var(--accent)' : '1px solid var(--border)',
                            backgroundColor: activeCapeId === null ? 'var(--accent-dim)' : 'var(--bg-hover)',
                            color: activeCapeId === null ? '#fff' : 'var(--text-secondary)',
                            fontSize: '12.5px',
                            cursor: 'pointer',
                          }}
                        >
                          {t.noCapeOption}
                        </button>

                        {capes.map((cape) => {
                          const isActive = cape.id === activeCapeId;
                          return (
                            <button
                              key={cape.id}
                              disabled={capeBusy}
                              onClick={() => handleSetCape(cape.id)}
                              style={{
                                padding: '8px 12px',
                                border: isActive ? '1px solid var(--accent)' : '1px solid var(--border)',
                                backgroundColor: isActive ? 'var(--accent-dim)' : 'var(--bg-hover)',
                                color: isActive ? '#fff' : 'var(--text-secondary)',
                                fontSize: '12.5px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                cursor: 'pointer',
                              }}
                            >
                              {cape.alias}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border)',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Auth Provider Switcher */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => setLoginMode('microsoft')}
              style={{
                padding: '8px 14px',
                border: loginMode === 'microsoft' ? '1px solid var(--accent)' : '1px solid var(--border)',
                backgroundColor: loginMode === 'microsoft' ? 'var(--accent)' : 'var(--bg-hover)',
                color: loginMode === 'microsoft' ? 'var(--on-accent)' : 'var(--text-secondary)',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {t.microsoftTabLabel}
            </button>
            <button
              onClick={() => setLoginMode('elyby')}
              style={{
                padding: '8px 14px',
                border: loginMode === 'elyby' ? '1px solid var(--accent)' : '1px solid var(--border)',
                backgroundColor: loginMode === 'elyby' ? 'var(--accent)' : 'var(--bg-hover)',
                color: loginMode === 'elyby' ? 'var(--on-accent)' : 'var(--text-secondary)',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {t.elybyTabLabel}
            </button>
          </div>

          {loginMode === 'microsoft' ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ fontSize: '15px', color: '#fff' }}>{t.loginPromptTitle}</div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{t.loginPromptDesc}</p>
              <button
                disabled={authBusy}
                onClick={handleLogin}
                style={{
                  padding: '10px 20px',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                  fontSize: '13.5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                }}
              >
                <LogIn size={15} />
                {authBusy ? t.waitingBrowser : t.loginBtn}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleElybyLogin}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '12px', maxWidth: '400px', width: '100%' }}
            >
              <div style={{ fontSize: '15px', color: '#fff' }}>{t.elybyTabLabel}</div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{t.elybyDesc}</p>
              <input
                type="text"
                value={elyUser}
                onChange={(e) => setElyUser(e.target.value)}
                placeholder={t.elybyEmailPlaceholder}
                required
                style={{
                  width: '100%',
                  backgroundColor: '#0c0d10',
                  border: '1px solid var(--border)',
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
              <input
                type="password"
                value={elyPass}
                onChange={(e) => setElyPass(e.target.value)}
                placeholder={t.elybyPasswordPlaceholder}
                required
                style={{
                  width: '100%',
                  backgroundColor: '#0c0d10',
                  border: '1px solid var(--border)',
                  padding: '9px 12px',
                  color: '#fff',
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                disabled={authBusy}
                style={{
                  padding: '10px 20px',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                  fontSize: '13.5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                }}
              >
                <LogIn size={15} />
                {authBusy ? '...' : t.elybyLoginBtn}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

/* ==================== SETTINGS VIEW ==================== */
interface SettingsViewProps {
  config: LauncherConfig;
  onConfigUpdated: (cfg: LauncherConfig) => void;
  onRefreshInstances: () => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  t: Translations;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  onConfigUpdated,
  onRefreshInstances,
  onNotify,
  t,
}) => {
  const [dirInput, setDirInput] = useState(config.instances_dir);
  const [ramGb, setRamGb] = useState(config.default_ram_gb);
  const [javaPath, setJavaPath] = useState(config.java_path);
  const [language, setLanguage] = useState<LanguageCode>(config.language || 'en');
  const [accentColor, setAccentColor] = useState(config.accent_color || '#653d65');
  const [bgImage, setBgImage] = useState(config.background_image || '');
  const [bgOpacity, setBgOpacity] = useState(config.background_opacity ?? 20);
  const [closeOnLaunch, setCloseOnLaunch] = useState(config.close_on_launch);
  const [migrating, setMigrating] = useState(false);

  const handleBrowseDir = async () => {
    const picked = await invoke<string | null>('pick_directory');
    if (picked) {
      setDirInput(picked);
    }
  };

  const handleBrowseBg = async () => {
    const picked = await invoke<string | null>('pick_image_file');
    if (picked) {
      setBgImage(picked);
      await handleSaveSettings({ backgroundImage: picked });
    }
  };

  const handleMigrateDir = async () => {
    if (dirInput.trim() === config.instances_dir) {
      onNotify(t.pathUnchanged, 'info');
      return;
    }
    setMigrating(true);
    onNotify(t.migratingToast, 'info');
    try {
      const updated = await invoke<LauncherConfig>('migrate_instances_dir', {
        newDir: dirInput,
      });
      onConfigUpdated(updated);
      await onRefreshInstances();
      onNotify(t.migratedOk, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setMigrating(false);
    }
  };

  const handleSaveSettings = async (overrides?: {
    language?: LanguageCode;
    accentColor?: string;
    backgroundImage?: string;
    backgroundOpacity?: number;
  }) => {
    try {
      const updated = await invoke<LauncherConfig>('update_settings', {
        defaultRamGb: ramGb,
        javaPath,
        curseforgeApiKey: config.curseforge_api_key,
        closeOnLaunch,
        language: overrides?.language ?? language,
        accentColor: overrides?.accentColor ?? accentColor,
        backgroundImage: overrides?.backgroundImage ?? bgImage,
        backgroundOpacity: overrides?.backgroundOpacity ?? bgOpacity,
      });
      onConfigUpdated(updated);
      onNotify(t.settingsSaved, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '720px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Settings size={22} color="var(--accent)" />
        <div>
          <h1 style={{ fontSize: '20px', color: '#fff' }}>{t.settingsTitle}</h1>
          <p style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>{t.settingsSubtitle}</p>
        </div>
      </div>

      {/* Instances directory + migration */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border)',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ fontSize: '13.5px', color: '#fff' }}>{t.instancesDirTitle}</div>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.instancesDirDesc}</p>

        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            value={dirInput}
            onChange={(e) => setDirInput(e.target.value)}
            style={{
              flex: 1,
              backgroundColor: '#0c0d10',
              border: '1px solid var(--border)',
              padding: '8px 10px',
              color: '#fff',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              outline: 'none',
            }}
          />
          <button
            onClick={handleBrowseDir}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border-bright)',
              backgroundColor: 'var(--bg-hover)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            <FolderOpen size={14} /> {t.browseBtn}
          </button>
          <button
            disabled={migrating}
            onClick={handleMigrateDir}
            style={{
              padding: '8px 14px',
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
              cursor: 'pointer',
            }}
          >
            {migrating ? t.migratingBtn : t.migrateBtn}
          </button>
        </div>
      </div>

      {/* Theme & RGB/HEX Color Picker */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border)',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ fontSize: '13.5px', color: '#fff' }}>{t.themeColorTitle}</div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {[
            { label: t.presetOriginal, hex: '#653d65' },
            { label: t.presetGreen, hex: '#22c55e' },
            { label: 'Orange', hex: '#ff6b1a' },
            { label: 'Cyan', hex: '#06b6d4' },
          ].map((preset) => (
            <button
              key={preset.hex}
              onClick={() => {
                setAccentColor(preset.hex);
                handleSaveSettings({ accentColor: preset.hex });
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '7px 12px',
                border:
                  accentColor.toLowerCase() === preset.hex
                    ? `1px solid ${preset.hex}`
                    : '1px solid var(--border)',
                backgroundColor: 'var(--bg-hover)',
                color: '#fff',
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              <span style={{ width: '12px', height: '12px', backgroundColor: preset.hex }} />
              {preset.label}
            </button>
          ))}
        </div>

        {/* Large RGB Picker + HEX input */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' }}>
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#653d65'}
            onChange={(e) => setAccentColor(e.target.value)}
            onBlur={() => handleSaveSettings({ accentColor })}
            style={{
              width: '72px',
              height: '40px',
              border: '1px solid var(--border-bright)',
              backgroundColor: '#0c0d10',
              padding: '2px',
              cursor: 'pointer',
            }}
          />
          <input
            type="text"
            value={accentColor}
            onChange={(e) => setAccentColor(e.target.value)}
            placeholder="#653d65"
            style={{
              width: '130px',
              backgroundColor: '#0c0d10',
              border: '1px solid var(--border)',
              padding: '8px 10px',
              color: '#fff',
              fontFamily: 'var(--font-mono)',
              fontSize: '13px',
              outline: 'none',
            }}
          />
          <button
            onClick={() => handleSaveSettings({ accentColor })}
            style={{
              padding: '8px 14px',
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
              cursor: 'pointer',
            }}
          >
            {t.saveBtn}
          </button>
        </div>
      </div>

      {/* Background Image */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border)',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ fontSize: '13.5px', color: '#fff' }}>{t.bgImageTitle}</div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            value={bgImage}
            readOnly
            placeholder="PNG / JPG / WEBP..."
            style={{
              flex: 1,
              backgroundColor: '#0c0d10',
              border: '1px solid var(--border)',
              padding: '8px 10px',
              color: 'var(--text-secondary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              outline: 'none',
            }}
          />
          <button
            onClick={handleBrowseBg}
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border-bright)',
              backgroundColor: 'var(--bg-hover)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            <FolderOpen size={14} /> {t.browseBtn}
          </button>
          {bgImage && (
            <button
              onClick={() => {
                setBgImage('');
                handleSaveSettings({ backgroundImage: '' });
              }}
              style={{
                padding: '8px 12px',
                border: '1px solid var(--red)',
                backgroundColor: 'rgba(239,68,68,0.12)',
                color: '#fca5a5',
                cursor: 'pointer',
              }}
            >
              {t.clearBtn}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
            <span style={{ color: 'var(--text-secondary)' }}>{t.bgOpacityLabel}</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-text)' }}>
              {bgOpacity}%
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={80}
            value={bgOpacity}
            onChange={(e) => setBgOpacity(Number(e.target.value))}
            onMouseUp={() => handleSaveSettings({ backgroundOpacity: bgOpacity })}
            style={{ accentColor: 'var(--accent)' }}
          />
        </div>
      </div>

      {/* General Settings + Language */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border)',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <label style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            {t.languageLabel}
          </label>
          <select
            value={language}
            onChange={(e) => {
              const next = e.target.value as LanguageCode;
              setLanguage(next);
              handleSaveSettings({ language: next });
            }}
            style={{
              backgroundColor: '#0c0d10',
              border: '1px solid var(--border-bright)',
              padding: '8px 10px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none',
            }}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
            <span>{t.defaultRamLabel}</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-text)' }}>
              {ramGb} {t.ramUnit}
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={16}
            value={ramGb}
            onChange={(e) => setRamGb(Number(e.target.value))}
            style={{ accentColor: 'var(--accent)' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <label style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{t.javaPathLabel}</label>
          <input
            type="text"
            value={javaPath}
            onChange={(e) => setJavaPath(e.target.value)}
            style={{
              backgroundColor: '#0c0d10',
              border: '1px solid var(--border)',
              padding: '8px 10px',
              color: '#fff',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              outline: 'none',
            }}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
          <span>{t.minimizeOnLaunchLabel}</span>
          <input
            type="checkbox"
            checked={closeOnLaunch}
            onChange={(e) => setCloseOnLaunch(e.target.checked)}
            style={{ accentColor: 'var(--accent)', width: '16px', height: '16px' }}
          />
        </label>

        <button
          onClick={() => handleSaveSettings()}
          style={{
            alignSelf: 'flex-start',
            padding: '9px 18px',
            border: 'none',
            backgroundColor: 'var(--accent)',
            color: 'var(--on-accent)',
            cursor: 'pointer',
          }}
        >
          {t.saveSettingsBtn}
        </button>
      </div>
    </div>
  );
};
