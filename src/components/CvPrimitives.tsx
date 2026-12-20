import React from 'react';
import type { Credential } from '@/types/cv';

/**
 * Bottom curved navy wave footer fixed to the bottom of the CV sheet.
 * Higher on the left 32% sidebar column, smoothly curving down to the right main column.
 */
export function CvWaveFooter() {
  return (
    <svg
      className="cv-wave-footer"
      viewBox="0 0 860 46"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0,12 C140,12 220,30 330,34 C470,40 640,26 860,30 L860,46 L0,46 Z"
        fill="#1B3459"
      />
    </svg>
  );
}

/**
 * Horizontal gold accent bar (96px x 2.5px) joined with a 6x6px circular dot.
 */
export function CvNameAccentBar() {
  return (
    <div className="cv-name-accent" aria-hidden="true">
      <span className="cv-name-bar" />
      <span className="cv-name-dot" />
    </div>
  );
}

/**
 * Horizontal gold divider with a centered 9x9px 45deg rotated diamond ornament.
 */
export function CvDiamondDivider() {
  return (
    <div className="cv-diamond-divider" aria-hidden="true">
      <span className="cv-diamond-line" />
      <span className="cv-diamond-mark" />
      <span className="cv-diamond-line" />
    </div>
  );
}

/**
 * 2-column A4 CV sheet skeleton rendered immediately during Suspense/data fetch to prevent CLS.
 */
