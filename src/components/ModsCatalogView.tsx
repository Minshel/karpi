import React, { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { marked } from 'marked';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  Package,
  Search,
  X,
} from 'lucide-react';
import type {
  ContentKind,
  InstalledModFile,
  InstanceConfig,
  ModDetail,
  ModItem,
  ModSearchPage,
  ModSourceTab,
  PendingCatalogOpen,
} from '../types';
import type { Translations } from '../i18n';

interface ModsCatalogViewProps {
  instances: InstanceConfig[];
  selectedInstanceId: string;
  onSelectInstanceId: (id: string) => void;
  onModInstalled: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  contentKind: ContentKind;
  pendingOpen?: PendingCatalogOpen | null;
  onClearPendingOpen?: () => void;
  onReturnToInstance?: (instanceId: string) => void;
  t: Translations;
}

const PAGE_SIZE = 24;
const VER_PAGE_SIZE = 15;

export const ModsCatalogView: React.FC<ModsCatalogViewProps> = ({
  instances,
  selectedInstanceId,
  onSelectInstanceId,
  onModInstalled,
  onNotify,
  contentKind,
  pendingOpen,
  onClearPendingOpen,
  onReturnToInstance,
  t,
}) => {
  const [sourceTab, setSourceTab] = useState<ModSourceTab>('modrinth');
  const [modsSubTab, setModsSubTab] = useState<'mod' | 'modpack'>('mod');
  const [packProgress, setPackProgress] = useState<{ stage: string; progress: number } | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [totalHits, setTotalHits] = useState(0);
  const [results, setResults] = useState<ModItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [detail, setDetail] = useState<ModDetail | null>(null);
  const [openedFromInstanceId, setOpenedFromInstanceId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'description' | 'gallery' | 'versions'>('description');
  const [detailLoading, setDetailLoading] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [verFilterMc, setVerFilterMc] = useState<string>('all');
  const [verFilterLoader, setVerFilterLoader] = useState<string>('all');
  const [verFilterType, setVerFilterType] = useState<string>('all');
  const [verPage, setVerPage] = useState(0);

  const [installingId, setInstallingId] = useState<string | null>(null);
  const [installedFiles, setInstalledFiles] = useState<Record<string, boolean>>({});
  const [quickBusyKey, setQuickBusyKey] = useState<string | null>(null);
  const [quickDoneKeys, setQuickDoneKeys] = useState<Record<string, boolean>>({});
  const [diskModNames, setDiskModNames] = useState<Set<string>>(new Set());

  const effectiveKind: ContentKind = contentKind === 'mod' ? modsSubTab : contentKind;
  const isModpackMode = effectiveKind === 'modpack';

  const targetInstance = instances.find((i) => i.id === selectedInstanceId) || instances[0] || null;
  const totalPages = Math.max(1, Math.ceil(totalHits / PAGE_SIZE));

  useEffect(() => {
    if (contentKind !== 'mod') {
      setModsSubTab('mod');
    }
  }, [contentKind]);

  useEffect(() => {
    const unlisten = listen<{ stage: string; progress: number }>('mrpack-progress', (ev) => {
      setPackProgress(ev.payload);
      if (ev.payload.progress >= 100) {
        setTimeout(() => setPackProgress(null), 1600);
      }
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  const syncInstalledFromDisk = async (instId?: string, kind = effectiveKind) => {
    if (!instId || kind === 'modpack') {
      setDiskModNames(new Set());
      setQuickDoneKeys({});
      return;
    }
    const folderType =
      kind === 'resourcepack'
        ? 'resourcepacks'
        : kind === 'shader'
          ? 'shaderpacks'
          : 'mods';
    try {
      const files = await invoke<InstalledModFile[]>('list_instance_content', {
        instanceId: instId,
        folderType,
      });
      const names = new Set(
        files.map((f) => f.file_name.replace(/\.disabled$/, ''))
      );
      setDiskModNames(names);

      const storageKey = `karpi_mods_map_${instId}`;
      const savedRaw = localStorage.getItem(storageKey);
      if (savedRaw) {
        const savedMap = JSON.parse(savedRaw) as Record<string, string>;
        const verified: Record<string, boolean> = {};
        for (const [modKey, fileName] of Object.entries(savedMap)) {
          if (names.has(fileName)) {
            verified[modKey] = true;
          }
        }
        setQuickDoneKeys(verified);
      } else {
        setQuickDoneKeys({});
      }
    } catch {
      setDiskModNames(new Set());
    }
  };

  useEffect(() => {
    syncInstalledFromDisk(targetInstance?.id, effectiveKind);
  }, [targetInstance?.id, effectiveKind]);

  const runSearch = async (targetPage = page) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await invoke<ModSearchPage>('search_mods', {
        source: sourceTab,
        query: query.trim(),
        mcVersion: isModpackMode ? 'all' : targetInstance ? targetInstance.mc_version : 'all',
        loader: isModpackMode ? 'all' : targetInstance ? targetInstance.loader : 'all',
        projectType: effectiveKind,
        page: targetPage,
        pageSize: PAGE_SIZE,
      });
      setResults(data.items);
      setTotalHits(data.total_hits);
      setPage(data.page);
    } catch (err) {
      setErrorMsg(String(err));
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDetail(null);
    setPage(0);
    runSearch(0);
  }, [sourceTab, selectedInstanceId, effectiveKind]);

  useEffect(() => {
    if (!pendingOpen) return;

    const openTarget = async () => {
      const originInstanceId = pendingOpen.instanceId;
      const pk = pendingOpen.projectKey?.trim() || '';
      if (pk.includes('-')) {
        const dash = pk.indexOf('-');
        const src = pk.slice(0, dash);
        const id = pk.slice(dash + 1);
        if ((src === 'modrinth' || src === 'curseforge') && id) {
          onClearPendingOpen?.();
          setOpenedFromInstanceId(originInstanceId);
          setDetailLoading(true);
          setDetailTab('description');
          setVerFilterMc('all');
          setVerFilterLoader('all');
          setVerFilterType('all');
          setVerPage(0);
          try {
            const d = await invoke<ModDetail>('get_mod_details', { source: src, id });
            setDetail(d);
            return;
          } catch {} finally {
            setDetailLoading(false);
          }
        }
      }

      const rawQ = (pendingOpen.query || '').trim();
      onClearPendingOpen?.();
      if (!rawQ) return;
      const cleanQ = rawQ
        .replace(/["']?\s*#.*$/, '')
        .replace(/\.(jar|zip)(\.disabled)?$/i, '')
        .replace(/["']/g, '')
        .trim();
      setQuery(cleanQ);
      setDetailLoading(true);
      try {
        const inst = instances.find((i) => i.id === pendingOpen.instanceId) || targetInstance;
        let pageRes = await invoke<ModSearchPage>('search_mods', {
          source: 'combined',
          query: cleanQ,
          mcVersion: inst ? inst.mc_version : 'all',
          loader: inst ? inst.loader : 'all',
          projectType: pendingOpen.kind,
          page: 0,
          pageSize: 10,
        });
        if (pageRes.items.length === 0) {
          pageRes = await invoke<ModSearchPage>('search_mods', {
            source: 'combined',
            query: cleanQ,
            mcVersion: 'all',
            loader: 'all',
            projectType: pendingOpen.kind,
            page: 0,
            pageSize: 10,
          });
        }
        if (pageRes.items.length > 0) {
          const first = pageRes.items[0];
          const d = await invoke<ModDetail>('get_mod_details', {
            source: first.source,
            id: first.id,
          });
          setDetailTab('description');
          setVerFilterMc('all');
          setVerFilterLoader('all');
          setVerFilterType('all');
          setVerPage(0);
          setOpenedFromInstanceId(originInstanceId);
          setDetail(d);
        }
      } catch (err) {
        onNotify(`${err}`, 'error');
      } finally {
        setDetailLoading(false);
      }
    };

    openTarget();
  }, [pendingOpen]);

  const openModPage = async (item: ModItem) => {
    setOpenedFromInstanceId(null);
    setDetailLoading(true);
    setDetailTab('description');
    setVerFilterMc('all');
    setVerFilterLoader('all');
    setVerFilterType('all');
    setVerPage(0);
    try {
      const d = await invoke<ModDetail>('get_mod_details', {
        source: item.source,
        id: item.id,
      });
      setDetail(d);
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const rememberInstalledMod = (instId: string, modKey: string, fileName: string) => {
    const storageKey = `karpi_mods_map_${instId}`;
    try {
      const existing = JSON.parse(localStorage.getItem(storageKey) || '{}') as Record<string, string>;
      existing[modKey] = fileName;
      localStorage.setItem(storageKey, JSON.stringify(existing));
    } catch {}
  };

  const handleInstallFile = async (verId: string, url: string, fileName: string) => {
    if (!targetInstance) {
      onNotify(t.createInstanceFirst, 'error');
      return;
    }
    setInstallingId(verId);
    const modKey = detail ? `${detail.source}-${detail.id}` : null;
    let prevFileName: string | null = null;
    if (modKey) {
      try {
        const saved = JSON.parse(localStorage.getItem(`karpi_mods_map_${targetInstance.id}`) || '{}') as Record<string, string>;
        prevFileName = saved[modKey] ?? null;
      } catch {}
    }

    try {
      await invoke<string>('install_mod_file', {
        instanceId: targetInstance.id,
        downloadUrl: url,
        fileName,
        projectType: effectiveKind,
        title: detail?.title ?? null,
        author: detail?.author ?? null,
        iconUrl: detail?.icon_url ?? null,
        projectKey: modKey,
        replaceFileName: prevFileName,
      });
      if (modKey) {
        rememberInstalledMod(targetInstance.id, modKey, fileName);
      }
      setInstalledFiles({ [verId]: true });
      await syncInstalledFromDisk(targetInstance.id);
      onModInstalled();
      onNotify(`${fileName} -> ${targetInstance.name}`, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setInstallingId(null);
    }
  };

  const handleQuickInstall = async (e: React.MouseEvent, mod: ModItem) => {
    e.stopPropagation();
    const key = `${mod.source}-${mod.id}`;
    if (isModpackMode) {
      setQuickBusyKey(key);
      try {
        const inst = await invoke<InstanceConfig>('install_catalog_modpack', {
          source: mod.source,
          modId: mod.id,
          title: mod.title,
          iconUrl: mod.icon_url,
        });
        setQuickDoneKeys((prev) => ({ ...prev, [key]: true }));
        onModInstalled();
        onNotify(`${t.mrpackImported}: ${inst.name}`, 'success');
      } catch (err) {
        setPackProgress(null);
        onNotify(`${err}`, 'error');
      } finally {
        setQuickBusyKey(null);
      }
      return;
    }

    if (!targetInstance) {
      onNotify(t.createInstanceFirst, 'error');
      return;
    }
    setQuickBusyKey(key);
    try {
      const fileName = await invoke<string>('quick_install_mod', {
        instanceId: targetInstance.id,
        source: mod.source,
        modId: mod.id,
        mcVersion: targetInstance.mc_version,
        loader: targetInstance.loader,
        projectType: effectiveKind,
        title: mod.title,
        author: mod.author,
        iconUrl: mod.icon_url,
      });
      rememberInstalledMod(targetInstance.id, key, fileName);
      setQuickDoneKeys((prev) => ({ ...prev, [key]: true }));
      await syncInstalledFromDisk(targetInstance.id);
      onModInstalled();
      onNotify(`${fileName} -> ${targetInstance.name}`, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setQuickBusyKey(null);
    }
  };

  const formatDownloads = (n: number) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return `${n}`;
  };

  const renderedDescriptionHtml = useMemo(() => {
    if (!detail?.body) return '';
    return marked.parse(detail.body, { async: false }) as string;
  }, [detail?.body]);

  /* ---------- MOD DETAIL PAGE ---------- */
  if (detail || detailLoading) {
    const isMod = contentKind === 'mod';
    const compatibleLatestVer = detail?.versions.find((v) => {
      if (!targetInstance) return false;
      const okMc = v.game_versions.includes(targetInstance.mc_version);
      const okLoader =
        !isMod ||
        targetInstance.loader === 'vanilla' ||
        v.loaders.some((l) => l.toLowerCase() === targetInstance.loader.toLowerCase());
      return okMc && okLoader;
    });

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <button
          onClick={() => {
            if (openedFromInstanceId && onReturnToInstance) {
              const target = openedFromInstanceId;
              setOpenedFromInstanceId(null);
              setDetail(null);
              onReturnToInstance(target);
            } else {
              setDetail(null);
            }
          }}
          style={{
            alignSelf: 'flex-start',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 12px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border)',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '13px',
          }}
        >
          <ArrowLeft size={14} /> {t.backToCatalog}
        </button>

        {detailLoading || !detail ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            {t.loadingModPage}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Mod Header */}
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                padding: '16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '16px',
              }}
            >
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flex: 1, minWidth: '260px' }}>
                {detail.icon_url ? (
                  <img
                    src={detail.icon_url}
                    alt={detail.title}
                    style={{ width: '68px', height: '68px', objectFit: 'cover', border: '1px solid var(--border)' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '68px',
                      height: '68px',
                      backgroundColor: 'var(--bg-hover)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Package size={28} color="var(--accent)" />
                  </div>
                )}

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        padding: '1px 6px',
                        backgroundColor: detail.source === 'modrinth' ? 'var(--green-dim)' : 'var(--accent-dim)',
                        color: detail.source === 'modrinth' ? '#4ade80' : 'var(--accent)',
                        border: `1px solid ${detail.source === 'modrinth' ? '#22c55e' : 'var(--accent)'}`,
                      }}
                    >
                      {detail.source.toUpperCase()}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {t.authorLabel}: {detail.author} • ↓ {formatDownloads(detail.downloads)}
                    </span>
                  </div>
                  <h2 style={{ fontSize: '20px', color: '#fff' }}>{detail.title}</h2>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{detail.description}</p>
                </div>
              </div>

              {compatibleLatestVer && targetInstance && (
                <button
                  disabled={installingId === compatibleLatestVer.id}
                  onClick={async () => {
                    if (isMod) {
                      setInstallingId(compatibleLatestVer.id);
                      try {
                        const fn = await invoke<string>('quick_install_mod', {
                          instanceId: targetInstance.id,
                          source: detail.source,
                          modId: detail.id,
                          mcVersion: targetInstance.mc_version,
                          loader: targetInstance.loader,
                          projectType: contentKind,
                          title: detail.title,
                          author: detail.author,
                          iconUrl: detail.icon_url,
                        });
                        rememberInstalledMod(targetInstance.id, `${detail.source}-${detail.id}`, fn);
                        setInstalledFiles((prev) => ({ ...prev, [compatibleLatestVer.id]: true }));
                        await syncInstalledFromDisk(targetInstance.id, contentKind);
                        onModInstalled();
                        onNotify(`${fn} -> ${targetInstance.name}`, 'success');
                      } catch (err) {
                        onNotify(`${err}`, 'error');
                      } finally {
                        setInstallingId(null);
                      }
                    } else {
                      handleInstallFile(
                        compatibleLatestVer.id,
                        compatibleLatestVer.download_url,
                        compatibleLatestVer.file_name
                      );
                    }
                  }}
                  style={{
                    padding: '10px 18px',
                    border: 'none',
                    backgroundColor: installedFiles[compatibleLatestVer.id] ? '#16a34a' : 'var(--accent)',
                    color: installedFiles[compatibleLatestVer.id] ? '#fff' : 'var(--on-accent)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    cursor: 'pointer',
                  }}
                >
                  {installedFiles[compatibleLatestVer.id] ||
                  diskModNames.has(compatibleLatestVer.file_name) ? (
                    <>
                      <Check size={14} /> {t.installedBtn}
                    </>
                  ) : (
                    <>
                      <Download size={14} /> {t.installBtn} ({targetInstance.mc_version})
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Target Instance bar */}
            <div
              style={{
                backgroundColor: '#111319',
                border: '1px solid var(--border)',
                padding: '9px 14px',
                fontSize: '12.5px',
              }}
            >
              {t.targetInstanceBar}:{' '}
              <strong style={{ color: 'var(--accent-text)' }}>
                {targetInstance
                  ? `${targetInstance.name} (${targetInstance.mc_version} / ${targetInstance.loader})`
                  : t.notSelected}
              </strong>
            </div>

            {/* Mod Page Tabs: Description | Gallery | Versions */}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
              {(
                [
                  { id: 'description', label: t.tabDescription, icon: <FileText size={14} /> },
                  {
                    id: 'gallery',
                    label: `${t.tabGallery} (${detail.gallery.length})`,
                    icon: <ImageIcon size={14} />,
                  },
                  {
                    id: 'versions',
                    label: `${t.tabVersions} (${detail.versions.length})`,
                    icon: <Layers size={14} />,
                  },
                ] as const
              ).map((tb) => {
                const active = detailTab === tb.id;
                return (
                  <button
                    key={tb.id}
                    onClick={() => setDetailTab(tb.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '10px 18px',
                      border: 'none',
                      borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
                      backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                      color: active ? '#fff' : 'var(--text-secondary)',
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    {tb.icon}
                    {tb.label}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Markdown Description */}
            {detailTab === 'description' && (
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
                {detail.categories.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {detail.categories.map((cat) => (
                      <span
                        key={cat}
                        style={{
                          fontSize: '11px',
                          padding: '2px 8px',
                          backgroundColor: 'var(--bg-hover)',
                          border: '1px solid var(--border)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                )}
                <div
                  className="mod-markdown"
                  dangerouslySetInnerHTML={{ __html: renderedDescriptionHtml }}
                />
              </div>
            )}

            {/* Tab 2: Gallery */}
            {detailTab === 'gallery' && (
              <div>
                {detail.gallery.length === 0 ? (
                  <div
                    style={{
                      padding: '32px',
                      textAlign: 'center',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {t.noScreenshots}
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                      gap: '10px',
                    }}
                  >
                    {detail.gallery.map((img, i) => (
                      <div
                        key={i}
                        onClick={() => setLightboxUrl(img.url)}
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border)',
                          cursor: 'pointer',
                          overflow: 'hidden',
                        }}
                      >
                        <img
                          src={img.url}
                          alt={img.title || `Screenshot ${i + 1}`}
                          style={{ width: '100%', height: '150px', objectFit: 'cover', display: 'block' }}
                        />
                        {img.title && (
                          <div style={{ padding: '7px 10px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                            {img.title}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Versions */}
            {detailTab === 'versions' &&
              (() => {
                const allMc = Array.from(new Set(detail.versions.flatMap((v) => v.game_versions)));
                const allLoaders = Array.from(new Set(detail.versions.flatMap((v) => v.loaders)));
                const filteredVersions = detail.versions.filter((v) => {
                  const okMc = verFilterMc === 'all' || v.game_versions.includes(verFilterMc);
                  const okLoader =
                    verFilterLoader === 'all' || v.loaders.includes(verFilterLoader);
                  const vtype = (v.version_type || 'release').toLowerCase();
                  const okType = verFilterType === 'all' || vtype === verFilterType;
                  return okMc && okLoader && okType;
                });

                const totalVerPages = Math.max(1, Math.ceil(filteredVersions.length / VER_PAGE_SIZE));
                const safeVerPage = Math.min(verPage, totalVerPages - 1);
                const pagedVersions = filteredVersions.slice(
                  safeVerPage * VER_PAGE_SIZE,
                  (safeVerPage + 1) * VER_PAGE_SIZE
                );

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        flexWrap: 'wrap',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border)',
                        padding: '10px 12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {t.mcVersionLabel}:
                        </span>
                        <select
                          value={verFilterMc}
                          onChange={(e) => {
                            setVerFilterMc(e.target.value);
                            setVerPage(0);
                          }}
                          style={{
                            backgroundColor: '#0c0d10',
                            border: '1px solid var(--border-bright)',
                            padding: '5px 8px',
                            color: '#fff',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '12px',
                            outline: 'none',
                          }}
                        >
                          <option value="all">{t.allVersionsOpt}</option>
                          {allMc.map((mc) => (
                            <option key={mc} value={mc}>
                              {mc}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {t.loaderLabel}:
                        </span>
                        <select
                          value={verFilterLoader}
                          onChange={(e) => {
                            setVerFilterLoader(e.target.value);
                            setVerPage(0);
                          }}
                          style={{
                            backgroundColor: '#0c0d10',
                            border: '1px solid var(--border-bright)',
                            padding: '5px 8px',
                            color: '#fff',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '12px',
                            outline: 'none',
                          }}
                        >
                          <option value="all">{t.allLoadersOpt}</option>
                          {allLoaders.map((ld) => (
                            <option key={ld} value={ld}>
                              {ld}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {t.versionTypeLabel}:
                        </span>
                        <select
                          value={verFilterType}
                          onChange={(e) => {
                            setVerFilterType(e.target.value);
                            setVerPage(0);
                          }}
                          style={{
                            backgroundColor: '#0c0d10',
                            border: '1px solid var(--border-bright)',
                            padding: '5px 8px',
                            color: '#fff',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '12px',
                            outline: 'none',
                          }}
                        >
                          <option value="all">{t.allTypesOpt}</option>
                          <option value="release">Release</option>
                          <option value="beta">Beta</option>
                          <option value="alpha">Alpha</option>
                        </select>
                      </div>

                      {targetInstance && (
                        <button
                          onClick={() => {
                            setVerFilterMc(
                              allMc.includes(targetInstance.mc_version)
                                ? targetInstance.mc_version
                                : 'all'
                            );
                            setVerFilterLoader(
                              isMod && allLoaders.includes(targetInstance.loader.toLowerCase())
                                ? targetInstance.loader.toLowerCase()
                                : 'all'
                            );
                            setVerPage(0);
                          }}
                          style={{
                            marginLeft: 'auto',
                            padding: '5px 10px',
                            border: '1px solid var(--accent)',
                            backgroundColor: 'var(--accent-dim)',
                            color: '#fff',
                            fontSize: '11.5px',
                            cursor: 'pointer',
                          }}
                        >
                          {t.matchInstanceBtn} ({targetInstance.mc_version} • {targetInstance.loader})
                        </button>
                      )}
                    </div>

                    {pagedVersions.length === 0 ? (
                      <div
                        style={{
                          padding: '20px',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {t.noFilesForFilter}
                      </div>
                    ) : (
                      <>
                        {pagedVersions.map((ver) => {
                          const isInst = installingId === ver.id;
                          const isDone = diskModNames.has(ver.file_name);
                          const vtype = (ver.version_type || 'release').toLowerCase();
                          const typeColor =
                            vtype === 'alpha' ? '#f87171' : vtype === 'beta' ? '#fbbf24' : '#4ade80';
                          const typeBg =
                            vtype === 'alpha'
                              ? 'rgba(239,68,68,0.14)'
                              : vtype === 'beta'
                                ? 'rgba(245,158,11,0.14)'
                                : 'rgba(34,197,94,0.14)';
                          return (
                            <div
                              key={ver.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '10px 12px',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border)',
                                gap: '12px',
                              }}
                            >
                              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                <div style={{ fontSize: '13px', color: '#fff', fontFamily: 'var(--font-mono)' }}>
                                  {ver.file_name}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
                                  <span
                                    style={{
                                      fontSize: '11px',
                                      fontFamily: 'var(--font-mono)',
                                      padding: '1px 6px',
                                      backgroundColor: typeBg,
                                      border: `1px solid ${typeColor}`,
                                      color: typeColor,
                                      textTransform: 'uppercase',
                                    }}
                                  >
                                    {vtype}
                                  </span>
                                  {ver.game_versions.slice(0, 5).map((gv) => (
                                    <span
                                      key={gv}
                                      style={{
                                        fontSize: '11px',
                                        fontFamily: 'var(--font-mono)',
                                        padding: '1px 6px',
                                        backgroundColor: '#1f2430',
                                        border: '1px solid var(--border-bright)',
                                        color: '#e5e7eb',
                                      }}
                                    >
                                      MC {gv}
                                    </span>
                                  ))}
                                  {ver.loaders.map((ld) => (
                                    <span
                                      key={ld}
                                      style={{
                                        fontSize: '11px',
                                        fontFamily: 'var(--font-mono)',
                                        padding: '1px 6px',
                                        backgroundColor: 'var(--accent-dim)',
                                        border: '1px solid var(--accent)',
                                        color: 'var(--accent-text)',
                                      }}
                                    >
                                      {ld}
                                    </span>
                                  ))}
                                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                    {(ver.size_bytes / 1024).toFixed(0)} KB
                                  </span>
                                </div>
                              </div>
                              <button
                                disabled={isInst || !targetInstance}
                                onClick={() => handleInstallFile(ver.id, ver.download_url, ver.file_name)}
                                style={{
                                  padding: '7px 14px',
                                  border: 'none',
                                  backgroundColor: isDone ? '#16a34a' : 'var(--accent)',
                                  color: isDone ? '#fff' : 'var(--on-accent)',
                                  fontSize: '12.5px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  cursor: 'pointer',
                                  flexShrink: 0,
                                }}
                              >
                                {isInst ? (
                                  t.downloadingBtn
                                ) : isDone ? (
                                  <>
                                    <Check size={13} /> {t.installedBtn}
                                  </>
                                ) : (
                                  <>
                                    <Download size={13} /> {t.downloadBtn}
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}

                        {totalVerPages > 1 && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '10px 14px',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border)',
                              marginTop: '2px',
                            }}
                          >
                            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                              {t.pageLabel} <strong style={{ color: '#fff' }}>{safeVerPage + 1}</strong> {t.ofLabel}{' '}
                              <strong style={{ color: '#fff' }}>{totalVerPages}</strong> ({t.totalLabel} {filteredVersions.length})
                            </span>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                disabled={safeVerPage === 0}
                                onClick={() => setVerPage(safeVerPage - 1)}
                                style={{
                                  padding: '6px 12px',
                                  border: '1px solid var(--border-bright)',
                                  backgroundColor: safeVerPage === 0 ? 'transparent' : 'var(--bg-hover)',
                                  color: safeVerPage === 0 ? 'var(--text-muted)' : '#fff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  cursor: safeVerPage === 0 ? 'default' : 'pointer',
                                }}
                              >
                                <ChevronLeft size={14} /> {t.prevBtn}
                              </button>
                              <button
                                disabled={safeVerPage + 1 >= totalVerPages}
                                onClick={() => setVerPage(safeVerPage + 1)}
                                style={{
                                  padding: '6px 12px',
                                  border: '1px solid var(--accent)',
                                  backgroundColor: safeVerPage + 1 >= totalVerPages ? 'transparent' : 'var(--accent)',
                                  color: safeVerPage + 1 >= totalVerPages ? 'var(--text-muted)' : 'var(--on-accent)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  cursor: safeVerPage + 1 >= totalVerPages ? 'default' : 'pointer',
                                }}
                              >
                                {t.nextBtn} <ChevronRight size={14} />
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}
          </div>
        )}

        {/* Lightbox */}
        {lightboxUrl && (
          <div
            onClick={() => setLightboxUrl(null)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0,0,0,0.88)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 120,
              padding: '24px',
            }}
          >
            <button
              onClick={() => setLightboxUrl(null)}
              style={{
                position: 'absolute',
                top: '18px',
                right: '18px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                color: '#fff',
                padding: '6px',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>
            <img
              src={lightboxUrl}
              alt="Preview"
              style={{ maxWidth: '92vw', maxHeight: '88vh', border: '1px solid var(--border-bright)' }}
            />
          </div>
        )}
      </div>
    );
  }

  /* ---------- CATALOG VIEW ---------- */
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <Package size={22} color="var(--accent-text)" />
          <div>
            <h1 style={{ fontSize: '20px', color: '#fff' }}>
              {effectiveKind === 'resourcepack'
                ? t.resourcePacksTab
                : effectiveKind === 'shader'
                  ? t.shadersTab
                  : effectiveKind === 'modpack'
                    ? t.modpacksTab
                    : t.modsTitle}
            </h1>
            <p style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>
              {t.modsSubtitle} ({totalHits.toLocaleString()})
            </p>
          </div>
        </div>

        {!isModpackMode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.instanceLabel}:</span>
            <select
              value={targetInstance?.id || ''}
              onChange={(e) => onSelectInstanceId(e.target.value)}
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-bright)',
                padding: '6px 10px',
                color: '#fff',
                fontSize: '12.5px',
                outline: 'none',
              }}
            >
              {instances.length === 0 ? (
                <option value="">{t.noInstancesOpt}</option>
              ) : (
                instances.map((inst) => (
                  <option key={inst.id} value={inst.id} style={{ background: '#161920' }}>
                    {inst.name} ({inst.mc_version} • {inst.loader})
                  </option>
                ))
              )}
            </select>
          </div>
        )}
      </div>

      {packProgress && (
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--accent)',
            padding: '10px 14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '5px' }}>
            <span>{packProgress.stage}</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{packProgress.progress}%</span>
          </div>
          <div style={{ width: '100%', height: '6px', backgroundColor: '#0c0d10' }}>
            <div
              style={{
                width: `${packProgress.progress}%`,
                height: '100%',
                backgroundColor: 'var(--accent)',
                transition: 'width 0.15s linear',
              }}
            />
          </div>
        </div>
      )}

      {/* 3 Source Tabs + Mods/Modpacks + Search */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', border: '1px solid var(--border)' }}>
            {(
              [
                { id: 'modrinth', label: 'Modrinth' },
                { id: 'curseforge', label: 'CurseForge' },
                { id: 'combined', label: t.combinedTab },
              ] as { id: ModSourceTab; label: string }[]
            ).map((tb) => {
              const active = sourceTab === tb.id;
              return (
                <button
                  key={tb.id}
                  onClick={() => setSourceTab(tb.id)}
                  style={{
                    padding: '8px 16px',
                    border: 'none',
                    borderRight: '1px solid var(--border)',
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)', color: active ? 'var(--on-accent)' : 'var(--text-secondary)',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  {tb.label}
                </button>
              );
            })}
          </div>

          {contentKind === 'mod' && (
            <div style={{ display: 'flex', border: '1px solid var(--border)' }}>
              <button
                onClick={() => setModsSubTab('mod')}
                style={{
                  padding: '8px 14px',
                  border: 'none',
                  borderRight: '1px solid var(--border)',
                  backgroundColor: modsSubTab === 'mod' ? 'var(--accent)' : 'var(--bg-card)',
                  color: modsSubTab === 'mod' ? 'var(--on-accent)' : 'var(--text-secondary)',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                {t.modsTabLabel}
              </button>
              <button
                onClick={() => setModsSubTab('modpack')}
                style={{
                  padding: '8px 14px',
                  border: 'none',
                  backgroundColor: modsSubTab === 'modpack' ? 'var(--accent)' : 'var(--bg-card)',
                  color: modsSubTab === 'modpack' ? 'var(--on-accent)' : 'var(--text-secondary)',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                {t.modpacksTab}
              </button>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            runSearch(0);
          }}
          style={{ display: 'flex', flex: 1, minWidth: '240px', maxWidth: '420px' }}
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            style={{
              flex: 1,
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border)',
              padding: '8px 12px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            style={{
              padding: '0 14px',
              border: '1px solid var(--accent)',
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            <Search size={14} /> {t.searchBtn}
          </button>
        </form>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '12px',
            backgroundColor: 'rgba(239,68,68,0.1)',
            border: '1px solid var(--red)',
            color: '#fca5a5',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Results list */}
      {loading ? (
        <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          {t.loadingPage} {page + 1}...
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '10px' }}>
            {results.map((mod) => {
              const modKey = `${mod.source}-${mod.id}`;
              const isQuickBusy = quickBusyKey === modKey;
              const slugNorm = mod.slug.toLowerCase().replace(/[^a-z0-9]/g, '');
              const isOnDiskByName =
                slugNorm.length >= 3 &&
                Array.from(diskModNames).some((fn) =>
                  fn.toLowerCase().replace(/[^a-z0-9]/g, '').includes(slugNorm)
                );
              const isQuickDone = quickDoneKeys[modKey] || isOnDiskByName;

              return (
                <div
                  key={modKey}
                  onClick={() => openModPage(mod)}
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    padding: '12px',
                    display: 'flex',
                    gap: '12px',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--accent)')}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
                >
                  {mod.icon_url ? (
                    <img
                      src={mod.icon_url}
                      alt={mod.title}
                      style={{ width: '52px', height: '52px', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border)' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '52px',
                        height: '52px',
                        backgroundColor: 'var(--bg-hover)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Package size={24} color="var(--accent)" />
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span
                          style={{
                            fontSize: '14px',
                            color: '#fff',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {mod.title}
                        </span>
                        <span
                          style={{
                            fontSize: '10px',
                            fontFamily: 'var(--font-mono)',
                            padding: '1px 5px',
                            backgroundColor: mod.source === 'modrinth' ? 'var(--green-dim)' : 'var(--accent-dim)',
                            color: mod.source === 'modrinth' ? '#4ade80' : 'var(--accent)',
                            flexShrink: 0,
                          }}
                        >
                          {mod.source === 'modrinth' ? 'MR' : 'CF'}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--text-secondary)',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          marginTop: '3px',
                        }}
                      >
                        {mod.description}
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: '7px',
                        gap: '8px',
                      }}
                    >
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {mod.author} • ↓ {formatDownloads(mod.downloads)}
                      </span>

                      <button
                        disabled={isQuickBusy || (!isModpackMode && !targetInstance)}
                        onClick={(e) => handleQuickInstall(e, mod)}
                        title={t.downloadBtn}
                        style={{
                          padding: '3px 9px',
                          border: 'none',
                          backgroundColor: isQuickDone ? '#16a34a' : 'var(--accent)',
                          color: isQuickDone ? '#fff' : 'var(--on-accent)',
                          fontSize: '11.5px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        {isQuickBusy ? (
                          '...'
                        ) : isQuickDone ? (
                          <>
                            <Check size={12} /> {t.installedBtn}
                          </>
                        ) : (
                          <>
                            <Download size={12} /> {t.downloadBtn}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination bar */}
          {totalHits > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                marginTop: '4px',
              }}
            >
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {t.pageLabel} <strong style={{ color: '#fff' }}>{page + 1}</strong> {t.ofLabel}{' '}
                <strong style={{ color: '#fff' }}>{totalPages}</strong> ({t.totalLabel} {totalHits.toLocaleString()})
              </span>

              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  disabled={page === 0}
                  onClick={() => runSearch(page - 1)}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid var(--border-bright)',
                    backgroundColor: page === 0 ? 'transparent' : 'var(--bg-hover)',
                    color: page === 0 ? 'var(--text-muted)' : '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: page === 0 ? 'default' : 'pointer',
                  }}
                >
                  <ChevronLeft size={14} /> {t.prevBtn}
                </button>

                <button
                  disabled={page + 1 >= totalPages}
                  onClick={() => runSearch(page + 1)}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid var(--accent)',
                    backgroundColor: page + 1 >= totalPages ? 'transparent' : 'var(--accent)',
                    color: page + 1 >= totalPages ? 'var(--text-muted)' : 'var(--on-accent)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: page + 1 >= totalPages ? 'default' : 'pointer',
                  }}
                >
                  {t.nextBtn} <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
