import React, { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import * as skinview3d from 'skinview3d';

interface SkinViewer3DProps {
  skinUrl?: string | null;
  fallbackSkinUrl?: string | null;
  capeUrl?: string | null;
  variant: 'classic' | 'slim';
  width?: number;
  height?: number;
}

export const SkinViewer3D: React.FC<SkinViewer3DProps> = ({
  skinUrl,
  fallbackSkinUrl,
  capeUrl,
  variant,
  width = 210,
  height = 290,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<skinview3d.SkinViewer | null>(null);
  const loadedSkinDataRef = useRef<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const viewer = new skinview3d.SkinViewer({
      canvas,
      width,
      height,
    });
    viewer.fov = 40;
    viewer.zoom = 0.88;
    viewer.autoRotate = false;
    viewer.controls.enableZoom = false;
    viewer.controls.enablePan = false;
    viewer.animation = new skinview3d.IdleAnimation();
    viewer.playerObject.rotation.y = 0.35;

    viewerRef.current = viewer;

    return () => {
      viewer.dispose();
      viewerRef.current = null;
      loadedSkinDataRef.current = null;
    };
  }, [width, height]);

  // Load skin texture via Rust proxy (avoids CORS issues on Mojang / Ely.by)
  useEffect(() => {
    let cancelled = false;
    const viewer = viewerRef.current;
    if (!viewer) return;

    const model: 'default' | 'slim' = variant === 'slim' ? 'slim' : 'default';
    const primaryUrl = skinUrl?.trim() || '';
    const secondaryUrl = fallbackSkinUrl?.trim() || '';

    const load = async () => {
      const candidates = [primaryUrl, secondaryUrl].filter(Boolean);
      for (const url of candidates) {
        try {
          const dataUrl = await invoke<string>('fetch_texture_data_url', { url });
          if (cancelled || !viewerRef.current) return;
          loadedSkinDataRef.current = dataUrl;
          await viewerRef.current.loadSkin(dataUrl, { model });
          return;
        } catch {
          // try next candidate
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [skinUrl, fallbackSkinUrl]);

  // Immediately update 3D model when user toggles Classic / Slim
  useEffect(() => {
    const viewer = viewerRef.current;
    const skinData = loadedSkinDataRef.current;
    if (!viewer || !skinData) return;
    const model: 'default' | 'slim' = variant === 'slim' ? 'slim' : 'default';
    viewer.loadSkin(skinData, { model }).catch(() => {});
  }, [variant]);

  // Load or clear cape texture via Rust proxy
  useEffect(() => {
    let cancelled = false;
    const viewer = viewerRef.current;
    if (!viewer) return;

    const trimmed = capeUrl?.trim() || '';
    if (!trimmed) {
      viewer.resetCape();
      return;
    }

    invoke<string>('fetch_texture_data_url', { url: trimmed })
      .then((dataUrl) => {
        if (cancelled || !viewerRef.current) return;
        return viewerRef.current.loadCape(dataUrl);
      })
      .catch(() => {
        if (!cancelled && viewerRef.current) {
          viewerRef.current.resetCape();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [capeUrl]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        display: 'block',
        width: `${width}px`,
        height: `${height}px`,
        cursor: 'grab',
      }}
    />
  );
};

interface SkinHeadAvatarProps {
  skinUrl?: string | null;
  fallbackAvatarUrl: string;
  size?: number;
  borderColor?: string;
}

export const SkinHeadAvatar: React.FC<SkinHeadAvatarProps> = ({
  skinUrl,
  fallbackAvatarUrl,
  size = 64,
  borderColor = '#22c55e',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawFromSkin = async () => {
      if (skinUrl?.trim()) {
        try {
          const dataUrl = await invoke<string>('fetch_texture_data_url', { url: skinUrl.trim() });
          if (cancelled) return;
          const img = new Image();
          img.onload = () => {
            if (cancelled) return;
            ctx.clearRect(0, 0, size, size);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, 8, 8, 8, 8, 0, 0, size, size);
            ctx.drawImage(img, 40, 8, 8, 8, 0, 0, size, size);
          };
          img.src = dataUrl;
          return;
        } catch {
          // fall through to fallback avatar
        }
      }

      if (cancelled) return;
      const fallbackImg = new Image();
      fallbackImg.crossOrigin = 'anonymous';
      fallbackImg.onload = () => {
        if (cancelled) return;
        ctx.clearRect(0, 0, size, size);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fallbackImg, 0, 0, size, size);
      };
      fallbackImg.src = fallbackAvatarUrl;
    };

    drawFromSkin();

    return () => {
      cancelled = true;
    };
  }, [skinUrl, fallbackAvatarUrl, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        border: `2px solid ${borderColor}`,
        imageRendering: 'pixelated',
        display: 'block',
        backgroundColor: '#0c0d10',
      }}
    />
  );
};
