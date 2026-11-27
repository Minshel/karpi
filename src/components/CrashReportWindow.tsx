import React, { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { AlertTriangle, Check, Copy, ExternalLink, X } from 'lucide-react';

interface CrashReportData {
  instance_name: string;
  mc_version: string;
  loader: string;
  loader_version: string;
  ram_gb: number;
  exit_code: number;
  summary: string;
  report_text: string;
}

const AI_PROVIDERS = [
  { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app', supportsQuery: false, color: '#38bdf8' },
  { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/', supportsQuery: true, color: '#10b981' },
  { id: 'claude', label: 'Claude', url: 'https://claude.ai/new', supportsQuery: true, color: '#f59e0b' },
  { id: 'grok', label: 'Grok', url: 'https://grok.com/', supportsQuery: true, color: '#e5e7eb' },
  { id: 'deepseek', label: 'DeepSeek', url: 'https://chat.deepseek.com/', supportsQuery: false, color: '#6366f1' },
];

export const CrashReportWindow: React.FC = () => {
  const [crash, setCrash] = useState<CrashReportData | null>(null);
  const [copied, setCopied] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    invoke<CrashReportData | null>('get_last_crash_report')
      .then((data) => {
        if (data) setCrash(data);
      })
      .catch(() => {});

    const unlisten = listen<CrashReportData>('minecraft-crashed', (ev) => {
      setCrash(ev.payload);
    });
    return () => {
      unlisten.then((u) => u());
    };
  }, []);

  const aiPromptText = useMemo(() => {
    if (!crash) return '';
    return [
      'You are a senior Minecraft Java Edition and Forge/NeoForge/Fabric modding developer.',
      'Please help me analyze this Minecraft crash report, identify the exact root cause (conflicting mod, missing dependency, wrong Java version, or loader issue), and tell me step-by-step how to fix it.',
      '',
      'Environment:',
      '- Launcher: Karpi',
      `- Instance: ${crash.instance_name}`,
      `- Minecraft Version: ${crash.mc_version}`,
      `- Mod Loader: ${crash.loader} ${crash.loader_version}`.trim(),
      `- Allocated RAM: ${crash.ram_gb} GB`,
      `- Exit Code: ${crash.exit_code}`,
      `- Detected Summary: ${crash.summary}`,
      '',
      'Crash Report / Logs:',
      '```',
      crash.report_text || 'No crash output captured.',
      '```',
    ].join('\n');
  }, [crash]);

  const copyPrompt = async () => {
    if (!aiPromptText) return;
    await navigator.clipboard.writeText(aiPromptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const openAiSite = async (provider: (typeof AI_PROVIDERS)[number]) => {
    setHint(`Opened ${provider.label}.`);
    await invoke('open_external_url', { url: provider.url });
  };

  const handleClose = async () => {
    try {
      await getCurrentWindow().close();
    } catch {}
  };

  return (
    <div
      style={{
        height: '100vh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#0c0d10',
        border: '1px solid #ef4444',
        overflow: 'hidden',
      }}
    >
      {/* Top Bar */}
      <header
        data-tauri-drag-region
        style={{
          height: '40px',
          backgroundColor: '#160d10',
          borderBottom: '1px solid #ef4444',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 8px 0 14px',
          flexShrink: 0,
        }}
      >
        <div data-tauri-drag-region style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertTriangle size={16} color="#ef4444" />
          <span style={{ color: '#fff', fontSize: '14px' }}>KARPI — CRASH REPORT</span>
          {crash && (
            <span
              style={{
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                backgroundColor: 'rgba(239,68,68,0.2)',
                border: '1px solid #ef4444',
                color: '#fca5a5',
                padding: '1px 6px',
              }}
            >
              Exit {crash.exit_code}
            </span>
          )}
        </div>

        <button
          onClick={handleClose}
          style={{
            width: '30px',
            height: '28px',
            border: 'none',
            background: 'transparent',
            color: '#fca5a5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={15} />
        </button>
      </header>

      {/* Body */}
      <div
        style={{
          flex: 1,
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          overflow: 'hidden',
        }}
      >
        {!crash ? (
          <div style={{ color: 'var(--text-secondary)' }}>Loading crash report...</div>
        ) : (
          <>
            {/* Cause Summary */}
            <div
              style={{
                backgroundColor: '#181115',
                border: '1px solid rgba(239,68,68,0.5)',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div style={{ fontSize: '15px', color: '#fca5a5' }}>{crash.summary}</div>
              <div style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                {crash.instance_name} • MC {crash.mc_version} • {crash.loader} {crash.loader_version} • {crash.ram_gb} GB RAM
              </div>
            </div>

            {/* AI Prompt Copy + Quick Open Buttons */}
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '13px', color: '#fff' }}>
                  AI Debug Prompt (English + Full Crash Report)
                </span>
                <button
                  onClick={copyPrompt}
                  style={{
                    padding: '7px 14px',
                    border: 'none',
                    backgroundColor: copied ? '#16a34a' : 'var(--accent)',
                    color: copied ? '#fff' : 'var(--on-accent)',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied!' : 'Copy text for AI'}
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {AI_PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => openAiSite(p)}
                    style={{
                      padding: '7px 12px',
                      border: `1px solid ${p.color}`,
                      backgroundColor: 'var(--bg-hover)',
                      color: '#fff',
                      fontSize: '12.5px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      cursor: 'pointer',
                    }}
                  >
                    <ExternalLink size={12} color={p.color} />
                    {p.label}
                  </button>
                ))}
              </div>

              {hint && (
                <div style={{ fontSize: '12px', color: '#4ade80' }}>{hint}</div>
              )}
            </div>

            {/* Raw Crash Report */}
            <textarea
              readOnly
              value={aiPromptText}
              style={{
                flex: 1,
                width: '100%',
                backgroundColor: '#08090c',
                border: '1px solid var(--border)',
                padding: '12px',
                color: '#d1d5db',
                fontFamily: 'var(--font-mono)',
                fontSize: '11.5px',
                lineHeight: 1.5,
                resize: 'none',
                outline: 'none',
                userSelect: 'text',
              }}
            />
          </>
        )}
      </div>
    </div>
  );
};
