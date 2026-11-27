import React from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, Square, X } from 'lucide-react';
import type { Translations } from '../i18n';
import defaultLogo from '../assets/logo.png';

interface TitleBarProps {
  accountName?: string;
  logoUrl?: string;
  t: Translations;
}

export const TitleBar: React.FC<TitleBarProps> = ({ accountName, logoUrl, t }) => {
  const handleMinimize = async () => {
    try {
      await getCurrentWindow().minimize();
    } catch {}
  };

  const handleMaximize = async () => {
    try {
      await getCurrentWindow().toggleMaximize();
    } catch {}
  };

  const handleClose = async () => {
    try {
      await getCurrentWindow().close();
    } catch {}
  };

  return (
    <header
      data-tauri-drag-region
      style={{
        height: '40px',
        backgroundColor: '#0f1116',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 6px 0 12px',
        flexShrink: 0,
      }}
    >
      <div data-tauri-drag-region style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <img
          src={logoUrl || defaultLogo}
          alt="Karpi"
          style={{ width: '20px', height: '16px', objectFit: 'contain' }}
        />
        <span style={{ fontSize: '15px', letterSpacing: '0.08em', color: '#fff' }}>
          KARPI
        </span>
        <span
          style={{
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border)',
            padding: '0 5px',
          }}
        >
          1.0.0
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {accountName && (
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
            {t.playerLabel}: <strong style={{ color: '#22c55e' }}>{accountName}</strong>
          </span>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          <button
            onClick={handleMinimize}
            title={t.minimize}
            style={{
              width: '30px',
              height: '28px',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-hover)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            <Minus size={14} />
          </button>
          <button
            onClick={handleMaximize}
            title={t.maximize}
            style={{
              width: '30px',
              height: '28px',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-hover)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
          >
            <Square size={11} />
          </button>
          <button
            onClick={handleClose}
            title={t.close}
            style={{
              width: '30px',
              height: '28px',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#dc2626';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }}
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  );
};
