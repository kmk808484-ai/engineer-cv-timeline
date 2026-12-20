'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Lock, X } from 'lucide-react';
import {
  compareQuartersDesc,
  generateReviewMarkdown,
  getAllQuarters,
} from '@/lib/cv-utils';
import type { CvBundle } from '@/types/cv';

interface ReviewExportModalProps {
  open: boolean;
  bundle: CvBundle | null;
  onClose: () => void;
}

export function ReviewExportModal({ open, bundle, onClose }: ReviewExportModalProps) {
  const [fromQuarter, setFromQuarter] = useState('2026-Q1');
  const [toQuarter, setToQuarter] = useState('2026-Q4');
  const [copied, setCopied] = useState(false);

  const allQuarters = useMemo(() => {
    const set = new Set<string>([
      '2025-Q1',
      '2025-Q2',
      '2025-Q3',
      '2025-Q4',
      '2026-Q1',
      '2026-Q2',
      '2026-Q3',
      '2026-Q4',
      '2027-Q1',
      '2027-Q2',
    ]);
    if (bundle) {
      getAllQuarters(bundle).forEach((q) => set.add(q));
    }
    return Array.from(set).sort(compareQuartersDesc);
  }, [bundle]);

  useEffect(() => {
    if (open && bundle) {
      const qs = getAllQuarters(bundle);
      if (qs.length > 0) {
        setToQuarter(qs[0]);
        setFromQuarter(qs[qs.length - 1]);
      }
    }
  }, [open, bundle]);

  const markdown = useMemo(() => {
    if (!bundle) return '';
    return generateReviewMarkdown(bundle, fromQuarter, toQuarter);
  }, [bundle, fromQuarter, toQuarter]);

  if (!open || !bundle) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = markdown;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hvac-review-${fromQuarter}-to-${toQuarter}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[88vh] bg-white rounded-[12px] border border-[var(--border-color)] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#0D9488]" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              고과 제출용 기간별 마크다운 생성기
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 bg-[var(--bg-page)] border-b border-[var(--border-color)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-[var(--text-secondary)]">집계 기간:</span>
            <select
              value={fromQuarter}
              onChange={(e) => setFromQuarter(e.target.value)}
              className="border border-[var(--border-color)] rounded bg-white px-2.5 py-1.5 font-mono text-xs"
            >
              {[...allQuarters].reverse().map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
            <span className="font-mono text-[var(--text-muted)]">~</span>
            <select
              value={toQuarter}
              onChange={(e) => setToQuarter(e.target.value)}
              className="border border-[var(--border-color)] rounded bg-white px-2.5 py-1.5 font-mono text-xs"
            >
              {allQuarters.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#0D9488] text-white hover:bg-[#0F766E] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '복사 완료!' : '클립보드 복사'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              .md 저장
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <pre className="p-4 rounded-lg bg-[var(--bg-page)] border border-[var(--border-color)] font-mono text-xs text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
            {markdown}
          </pre>
        </div>
      </div>
    </div>
  );
}
