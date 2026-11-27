import React from 'react';
import { FolderKanban, Home, Image, Menu, Package, Settings, Sparkles, User } from 'lucide-react';
import type { NavTab } from '../types';
import type { Translations } from '../i18n';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  instancesCount: number;
  t: Translations;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  instancesCount,
  t,
}) => {
  const topItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: t.navHome, icon: <Home size={16} /> },
    { id: 'instances', label: t.navInstances, icon: <FolderKanban size={16} />, badge: instancesCount },
    { id: 'mods', label: t.navMods, icon: <Package size={16} /> },
    { id: 'resourcepacks', label: t.resourcePacksTab, icon: <Image size={16} /> },
    { id: 'shaders', label: t.shadersTab, icon: <Sparkles size={16} /> },
    { id: 'profile', label: t.navProfile, icon: <User size={16} /> },
  ];

  return (
    <aside
      style={{
        width: collapsed ? '58px' : '236px',
        backgroundColor: '#0f1116',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '8px',
        flexShrink: 0,
        transition: 'width 0.16s ease',
      }}
    >
      <div>
        <button
          onClick={onToggleCollapse}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: '10px',
            padding: '8px 10px',
            marginBottom: '8px',
            background: 'transparent',
            border: '1px solid transparent',
            color: 'var(--text-secondary)',
            fontSize: '12px',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#fff')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
        >
          <Menu size={15} />
          {!collapsed && <span>{t.collapse}</span>}
        </button>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {topItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                title={collapsed ? item.label : undefined}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: collapsed ? 'center' : 'space-between',
                  padding: '9px 10px',
                  border: active ? '1px solid var(--accent)' : '1px solid transparent',
                  backgroundColor: active ? 'var(--accent-dim)' : 'transparent',
                  color: active ? '#fff' : 'var(--text-secondary)',
                  fontSize: '15px',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => {
                  if (!active) e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span style={{ display: 'flex', flexShrink: 0 }}>{item.icon}</span>
                  {!collapsed && (
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.label}
                    </span>
                  )}
                </div>
                {!collapsed && item.badge !== undefined && (
                  <span
                    style={{
                      fontSize: '11px',
                      fontFamily: 'var(--font-mono)',
                      padding: '0 5px',
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)', border: '1px solid var(--border)', color: active ? 'var(--on-accent)' : '#fff',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '8px' }}>
        <button
          onClick={() => onSelectTab('settings')}
          title={collapsed ? t.navSettings : undefined}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: '10px',
            padding: '9px 10px',
            border: activeTab === 'settings' ? '1px solid var(--accent)' : '1px solid transparent',
            backgroundColor: activeTab === 'settings' ? 'var(--accent-dim)' : 'transparent',
            color: activeTab === 'settings' ? '#fff' : 'var(--text-secondary)',
            fontSize: '15px',
            textAlign: 'left',
            cursor: 'pointer',
          }}
        >
          <Settings size={16} />
          {!collapsed && <span>{t.navSettings}</span>}
        </button>
      </div>
    </aside>
  );
};
