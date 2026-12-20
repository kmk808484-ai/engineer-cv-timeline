'use client';

import React, { useState } from 'react';
import {
  Check,
  ClipboardList,
  Database,
  Download,
  Edit3,
  Palette,
  X,
} from 'lucide-react';
import { formatDday, formatQuarterDisplay, getDaysUntilExpiry } from '@/lib/cv-utils';
import type { Credential, Profile } from '@/types/cv';

interface HeroSectionProps {
  profile: Profile;
  latestQuarter: string;
  projectCount: number;
  pubPatentCount: number;
  primaryEnglish: Credential | null;
  isOwner: boolean;
  editorMode: boolean;
  onSaveProfile: (next: Omit<Profile, 'updated_at'>) => Promise<void>;
  onOpenSettings: () => void;
  onOpenReviewExport: () => void;
  onSeedSample: () => Promise<void>;
  onExportJson: () => void;
  busy: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function HeroSection({
  profile,
  latestQuarter,
  projectCount,
  pubPatentCount,
  primaryEnglish,
  isOwner,
  editorMode,
  onSaveProfile,
  onOpenSettings,
  onOpenReviewExport,
  onSeedSample,
  onExportJson,
  busy,
  onNotify,
}: HeroSectionProps) {
  const [editing, setEditing] = useState(false);
  const [headline, setHeadline] = useState(profile.headline);
  const [bio, setBio] = useState(profile.bio);
  const [yearsExp, setYearsExp] = useState(profile.years_exp);
  const [saving, setSaving] = useState(false);

  const startEdit = () => {
    setHeadline(profile.headline);
    setBio(profile.bio);
    setYearsExp(profile.years_exp);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!headline.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        ...profile,
        headline: headline.trim(),
        bio: bio.trim(),
        years_exp: yearsExp.trim() || '7년+',
      });
      setEditing(false);
      onNotify('히어로 헤드라인과 요약을 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="hero-blueprint border-b border-[var(--border-color)] px-5 sm:px-9 lg:px-12 pt-8 pb-9">
      <div className="max-w-4xl">
        {/* Top Row: Live Archive Pill + Editor Mode Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full mono-scaled font-semibold bg-white border border-[var(--border-color)] text-[var(--accent-text)] shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            {formatQuarterDisplay(latestQuarter || '2026-Q4')} · LIVE ARCHIVE
          </span>

          {isOwner && editorMode && (
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#13294B] text-white hover:opacity-90 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                디자인 설정
              </button>
              <button
                type="button"
                onClick={onOpenReviewExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0D9488] text-white hover:bg-[#0F766E] cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                고과 마크다운
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onSeedSample}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-[var(--border-color)] text-[var(--accent-text)] hover:border-[var(--accent)] cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                HVAC 샘플 채우기
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--text-primary)] cursor-pointer"
                title="전체 JSON 백업 다운로드"
              >
                <Download className="w-3.5 h-3.5" />
                백업
              </button>
            </div>
          )}
        </div>

        {/* Positioning H1 Headline + 2-line Summary (Inline Editable in Editor Mode) */}
        {editing && isOwner && editorMode ? (
          <form
            onSubmit={handleSave}
            className="bg-white border border-[var(--accent)] rounded-[10px] p-4 space-y-3 shadow-xs"
          >
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                포지셔닝 헤드라인 (H1)
              </label>
              <input
                required
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-base font-bold text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                핵심 소개 요약 (2줄)
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm text-[var(--text-secondary)]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[var(--text-secondary)]">
                  경력 연차:
                </label>
                <input
                  value={yearsExp}
                  onChange={(e) => setYearsExp(e.target.value)}
                  placeholder="7년+"
                  className="w-28 border border-[var(--border-color)] rounded-md px-2.5 py-1 font-mono text-xs text-[var(--text-primary)]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium border border-[var(--border-color)] text-[var(--text-secondary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  취소
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-md text-xs font-bold bg-[var(--accent)] text-white cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  저장
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div
            onClick={isOwner && editorMode ? startEdit : undefined}
            className={
              isOwner && editorMode
                ? 'group relative rounded-[10px] -mx-3 px-3 py-2 hover:bg-white/70 border border-transparent hover:border-[var(--accent)]/40 transition-colors cursor-pointer'
                : ''
            }
          >
            <div className="flex items-start justify-between gap-3">
              <h1 className="heading-scaled-xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.28]">
                {profile.headline}
              </h1>
              {isOwner && editorMode && (
                <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-white border border-[var(--border-color)] text-[var(--accent-text)] opacity-80 group-hover:opacity-100">
                  <Edit3 className="w-3 h-3" />
                  수정
                </span>
              )}
            </div>
            <p className="mt-3 text-[var(--text-secondary)] leading-relaxed max-w-[66ch]">
              {profile.bio}
            </p>
          </div>
        )}

        {/* 4-Column Key Metrics */}
        <div className="mt-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white/95 border border-[var(--border-color)] rounded-[10px] px-4 py-3.5">
            <p className="mono-scaled text-[var(--text-muted)]">경력 연차</p>
            <p className="mt-1 text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {profile.years_exp || '7년+'}
            </p>
          </div>

          <div className="bg-white/95 border border-[var(--border-color)] rounded-[10px] px-4 py-3.5">
            <p className="mono-scaled text-[var(--text-muted)]">분기 프로젝트</p>
            <p className="mt-1 text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {projectCount}건
            </p>
          </div>

          <div className="bg-white/95 border border-[var(--border-color)] rounded-[10px] px-4 py-3.5">
            <p className="mono-scaled text-[var(--text-muted)]">특허 · 논문 · 학술</p>
            <p className="mt-1 text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {pubPatentCount}건
            </p>
          </div>

          <div className="bg-white/95 border border-[var(--border-color)] rounded-[10px] px-4 py-3.5">
            <p className="mono-scaled text-[var(--text-muted)]">영어 성적</p>
            <p className="mt-1 text-lg font-bold text-[var(--text-primary)] tabular-nums truncate">
              {primaryEnglish ? (
                <>
                  {primaryEnglish.score_or_grade}{' '}
                  <span className="mono-scaled font-medium text-[var(--accent-text)]">
                    {formatDday(getDaysUntilExpiry(primaryEnglish))}
                  </span>
                </>
              ) : (
                '-'
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