export function CvSheetSkeleton() {
  return (
    <div className="cv-page-shell" aria-busy="true" aria-label="CV 화면 로딩 중">
      <div className="cv-sheet">
        <aside className="cv-sidebar">
          <div className="cv-arch-wrap">
            <div className="cv-arch">
              <div className="cv-avatar-ring animate-pulse" />
            </div>
          </div>

          <div className="cv-side-section">
            <div className="h-4 w-24 rounded bg-[#E0DCD2] animate-pulse" />
            <div className="space-y-3 mt-1">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="flex items-center gap-2.5">
                  <div className="w-[26px] h-[26px] rounded-full bg-[#1B3459]/20 shrink-0 animate-pulse" />
                  <div className="h-3 flex-1 rounded bg-[#E0DCD2] animate-pulse" />
                </div>
              ))}
            </div>
          </div>

          <div className="cv-side-section">
            <div className="h-4 w-20 rounded bg-[#E0DCD2] animate-pulse" />
            <div className="space-y-2.5 mt-1">
              {[75, 85, 65, 90, 70].map((w, idx) => (
                <div
                  key={idx}
                  className="h-3 rounded bg-[#E0DCD2] animate-pulse"
                  style={{ width: `${w}%` }}
                />
              ))}
            </div>
          </div>

          <div className="cv-side-section">
            <div className="h-4 w-24 rounded bg-[#E0DCD2] animate-pulse" />
            <div className="space-y-3 mt-1">
              {[1, 2].map((n) => (
                <div key={n} className="cv-lang-row">
                  <div className="h-3 rounded bg-[#E0DCD2] animate-pulse" />
                  <div className="h-1.5 rounded-full bg-[#E2E5EA] animate-pulse" />
                  <div className="h-3 rounded bg-[#E0DCD2] animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </aside>

        <div className="cv-main">
          <div className="cv-header">
            <div className="h-9 w-56 rounded bg-[#E8ECF1] animate-pulse" />
            <CvNameAccentBar />
            <div className="h-4 w-48 rounded bg-[#E8ECF1] animate-pulse" />
            <div className="mt-4 space-y-2">
              <div className="h-3.5 w-full rounded bg-[#EEF1F5] animate-pulse" />
              <div className="h-3.5 w-4/5 rounded bg-[#EEF1F5] animate-pulse" />
            </div>
            <CvDiamondDivider />
          </div>

          {[1, 2, 3].map((sec) => (
            <div key={sec} className="cv-main-section">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#1B3459]/20 animate-pulse" />
                <div className="h-4 w-40 rounded bg-[#E8ECF1] animate-pulse" />
              </div>
              <div className="cv-section-body space-y-2.5">
                <div className="h-3.5 w-3/4 rounded bg-[#EEF1F5] animate-pulse" />
                <div className="h-3 w-full rounded bg-[#EEF1F5] animate-pulse" />
                <div className="h-3 w-5/6 rounded bg-[#EEF1F5] animate-pulse" />
              </div>
            </div>
          ))}
        </div>

        <CvWaveFooter />
      </div>
    </div>
  );
}

/**
 * Compute a 0..100% progress bar value from an official language credential.
 */
export function computeLanguageProficiency(cred: Credential): number {
  const nameUpper = (cred.name || '').toUpperCase();
  const score = (cred.score_or_grade || '').trim().toUpperCase();

  if (score.includes('NATIVE') || score.includes('모국어') || score.includes('원어민')) {
    return 100;
  }

  // Percent format (e.g. "85%")
  const pctMatch = /^(\d{1,3})\s*%$/.exec(score);
  if (pctMatch) {
    return Math.max(0, Math.min(100, Number(pctMatch[1])));
  }

  // OPIc / TOEIC Speaking levels
  if (nameUpper.includes('OPIC') || nameUpper.includes('SPEAKING') || nameUpper.includes('토스')) {
    if (score.includes('AL') || score.includes('LV.8') || score === '8') return 95;
    if (score.includes('IH') || score.includes('LV.7') || score === '7') return 85;
    if (score.includes('IM3') || score.includes('LV.6') || score === '6') return 76;
    if (score.includes('IM2') || score.includes('LV.5') || score === '5') return 68;
    if (score.includes('IM1') || score.includes('LV.4') || score === '4') return 60;
    if (score.includes('IL') || score.includes('LV.3') || score === '3') return 50;
    if (score.includes('NH') || score.includes('NM')) return 38;
  }

  const numeric = parseFloat(score.replace(/[^\d.]/g, ''));
  if (!Number.isNaN(numeric) && numeric > 0) {
    if (nameUpper.includes('TOEIC') && numeric <= 990 && numeric > 200) {
      return Math.max(20, Math.min(100, Math.round((numeric / 990) * 100)));
    }
    if (nameUpper.includes('TOEFL') && numeric <= 120) {
      return Math.max(20, Math.min(100, Math.round((numeric / 120) * 100)));
    }
    if (nameUpper.includes('IELTS') && numeric <= 9) {
      return Math.max(20, Math.min(100, Math.round((numeric / 9) * 100)));
    }
    if (nameUpper.includes('TEPS') && numeric <= 600) {
      return Math.max(20, Math.min(100, Math.round((numeric / 600) * 100)));
    }
  }

  return 75;
}

/**
 * Format language display label cleanly for the 74px grid column.
 */
export function formatLanguageShortLabel(cred: Credential): string {
  const n = (cred.name || '').trim();
  const upper = n.toUpperCase();
  if (
    upper.includes('OPIC') ||
    upper.includes('TOEIC') ||
    upper.includes('TOEFL') ||
    upper.includes('IELTS') ||
    upper.includes('TEPS') ||
    upper.includes('ENGLISH') ||
    n.includes('영어')
  ) {
    return '영어';
  }
  if (upper.includes('JLPT') || n.includes('일본어') || upper.includes('JAPANESE')) {
    return '일본어';
  }
  if (upper.includes('HSK') || n.includes('중국어') || upper.includes('CHINESE')) {
    return '중국어';
  }
  return n.split(' ')[0] || '어학';
}

/**
 * Format quarter string for timeline right-aligned period column.
 * Keeps `YYYY Q#` format and appends `– 현재` for active projects.
 */
export function formatCvPeriod(quarter: string, status?: 'active' | 'done'): string {
  const clean = (quarter || '').trim().replace('-', ' ');
  if (!clean) return '';
  return status === 'active' ? `${clean} – 현재` : clean;
}

/**
 * Format an ISO timestamp or YYYY-MM-DD date string to `YYYY년 M월`.
 */
export function formatYearMonthKo(isoStr?: string | null): string {
  if (!isoStr) return '';
  const m = /^(\d{4})-(\d{2})/.exec(isoStr.trim());
  if (!m) return '';
  return `${m[1]}년 ${Number(m[2])}월`;
}

/**
 * Split multi-line summary/impact text into clean bullet strings.
 */
export function splitBulletLines(text?: string | null): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-▸·*]\s*/, '').trim())
    .filter(Boolean);
}

/**
 * Derive compact URL display text without protocol prefix or trailing slash.
 */
export function formatDisplayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

/**
 * Convert raw JSON Firestore error payloads into clean user-facing Korean messages.
 */
export function formatLoadErrorMessage(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('offline') || lower.includes('network') || lower.includes('failed to get')) {
    return '데이터베이스에 연결할 수 없습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return '문서 접근 권한을 확인하지 못했습니다.';
  }
  return raw;
}
