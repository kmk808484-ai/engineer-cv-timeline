'use client';

import React, { useEffect, useState } from 'react';
import { Check, Palette, RotateCcw, X } from 'lucide-react';
import {
  applyThemeToDocument,
  BODY_FONT_OPTIONS,
  computeRelativeLuminance,
  HEADING_FONT_OPTIONS,
  hexToRgb,
  isLightSidebar,
  MONO_FONT_OPTIONS,
  normalizeThemeConfig,
  rgbToHex,
  SIDEBAR_COLOR_PRESETS,
} from '@/lib/theme';
import {
  DEFAULT_THEME_CONFIG,
  type BodyFontKey,
  type HeadingFontKey,
  type MonoFontKey,
  type ThemeConfig,
} from '@/types/cv';

interface SettingsDrawerProps {
  open: boolean;
  savedTheme: ThemeConfig;
  onClose: () => void;
  onSaveTheme: (theme: ThemeConfig) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function SettingsDrawer({
  open,
  savedTheme,
  onClose,
  onSaveTheme,
  onNotify,
}: SettingsDrawerProps) {
  const [draft, setDraft] = useState<ThemeConfig>(normalizeThemeConfig(savedTheme));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const normalized = normalizeThemeConfig(savedTheme);
      setDraft(normalized);
      applyThemeToDocument(normalized);
    }
  }, [open, savedTheme]);

  if (!open) return null;

  const updateDraft = (updater: (prev: ThemeConfig) => ThemeConfig) => {
    setDraft((prev) => {
      const next = normalizeThemeConfig(updater(prev));
      applyThemeToDocument(next);
      return next;
    });
  };

  const handleCancel = () => {
    applyThemeToDocument(savedTheme);
    onClose();
  };

  const handleReset = () => {
    setDraft(DEFAULT_THEME_CONFIG);
    applyThemeToDocument(DEFAULT_THEME_CONFIG);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveTheme(draft);
      onNotify('디자인 설정(폰트 · 사이드바 RGB)을 영구 저장했습니다.');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '디자인 설정 저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const luminance = computeRelativeLuminance(draft.rgb);
  const light = isLightSidebar(draft.rgb);
  const hexValue = rgbToHex(draft.rgb);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35">
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={handleCancel}
      />

      <aside className="relative z-10 w-full max-w-md h-full bg-white border-l border-[var(--border-color)] shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              디자인 · 타이포그래피 설정
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 text-xs">
          {/* 1. Sidebar RGB & Auto Luminance */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                1. 사이드바 RGB 색상 및 자동 대비
              </h3>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {hexValue}
              </span>
            </div>

            {/* Live Contrast Preview Strip */}
            <div
              className="rounded-lg p-3.5 flex items-center justify-between border"
              style={{
                backgroundColor: `rgb(${draft.rgb.r}, ${draft.rgb.g}, ${draft.rgb.b})`,
                color: light ? '#13294B' : '#F8FAFC',
                borderColor: light ? 'rgba(19,41,75,0.2)' : 'rgba(255,255,255,0.2)',
              }}
            >
              <div>
                <p className="font-bold text-sm">사이드바 미리보기</p>
                <p className="text-[11px] opacity-80 font-mono">
                  휘도 {luminance.toFixed(2)} →{' '}
                  {light ? '다크 네이비 텍스트 (#13294B)' : '화이트 텍스트 (#F8FAFC)'}
                </p>
              </div>
              <input
                type="color"
                aria-label="사이드바 컬러 피커"
                value={hexValue}
                onChange={(e) => {
                  const rgb = hexToRgb(e.target.value);
                  updateDraft((prev) => ({ ...prev, rgb }));
                }}
                className="w-9 h-9 rounded cursor-pointer border-0 bg-transparent"
              />
            </div>

            {/* RGB Sliders + Number Inputs */}
            <div className="space-y-2.5 bg-[var(--bg-page)] rounded-lg p-3 border border-[var(--border-color)]">
              {(['r', 'g', 'b'] as const).map((channel) => {
                const label = channel.toUpperCase();
                const accentClass =
                  channel === 'r'
                    ? 'accent-red-500'
                    : channel === 'g'
                      ? 'accent-emerald-600'
                      : 'accent-blue-600';
                return (
                  <div key={channel} className="flex items-center gap-3">
                    <span className="w-4 font-mono font-bold text-[var(--text-secondary)]">
                      {label}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={draft.rgb[channel]}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateDraft((prev) => ({
                          ...prev,
                          rgb: { ...prev.rgb, [channel]: val },
                        }));
                      }}
                      className={`flex-1 ${accentClass}`}
                    />
                    <input
                      type="number"
                      min={0}
                      max={255}
                      value={draft.rgb[channel]}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                        updateDraft((prev) => ({
                          ...prev,
                          rgb: { ...prev.rgb, [channel]: val },
                        }));
                      }}
                      className="w-14 border border-[var(--border-color)] rounded bg-white px-2 py-1 font-mono text-right"
                    />
                  </div>
                );
              })}
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1.5">
              {SIDEBAR_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => updateDraft((prev) => ({ ...prev, rgb: preset.rgb }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--border-color)] bg-white hover:border-[var(--accent)] text-[11px] font-medium text-[var(--text-secondary)] cursor-pointer"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{
                      backgroundColor: `rgb(${preset.rgb.r}, ${preset.rgb.g}, ${preset.rgb.b})`,
                    }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Heading Typography */}
          <div className="pt-4 border-t border-[var(--border-color)] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              2. 제목 폰트 및 배율 (--font-heading)
            </h3>
            <select
              value={draft.headingFont}
              onChange={(e) =>
                updateDraft((prev) => ({
                  ...prev,
                  headingFont: e.target.value as HeadingFontKey,
                }))
              }
              className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 bg-white text-sm"
            >
              {HEADING_FONT_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div>
              <div className="flex justify-between mb-1 text-[var(--text-secondary)]">
                <span>제목 크기 배율</span>
                <span className="font-mono font-bold">
                  {draft.headingScale.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.2}
                step={0.05}
                value={draft.headingScale}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    headingScale: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#2563EB]"
              />
            </div>
          </div>

          {/* 3. Body Typography */}
          <div className="pt-4 border-t border-[var(--border-color)] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              3. 본문 폰트 및 크기 (--font-body)
            </h3>
            <select
              value={draft.bodyFont}
              onChange={(e) =>
                updateDraft((prev) => ({
                  ...prev,
                  bodyFont: e.target.value as BodyFontKey,
                }))
              }
              className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 bg-white text-sm"
            >
              {BODY_FONT_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div>
              <div className="flex justify-between mb-1 text-[var(--text-secondary)]">
                <span>본문 글자 크기</span>
                <span className="font-mono font-bold">{draft.bodySize}px</span>
              </div>
              <input
                type="range"
                min={13}
                max={18}
                step={1}
                value={draft.bodySize}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    bodySize: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#2563EB]"
              />
            </div>
          </div>

          {/* 4. Mono / Numeric / Meta Typography */}
          <div className="pt-4 border-t border-[var(--border-color)] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              4. 숫자 · 분기 · 메타 폰트 (--font-mono)
            </h3>
            <select
              value={draft.monoFont}
              onChange={(e) =>
                updateDraft((prev) => ({
                  ...prev,
                  monoFont: e.target.value as MonoFontKey,
                }))
              }
              className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 bg-white text-sm"
            >
              {MONO_FONT_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div>
              <div className="flex justify-between mb-1 text-[var(--text-secondary)]">
                <span>메타 · 분기 글자 크기</span>
                <span className="font-mono font-bold">{draft.monoSize}px</span>
              </div>
              <input
                type="range"
                min={11}
                max={15}
                step={1}
                value={draft.monoSize}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    monoSize: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#2563EB]"
              />
            </div>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-5 py-4 border-t border-[var(--border-color)] bg-[var(--bg-page)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-[var(--border-color)] bg-white text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            기본값
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCancel}
              className="px-3.5 py-2 rounded-md border border-[var(--border-color)] bg-white text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              취소
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--accent)] text-white text-xs font-bold hover:bg-[var(--accent-text)] cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? '저장 중...' : '저장'}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
