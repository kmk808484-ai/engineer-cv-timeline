'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Lock,
  Printer,
  Settings,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { fetchCvBundle } from '@/lib/firestore-data';
import {
  compareQuartersDesc,
  dateToQuarter,
  formatPubVenue,
  generateReviewMarkdown,
  getAllQuarters,
  getPubCategory,
  getPubCategoryLabel,
  isQuarterInRange,
} from '@/lib/cv-utils';
import { PUB_STATUS_LABELS, type CvBundle } from '@/types/cv';

export default function ExportReviewPage() {
  const { isOwner, authReady } = useAuth();
  const [bundle, setBundle] = useState<CvBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromQuarter, setFromQuarter] = useState('2026-Q1');
  const [toQuarter, setToQuarter] = useState('2026-Q4');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!isOwner) {
      setLoading(false);
      return;
    }
    fetchCvBundle(true)
      .then((data) => {
        setBundle(data);
        const quarters = getAllQuarters(data);
        if (quarters.length > 0) {
          setToQuarter(quarters[0]);
          setFromQuarter(quarters[quarters.length - 1]);
        }
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : '고과 데이터를 불러오지 못했습니다.')
      )
      .finally(() => setLoading(false));
  }, [authReady, isOwner]);

  const allQuarters = useMemo(() => {
    if (!bundle) return ['2026-Q4', '2026-Q3', '2026-Q2', '2026-Q1'];
    const set = new Set<string>(getAllQuarters(bundle));
    ['2025-Q1', '2025-Q2', '2025-Q3', '2025-Q4', '2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4', '2027-Q1', '2027-Q2'].forEach(
      (q) => set.add(q)
    );
    return Array.from(set).sort(compareQuartersDesc);
  }, [bundle]);

  const markdown = useMemo(() => {
    if (!bundle) return '';
    return generateReviewMarkdown(bundle, fromQuarter, toQuarter);
  }, [bundle, fromQuarter, toQuarter]);

  const matchedProjects = useMemo(() => {
    if (!bundle) return [];
    return bundle.projects.filter((p) => isQuarterInRange(p.quarter, fromQuarter, toQuarter));
  }, [bundle, fromQuarter, toQuarter]);

  const matchedPubs = useMemo(() => {
    if (!bundle) return [];
    return bundle.publications_patents.filter((p) =>
      isQuarterInRange(dateToQuarter(p.published_at), fromQuarter, toQuarter)
    );
  }, [bundle, fromQuarter, toQuarter]);

  const matchedCreds = useMemo(() => {
    if (!bundle) return [];
    return bundle.credentials.filter((c) =>
      isQuarterInRange(dateToQuarter(c.acquired_at), fromQuarter, toQuarter)
    );
  }, [bundle, fromQuarter, toQuarter]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = markdown;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadMd = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `performance-review-${fromQuarter}-to-${toQuarter}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authReady && !isOwner) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#0F172A] p-7 text-center">
          <Lock className="w-6 h-6 text-[#0D9488] mx-auto mb-3" />
          <h1 className="text-lg font-bold text-[#0F172A]">소유자 전용 고과 집계 뷰</h1>
          <p className="mt-2 text-sm text-[#475569]">
            고과 기간별 리포트는 단일 관리자 계정으로 로그인한 상태에서만 조회 및 복사할 수 있습니다.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-xs font-bold bg-[#0F172A] text-white"
            >
              관리자 로그인
            </Link>
            <Link
              href="/"
              className="px-4 py-2 text-xs font-medium border border-[#CBD5E1] text-[#334155]"
            >
              공개 CV로 이동
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 px-4 sm:px-8 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Navigation & Period Controls */}
        <header className="no-print bg-white border border-[#CBD5E1] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0D9488]" />
                <h1 className="text-xl font-bold text-[#0F172A]">
                  고과 제출용 기간별 성과 집계
                </h1>
              </div>
              <p className="mt-1 text-xs text-[#475569]">
                선택한 기간의 프로젝트 KPI, 기여도, 달성 목표, 논문·특허(비공개 포함), 취득 자격을 표와 마크다운으로 자동 조합합니다.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F172A]"
              >
                <Settings className="w-3.5 h-3.5" />
                관리자
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F172A]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                메인 CV
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-[#CBD5E1] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="font-mono font-bold text-[#0F172A]">기간 선택:</label>
              <select
                value={fromQuarter}
                onChange={(e) => setFromQuarter(e.target.value)}
                className="border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
              >
                {[...allQuarters].reverse().map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
              <span className="font-mono text-[#475569]">~</span>
              <select
                value={toQuarter}
                onChange={(e) => setToQuarter(e.target.value)}
                className="border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
              >
                {allQuarters.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#0D9488] text-white hover:bg-[#0F6B63] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '마크다운 복사 완료!' : '원클릭 마크다운 복사'}
              </button>
              <button
                type="button"
                onClick={handleDownloadMd}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-white border border-[#0F172A] text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                .md 저장
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#0F172A] text-white hover:bg-[#1E293B] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                인쇄
              </button>
            </div>
          </div>
        </header>

        {loading && (
          <div className="py-12 text-center text-sm font-mono text-[#475569]">
            집계 데이터를 불러오는 중...
          </div>
        )}

        {error && (
          <div role="alert" className="p-4 bg-red-50 border border-red-300 text-xs text-red-900">
            {error}
          </div>
        )}

        {!loading && bundle && (
          <>
            {/* Structured Table View */}
            <section className="bg-white border border-[#CBD5E1] p-6 space-y-6">
              <div className="flex items-baseline justify-between border-b-2 border-[#0F172A] pb-3">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  고과 요약 테이블 ({fromQuarter} ~ {toQuarter})
                </h2>
                <span className="font-mono text-xs text-[#0F6B63] tabular-nums">
                  프로젝트 {matchedProjects.length} · 특허{' '}
                  {matchedPubs.filter((p) => getPubCategory(p) === 'patent').length} · 자격증{' '}
                  {matchedCreds.filter((c) => c.type === 'cert').length} · 논문{' '}
                  {matchedPubs.filter((p) => getPubCategory(p) === 'paper').length} · 학술대회{' '}
                  {matchedPubs.filter((p) => getPubCategory(p) === 'conference').length} · 어학{' '}
                  {matchedCreds.filter((c) => c.type === 'english').length}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b-2 border-[#0F172A] bg-[#F8FAFC]">
                      <th className="py-2.5 px-3 font-mono">분기</th>
                      <th className="py-2.5 px-3 font-mono">프로젝트</th>
                      <th className="py-2.5 px-3 font-mono">기여도</th>
                      <th className="py-2.5 px-3 font-mono">KPI 목표</th>
                      <th className="py-2.5 px-3 font-mono">KPI 실적</th>
                      <th className="py-2.5 px-3 font-mono">장애대응 / 메모</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matchedProjects.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-[#475569]">
                          선택한 기간에 해당하는 프로젝트가 없습니다.
                        </td>
                      </tr>
                    ) : (
                      matchedProjects.map((p) => {
                        const r = bundle.reviews[p.id];
                        return (
                          <tr key={p.id} className="border-b border-[#CBD5E1] align-top">
                            <td className="py-3 px-3 font-mono font-bold text-[#3730A3] whitespace-nowrap">
                              {p.quarter}
                            </td>
                            <td className="py-3 px-3">
                              <p className="font-bold text-[#0F172A]">{p.title}</p>
                              <p className="text-[#475569] mt-0.5">{p.role}</p>
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-[#0F6B63] whitespace-nowrap tabular-nums">
                              {r ? `${r.contribution_pct}%` : '-'}
                            </td>
                            <td className="py-3 px-3 text-[#334155]">
                              {r?.kpi_target || '-'}
                            </td>
                            <td className="py-3 px-3 font-medium text-[#0F172A]">
                              {r?.kpi_actual || '-'}
                            </td>
                            <td className="py-3 px-3 text-[#334155] space-y-1">
                              {r?.troubleshooting && <p>• {r.troubleshooting}</p>}
                              {r?.manager_note && (
                                <p className="text-[#0F6B63]">※ {r.manager_note}</p>
                              )}
                              {!r?.troubleshooting && !r?.manager_note && '-'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {matchedPubs.filter((p) => getPubCategory(p) === 'patent').length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] mb-2">
                    기간 내 특허 (사내 비공개 포함)
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {matchedPubs
                      .filter((p) => getPubCategory(p) === 'patent')
                      .map((pub) => (
                        <li key={pub.id} className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#0F6B63]">
                            [{getPubCategoryLabel(getPubCategory(pub))}]
                          </span>
                          <span className="font-medium text-[#0F172A]">{pub.title}</span>
                          <span className="font-mono text-[#475569]">
                            ({formatPubVenue(pub.venue_or_number)} · {PUB_STATUS_LABELS[pub.status]} ·{' '}
                            {pub.published_at})
                          </span>
                          {!pub.is_public && (
                            <span className="px-1.5 py-0.5 text-[10px] font-mono bg-amber-100 text-amber-800">
                              비공개
                            </span>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {matchedCreds.filter((c) => c.type === 'cert').length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] mb-2">기간 내 자격증</h3>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {matchedCreds
                      .filter((c) => c.type === 'cert')
                      .map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#0F6B63]">[자격증]</span>
                          <span className="font-medium text-[#0F172A]">{c.name}</span>
                          <span className="font-mono text-[#475569]">
                            ({c.issuer} · {c.score_or_grade} · {c.acquired_at})
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {matchedPubs.filter((p) => getPubCategory(p) === 'paper').length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] mb-2">기간 내 논문</h3>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {matchedPubs
                      .filter((p) => getPubCategory(p) === 'paper')
                      .map((pub) => (
                        <li key={pub.id} className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#3730A3]">[논문]</span>
                          <span className="font-medium text-[#0F172A]">{pub.title}</span>
                          <span className="font-mono text-[#475569]">
                            ({formatPubVenue(pub.venue_or_number)} · {PUB_STATUS_LABELS[pub.status]} ·{' '}
                            {pub.published_at})
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {matchedPubs.filter((p) => getPubCategory(p) === 'conference').length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] mb-2">기간 내 학술대회</h3>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {matchedPubs
                      .filter((p) => getPubCategory(p) === 'conference')
                      .map((pub) => (
                        <li key={pub.id} className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-amber-800">[학술대회]</span>
                          <span className="font-medium text-[#0F172A]">{pub.title}</span>
                          <span className="font-mono text-[#475569]">
                            ({formatPubVenue(pub.venue_or_number)} · {PUB_STATUS_LABELS[pub.status]} ·{' '}
                            {pub.published_at})
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {matchedCreds.filter((c) => c.type === 'english').length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] mb-2">기간 내 어학 성적</h3>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {matchedCreds
                      .filter((c) => c.type === 'english')
                      .map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#3730A3]">[어학]</span>
                          <span className="font-medium text-[#0F172A]">{c.name}</span>
                          <span className="font-mono text-[#475569]">
                            ({c.issuer} · {c.score_or_grade} · {c.acquired_at})
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Raw Markdown Preview for Copy-Paste into HR / Notion / Confluence */}
            <section className="no-print bg-white border border-[#CBD5E1] p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-mono font-bold uppercase text-[#0F172A]">
                  Markdown 원문 (사내 고과 시스템 / Notion 붙여넣기용)
                </h2>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="text-xs font-bold text-[#0F6B63] hover:underline cursor-pointer"
                >
                  {copied ? '복사됨 ✓' : '전체 복사'}
                </button>
              </div>
              <pre className="p-4 bg-[#F8FAFC] border border-[#CBD5E1] font-mono text-xs text-[#0F172A] overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[480px] overflow-y-auto">
                {markdown}
              </pre>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
