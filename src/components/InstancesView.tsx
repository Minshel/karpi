import React, { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  ArrowLeft,
  ArrowUpDown,
  Clock,
  Compass,
  Copy,
  Download,
  FolderKanban,
  FolderOpen,
  Gamepad2,
  Image,
  Package,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  InstalledModFile,
  InstanceConfig,
  LaunchProgressEvent,
  McVersionEntry,
} from '../types';
import type { Translations } from '../i18n';

interface InstancesViewProps {
  instances: InstanceConfig[];
  defaultRamGb: number;
  launchProgress: LaunchProgressEvent | null;
  runningInstanceId: string | null;
  onRefreshInstances: () => Promise<void>;
  onLaunchInstance: (id: string) => void;
  onOpenModsForInstance: (id: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  t: Translations;
}

interface UnifiedContentItem extends InstalledModFile {
  kind: 'mods' | 'resourcepacks' | 'shaderpacks';
}

export const InstancesView: React.FC<InstancesViewProps> = ({
  instances,
  defaultRamGb,
  launchProgress,
  runningInstanceId,
  onRefreshInstances,
  onLaunchInstance,
  onOpenModsForInstance,
  onNotify,
  t,
}) => {
  const [selectedInstance, setSelectedInstance] = useState<InstanceConfig | null>(null);
  const [detailTab, setDetailTab] = useState<'content' | 'logs'>('content');
  const [contentFilter, setContentFilter] = useState<'all' | 'mods' | 'resourcepacks' | 'shaderpacks'>('all');
  const [contentSearch, setContentSearch] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [allContent, setAllContent] = useState<UnifiedContentItem[]>([]);
  const [instanceLog, setInstanceLog] = useState('');
  const [showInstanceSettings, setShowInstanceSettings] = useState(false);

  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [mcVersions, setMcVersions] = useState<McVersionEntry[]>([]);
  const [includeSnapshots, setIncludeSnapshots] = useState(false);
  const [name, setName] = useState('');
  const [mcVersion, setMcVersion] = useState('1.21.1');
  const [loader, setLoader] = useState('fabric');
  const [loaderVersions, setLoaderVersions] = useState<string[]>([]);
  const [loaderVersion, setLoaderVersion] = useState('');
  const [ramGb, setRamGb] = useState(defaultRamGb);
  const [creating, setCreating] = useState(false);

  // Instance edit state
  const [editRam, setEditRam] = useState(4);
  const [editJvm, setEditJvm] = useState('');

  // .mrpack import/export state
  const [mrpackProgress, setMrpackProgress] = useState<{ stage: string; progress: number } | null>(
    null
  );
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const unlistenPromise = listen<{ stage: string; progress: number }>(
      'mrpack-progress',
      (event) => {
        setMrpackProgress(event.payload);
        if (event.payload.progress >= 100) {
          setTimeout(() => setMrpackProgress(null), 1400);
        }
      }
    );
    return () => {
      unlistenPromise.then((u) => u());
    };
  }, []);

  const handleImportMrpack = async () => {
    const filePath = await invoke<string | null>('pick_mrpack_file');
    if (!filePath) return;
    try {
      await invoke<InstanceConfig>('import_mrpack', { filePath });
      await onRefreshInstances();
      onNotify(t.mrpackImported, 'success');
    } catch (err) {
      setMrpackProgress(null);
      onNotify(`${err}`, 'error');
    }
  };

  const handleExportMrpack = async (instId: string) => {
    setExporting(true);
    try {
      const savedPath = await invoke<string>('export_mrpack', { instanceId: instId });
      onNotify(`${t.mrpackExported} (${savedPath})`, 'success');
    } catch (err) {
      const msg = String(err);
      if (!msg.includes('cancelled')) {
        onNotify(msg, 'error');
      }
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    if (showCreate) {
      invoke<McVersionEntry[]>('fetch_minecraft_versions', { includeSnapshots })
        .then((list) => {
          setMcVersions(list);
          if (list.length > 0 && !list.some((v) => v.id === mcVersion)) {
            setMcVersion(list[0].id);
          }
        })
        .catch((e) => onNotify(`${e}`, 'error'));
    }
  }, [showCreate, includeSnapshots]);

  useEffect(() => {
    if (showCreate && loader !== 'vanilla' && mcVersion) {
      setLoaderVersions([]);
      setLoaderVersion('');
      invoke<string[]>('fetch_loader_versions', { loader, mcVersion })
        .then((list) => setLoaderVersions(list))
        .catch(() => setLoaderVersions([]));
    } else {
      setLoaderVersions([]);
      setLoaderVersion('');
    }
  }, [showCreate, loader, mcVersion]);

  const loadAllContent = async (id: string) => {
    try {
      const [mods, rps, shaders] = await Promise.all([
        invoke<InstalledModFile[]>('list_instance_content', { instanceId: id, folderType: 'mods' }),
        invoke<InstalledModFile[]>('list_instance_content', { instanceId: id, folderType: 'resourcepacks' }),
        invoke<InstalledModFile[]>('list_instance_content', { instanceId: id, folderType: 'shaderpacks' }),
      ]);
      const merged: UnifiedContentItem[] = [
        ...mods.map((m) => ({ ...m, kind: 'mods' as const })),
        ...rps.map((r) => ({ ...r, kind: 'resourcepacks' as const })),
        ...shaders.map((s) => ({ ...s, kind: 'shaderpacks' as const })),
      ];
      setAllContent(merged);
    } catch {
      setAllContent([]);
    }
  };

  const loadLog = async (id: string) => {
    try {
      const txt = await invoke<string>('read_instance_log', { id });
      setInstanceLog(txt);
    } catch {
      setInstanceLog('');
    }
  };

  const openInstanceMenu = async (inst: InstanceConfig) => {
    setSelectedInstance(inst);
    setDetailTab('content');
    setContentFilter('all');
    setContentSearch('');
    setEditRam(inst.ram_gb);
    setEditJvm(inst.jvm_args);
    await loadAllContent(inst.id);
    await loadLog(inst.id);
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      await invoke<InstanceConfig>('create_instance', {
        name: name.trim() || `Karpi ${mcVersion}`,
        mcVersion,
        loader,
        loaderVersion,
        ramGb,
      });
      await onRefreshInstances();
      setShowCreate(false);
      setName('');
      onNotify(t.instanceCreated, 'success');
    } catch (err) {
      onNotify(`${err}`, 'error');
    } finally {
      setCreating(false);
    }
  };

  const filteredContent = useMemo(() => {
    let list = allContent;
    if (contentFilter !== 'all') {
      list = list.filter((i) => i.kind === contentFilter);
    }
    if (contentSearch.trim()) {
      const q = contentSearch.toLowerCase();
      list = list.filter((i) => i.file_name.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) =>
      sortAsc ? a.file_name.localeCompare(b.file_name) : b.file_name.localeCompare(a.file_name)
    );
  }, [allContent, contentFilter, contentSearch, sortAsc]);

  /* ---------- INSTANCE DETAIL MENU (MODRINTH-STYLE) ---------- */
  if (selectedInstance) {
    const isLaunching = launchProgress && launchProgress.instance_id === selectedInstance.id;
    const isThisRunning = runningInstanceId === selectedInstance.id;
    const anyRunning = runningInstanceId !== null;

    const lastPlayedText = selectedInstance.last_played
      ? new Date(selectedInstance.last_played * 1000).toLocaleDateString()
      : t.neverPlayed;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Header Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setSelectedInstance(null)}
              title={t.backToInstances}
              style={{
                width: '34px',
                height: '34px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={16} />
            </button>

            <div
              style={{
                width: '48px',
                height: '48px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-bright)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Gamepad2 size={24} color="var(--accent)" />
            </div>

            <div>
              <h1 style={{ fontSize: '20px', color: '#fff', lineHeight: 1.2 }}>
                {selectedInstance.name}
              </h1>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                  marginTop: '3px',
                }}
              >
                <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-text)' }}>
                  {selectedInstance.loader} {selectedInstance.mc_version}
                </span>
                <span>•</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={12} /> {lastPlayedText}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              disabled={!!isLaunching || anyRunning}
              onClick={() => onLaunchInstance(selectedInstance.id)}
              style={{
                padding: '9px 20px',
                border: 'none',
                backgroundColor: anyRunning ? '#374151' : '#16a34a',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '14px',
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

            <button
              onClick={() => setShowInstanceSettings(true)}
              title={t.navSettings}
              style={{
                width: '38px',
                height: '38px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-bright)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Settings size={16} />
            </button>
          </div>
        </div>

        {/* Launch progress bar */}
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

        {/* Top Pill Tabs: Content | Logs (No Share, Worlds, Files) */}
        <div style={{ display: 'flex', gap: '6px', borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>
          <button
            onClick={() => setDetailTab('content')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              padding: '7px 14px',
              border: detailTab === 'content' ? '1px solid var(--accent)' : '1px solid var(--border)',
              backgroundColor: detailTab === 'content' ? 'var(--accent-dim)' : 'var(--bg-card)',
              color: detailTab === 'content' ? '#fff' : 'var(--text-secondary)',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <Package size={14} color={detailTab === 'content' ? 'var(--accent-text)' : 'currentColor'} />
            {t.tabContent}
          </button>

          <button
            onClick={() => {
              setDetailTab('logs');
              loadLog(selectedInstance.id);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              padding: '7px 14px',
              border: detailTab === 'logs' ? '1px solid var(--accent)' : '1px solid var(--border)',
              backgroundColor: detailTab === 'logs' ? 'var(--accent-dim)' : 'var(--bg-card)',
              color: detailTab === 'logs' ? '#fff' : 'var(--text-secondary)',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <Terminal size={14} color={detailTab === 'logs' ? 'var(--accent-text)' : 'currentColor'} />
            {t.tabLogs}
          </button>
        </div>

        {/* TAB: CONTENT */}
        {detailTab === 'content' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* Search + Upload files + Browse content */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div
                style={{
                  flex: 1,
                  minWidth: '220px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  padding: '7px 12px',
                }}
              >
                <Search size={14} color="var(--text-muted)" />
                <input
                  type="text"
                  value={contentSearch}
                  onChange={(e) => setContentSearch(e.target.value)}
                  placeholder={`${t.searchProjectsPlaceholder} (${allContent.length})`}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#fff',
                    fontSize: '13px',
                  }}
                />
              </div>

              <button
                onClick={async () => {
                  const targetFolder =
                    contentFilter === 'all' ? 'mods' : contentFilter;
                  const added = await invoke<string[]>('upload_instance_files', {
                    instanceId: selectedInstance.id,
                    folderType: targetFolder,
                  });
                  if (added.length > 0) {
                    await loadAllContent(selectedInstance.id);
                    await onRefreshInstances();
                    onNotify(`${added.length} ${t.filesAddedMsg}`, 'success');
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-bright)',
                  color: '#fff',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                <Upload size={14} /> {t.uploadFilesBtn}
              </button>

              <button
                onClick={() => onOpenModsForInstance(selectedInstance.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  backgroundColor: 'var(--accent)', border: '1px solid var(--accent)', color: 'var(--on-accent)',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                <Compass size={14} /> {t.browseContentBtn}
              </button>
            </div>

            {/* Filter & Sort bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setSortAsc((v) => !v)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 10px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-secondary)',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  <ArrowUpDown size={12} /> {sortAsc ? t.sortNameAsc : t.sortNameDesc}
                </button>

                {(
                  [
                    { id: 'all', label: t.allFilterLabel },
                    { id: 'mods', label: t.modsTabLabel },
                    { id: 'resourcepacks', label: t.resourcePacksTab },
                    { id: 'shaderpacks', label: t.shadersTab },
                  ] as const
                ).map((f) => {
                  const active = contentFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setContentFilter(f.id)}
                      style={{
                        padding: '5px 11px',
                        border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                        backgroundColor: active ? 'var(--accent-dim)' : 'var(--bg-card)',
                        color: active ? '#fff' : 'var(--text-secondary)',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => loadAllContent(selectedInstance.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 10px',
                  backgroundColor: 'transparent',
                  border: '1px solid var(--border)',
                  color: 'var(--text-secondary)',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={12} /> {t.refreshBtn}
              </button>
            </div>

            {/* Content Table */}
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)' }}>
              {/* Table Header */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 240px 110px',
                  padding: '9px 14px',
                  borderBottom: '1px solid var(--border)',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                }}
              >
                <span>{t.colProject}</span>
                <span>{t.colVersion}</span>
                <span style={{ textAlign: 'right' }}>{t.colActions}</span>
              </div>

              {filteredContent.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  {t.folderEmptyGeneric}
                </div>
              ) : (
                filteredContent.map((item) => {
                  const fallbackTitle = item.file_name
                    .replace(/\.disabled$/, '')
                    .replace(/\.(jar|zip)$/, '');
                  const title = item.display_name || fallbackTitle;
                  const subtitle = item.author || t.uploadedFileLabel;
                  const versionLabel = item.version || (item.size_bytes > 0 ? `${(item.size_bytes / 1024).toFixed(0)} KB` : 'Folder');
                  const KindIcon =
                    item.kind === 'resourcepacks'
                      ? Image
                      : item.kind === 'shaderpacks'
                        ? Sparkles
                        : Package;

                  return (
                    <div
                      key={`${item.kind}-${item.file_name}`}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 240px 110px',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderBottom: '1px solid var(--border)',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        {item.icon_data_url ? (
                          <img
                            src={item.icon_data_url}
                            alt={title}
                            style={{
                              width: '38px',
                              height: '38px',
                              objectFit: 'cover',
                              border: '1px solid var(--border)',
                              flexShrink: 0,
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '38px',
                              height: '38px',
                              backgroundColor: 'var(--bg-hover)',
                              border: '1px solid var(--border)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <KindIcon size={18} color="var(--accent-text)" />
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '15px',
                              color: item.enabled ? '#fff' : 'var(--text-muted)',
                              textDecoration: item.enabled ? 'none' : 'line-through',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {title}
                          </div>
                          <div
                            style={{
                              fontSize: '11.5px',
                              color: 'var(--text-secondary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {subtitle}
                          </div>
                        </div>
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '12.5px',
                            fontFamily: 'var(--font-mono)',
                            color: '#fff',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {versionLabel}
                        </div>
                        <div
                          style={{
                            fontSize: '11px',
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--text-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.file_name}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' }}>
                        {/* Toggle Switch */}
                        <button
                          onClick={async () => {
                            await invoke('toggle_instance_content', {
                              instanceId: selectedInstance.id,
                              folderType: item.kind,
                              fileName: item.file_name,
                            });
                            await loadAllContent(selectedInstance.id);
                            await onRefreshInstances();
                          }}
                          style={{
                            width: '36px',
                            height: '20px',
                            border: '1px solid var(--border-bright)',
                            backgroundColor: item.enabled ? '#16a34a' : '#262b36',
                            position: 'relative',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <span
                            style={{
                              position: 'absolute',
                              top: '2px',
                              left: item.enabled ? '18px' : '2px',
                              width: '14px',
                              height: '14px',
                              backgroundColor: '#fff',
                              transition: 'left 0.14s ease',
                            }}
                          />
                        </button>

                        <button
                          onClick={async () => {
                            await invoke('delete_instance_content', {
                              instanceId: selectedInstance.id,
                              folderType: item.kind,
                              fileName: item.file_name,
                            });
                            await loadAllContent(selectedInstance.id);
                            await onRefreshInstances();
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#f87171',
                            cursor: 'pointer',
                            display: 'flex',
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB: LOGS */}
        {detailTab === 'logs' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                logs/latest.log
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => loadLog(selectedInstance.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-bright)',
                    color: '#fff',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={12} /> {t.refreshBtn}
                </button>
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(instanceLog);
                    onNotify(t.logCopiedMsg, 'success');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    backgroundColor: 'var(--accent)',
                    border: 'none',
                    color: 'var(--on-accent)',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  <Copy size={12} /> {t.copyBtn}
                </button>
              </div>
            </div>

            <textarea
              readOnly
              value={instanceLog || t.noLogsYet}
              style={{
                width: '100%',
                height: '380px',
                backgroundColor: '#08090c',
                border: '1px solid var(--border)',
                padding: '12px',
                color: '#d1d5db',
                fontFamily: 'var(--font-mono)',
                fontSize: '11.5px',
                lineHeight: 1.5,
                resize: 'vertical',
                outline: 'none',
                userSelect: 'text',
              }}
            />
          </div>
        )}

        {/* Instance Settings Modal (Gear button) */}
        {showInstanceSettings && (
          <div
            onClick={() => setShowInstanceSettings(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0,0,0,0.75)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 95,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '480px',
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-bright)',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '16px', color: '#fff' }}>{selectedInstance.name}</h3>
                <button
                  onClick={() => setShowInstanceSettings(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  <X size={15} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{t.ramLabel}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-text)' }}>
                    {editRam} {t.ramUnit}
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={16}
                  value={editRam}
                  onChange={(e) => setEditRam(Number(e.target.value))}
                  style={{ accentColor: 'var(--accent)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>JVM Args</label>
                <input
                  type="text"
                  value={editJvm}
                  onChange={(e) => setEditJvm(e.target.value)}
                  style={{
                    backgroundColor: '#0c0d10',
                    border: '1px solid var(--border)',
                    padding: '8px 10px',
                    color: '#fff',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11.5px',
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => invoke('open_instance_folder', { id: selectedInstance.id })}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-bright)',
                    color: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <FolderOpen size={14} /> {t.folderBtn}
                </button>
                <button
                  disabled={exporting}
                  onClick={() => handleExportMrpack(selectedInstance.id)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-bright)',
                    color: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={14} /> {exporting ? '...' : t.exportMrpackBtn}
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <button
                  onClick={async () => {
                    await invoke('delete_instance', { id: selectedInstance.id });
                    setShowInstanceSettings(false);
                    setSelectedInstance(null);
                    await onRefreshInstances();
                    onNotify(`${t.instanceDeleted}: ${selectedInstance.name}`, 'info');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    backgroundColor: 'rgba(239,68,68,0.12)',
                    border: '1px solid var(--red)',
                    color: '#fca5a5',
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={14} /> {t.deleteBtn}
                </button>

                <button
                  onClick={async () => {
                    const updated = await invoke<InstanceConfig>('update_instance', {
                      id: selectedInstance.id,
                      name: selectedInstance.name,
                      ramGb: editRam,
                      jvmArgs: editJvm,
                    });
                    setSelectedInstance(updated);
                    await onRefreshInstances();
                    setShowInstanceSettings(false);
                    onNotify(t.instanceSaved, 'success');
                  }}
                  style={{
                    padding: '8px 18px',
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
          </div>
        )}
      </div>
    );
  }

  /* ---------- INSTANCES GRID ---------- */
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <FolderKanban size={22} color="var(--accent)" />
          <div>
            <h1 style={{ fontSize: '20px', color: '#fff' }}>{t.instancesTitle}</h1>
            <p style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>{t.instancesSubtitle}</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            disabled={!!mrpackProgress}
            onClick={handleImportMrpack}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              border: '1px solid var(--border-bright)',
              backgroundColor: 'var(--bg-card)',
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            <Upload size={14} /> {t.importMrpackBtn}
          </button>

          <button
            onClick={() => setShowCreate(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
              cursor: 'pointer',
            }}
          >
            <Plus size={14} /> {t.createInstance}
          </button>
        </div>
      </div>

      {mrpackProgress && (
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--accent)',
            padding: '10px 14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '5px' }}>
            <span>{mrpackProgress.stage}</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{mrpackProgress.progress}%</span>
          </div>
          <div style={{ width: '100%', height: '6px', backgroundColor: '#0c0d10' }}>
            <div
              style={{
                width: `${mrpackProgress.progress}%`,
                height: '100%',
                backgroundColor: 'var(--accent)',
                transition: 'width 0.15s linear',
              }}
            />
          </div>
        </div>
      )}

      {instances.length === 0 ? (
        <div
          style={{
            padding: '48px',
            backgroundColor: 'var(--bg-card)',
            border: '1px dashed var(--border-bright)',
            textAlign: 'center',
            color: 'var(--text-secondary)',
          }}
        >
          {t.noInstancesEmpty}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '12px' }}>
          {instances.map((inst) => (
            <div
              key={inst.id}
              onClick={() => openInstanceMenu(inst)}
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                padding: '14px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--accent)')}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    backgroundColor: 'var(--bg-hover)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <FolderOpen size={20} color="var(--accent)" />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: '15px',
                      color: '#fff',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {inst.name}
                  </div>
                  <div style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', color: 'var(--accent-text)' }}>
                    {inst.mc_version} • {inst.loader} {inst.loader_version}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '15px', color: 'var(--text-muted)' }}>
                <span>
                  {t.modsCountLabel}: {inst.mod_count} • {inst.ram_gb} {t.ramUnit} {t.ramLabel}
                </span>
                <button
                  disabled={runningInstanceId !== null}
                  onClick={(e) => {
                    e.stopPropagation();
                    onLaunchInstance(inst.id);
                  }}
                  style={{
                    padding: '5px 12px',
                    border: 'none',
                    backgroundColor: runningInstanceId !== null ? '#374151' : '#16a34a',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: runningInstanceId !== null ? 'not-allowed' : 'pointer',
                    opacity: runningInstanceId !== null && runningInstanceId !== inst.id ? 0.6 : 1,
                  }}
                >
                  <Play size={12} fill="#fff" />{' '}
                  {runningInstanceId === inst.id ? t.runningLabel : t.play}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Instance Modal */}
      {showCreate && (
        <div
          onClick={() => setShowCreate(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 90,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '460px',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-bright)',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '17px', color: '#fff' }}>{t.modalCreateTitle}</h3>
              <button
                onClick={() => setShowCreate(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.nameLabel}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`Karpi ${mcVersion}`}
                style={{
                  backgroundColor: '#0c0d10',
                  border: '1px solid var(--border)',
                  padding: '8px 10px',
                  color: '#fff',
                  outline: 'none',
                }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.mcVersionLabel}</label>
                  <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={includeSnapshots}
                      onChange={(e) => setIncludeSnapshots(e.target.checked)}
                    />
                    {t.snapshotsLabel}
                  </label>
                </div>
                <select
                  value={mcVersion}
                  onChange={(e) => setMcVersion(e.target.value)}
                  style={{
                    backgroundColor: '#0c0d10',
                    border: '1px solid var(--border)',
                    padding: '8px',
                    color: '#fff',
                    outline: 'none',
                  }}
                >
                  {mcVersions.length === 0 ? (
                    <option value="1.21.1">1.21.1</option>
                  ) : (
                    mcVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.loaderLabel}</label>
                <select
                  value={loader}
                  onChange={(e) => setLoader(e.target.value)}
                  style={{
                    backgroundColor: '#0c0d10',
                    border: '1px solid var(--border)',
                    padding: '8px',
                    color: '#fff',
                    outline: 'none',
                  }}
                >
                  <option value="vanilla">Vanilla</option>
                  <option value="fabric">Fabric</option>
                  <option value="neoforge">NeoForge</option>
                  <option value="forge">Forge</option>
                  <option value="quilt">Quilt</option>
                </select>
              </div>
            </div>

            {loader !== 'vanilla' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {t.loaderVersionLabel} ({loader})
                </label>
                <select
                  value={loaderVersion}
                  onChange={(e) => setLoaderVersion(e.target.value)}
                  style={{
                    backgroundColor: '#0c0d10',
                    border: '1px solid var(--border)',
                    padding: '8px',
                    color: '#fff',
                    outline: 'none',
                  }}
                >
                  <option value="">
                    {t.latestAuto} {loaderVersions[0] ? `(${loaderVersions[0]})` : ''}
                  </option>
                  {loaderVersions.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{t.ramLabel}</span>
                <span style={{ color: 'var(--accent-text)', fontFamily: 'var(--font-mono)' }}>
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

            <button
              disabled={creating}
              onClick={handleCreate}
              style={{
                padding: '10px',
                border: 'none',
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
                cursor: 'pointer',
              }}
            >
              {creating ? t.creatingBtn : t.createInstance}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
