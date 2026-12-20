'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { fetchCvBundle } from '@/lib/firestore-data';
import {
  computeSkillUsageMap,
  formatDday,
  getDaysUntilExpiry,
  getEffectiveExpiresAt,
  isCredentialExpired,
} from '@/lib/cv-utils';
import {
  DEFAULT_PROFILE,
  PUB_STATUS_LABELS,
  SKILL_CATEGORIES,
  type CvBundle,
} from '@/types/cv';

export default function ExportCvPage() {
  const [bundle, setBundle] = useState<CvBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Public A4 CV export strictly fetches public records ONLY (never includes confidential project_reviews)
    fetchCvBundle(false)
      .then((data) => setBundle(data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'CV 데이터를 불러오지 못했습니다.')
      )
      .finally(() => setLoading(false));
  }, []);

  const profile = bundle?.profile || DEFAULT_PROFILE;

  const skillById = useMemo(() => {
    const map = new Map<string, CvBundle['skills'][number]>();
    for (const s of bundle?.skills || []) map.set(s.id, s);
    return map;
  }, [bundle]);

  const skillUsage = useMemo(
    () => computeSkillUsageMap(bundle?.projects || []),
    [bundle]
  );

  const activeCredentials = useMemo(() => {
    return (bundle?.credentials || []).filter(
      (c) => !(c.type === 'english' && isCredentialExpired(c))
    );
  }, [bundle]);

  return (
    <div className="min-h-screen bg-[#F1F5F9] py-8 px-4 print:bg-white print:p-0">
      {/* Print Action Bar (Hidden on print) */}
      <div className="no-print max-w-[210mm] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 bg-white border border-[#CBD5E1] px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#334155] hover:text-[#0F172A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            타임라인 CV로 돌아가기
          </Link>
          <span className="text-xs text-[#475569] hidden sm:inline">
            · A4 단면 인쇄 및 PDF 저장에 최적화된 대외 공개용 경력기술서입니다 (비공개 고과 데이터 미포함)
          </span>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-[#0F172A] text-white hover:bg-[#1E293B] cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          PDF로 저장 / 인쇄
        </button>
      </div>

      {/* A4 Sheet Container */}
      <div className="print-container max-w-[210mm] mx-auto bg-white border border-[#CBD5E1] px-8 py-10 sm:px-12 sm:py-12 shadow-xs">
        {loading && (
          <div className="py-16 text-center text-sm font-mono text-[#475569]">
            경력기술서를 구성하는 중...
          </div>
        )}

        {error && (
          <div role="alert" className="p-4 bg-red-50 border border-red-300 text-xs text-red-900">
            {error}
          </div>
        )}

        {!loading && bundle && (
          <div className="space-y-8">
            {/* Document Header */}
            <header className="pb-5 border-b-2 border-[#0F172A]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                  {profile.name}
                </h1>
                <span className="text-sm font-bold text-[#0F6B63]">{profile.role}</span>
              </div>
              {profile.bio && (
                <p className="mt-2.5 text-sm text-[#334155] leading-relaxed">
                  {profile.bio}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono text-[#475569]">
                {profile.email && <span>Email: {profile.email}</span>}
                {profile.github_url && <span>GitHub: {profile.github_url}</span>}
                {profile.blog_url && <span>Blog: {profile.blog_url}</span>}
                {profile.location && <span>Location: {profile.location}</span>}
              </div>
            </header>

            {/* Section 1: Core Experience / Quarterly Projects */}
            <section>
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#0F172A] pb-1.5 border-b border-[#0F172A] mb-4">
                1. 주요 프로젝트 경력 (Quarterly Timeline)
              </h2>
              {bundle.projects.length === 0 ? (
                <p className="text-xs text-[#475569]">등록된 공개 프로젝트가 없습니다.</p>
              ) : (
                <div className="space-y-5">
                  {bundle.projects.map((p) => {
                    const skills = (p.skill_ids || [])
                      .map((id) => skillById.get(id)?.name)
                      .filter(Boolean);
                    return (
                      <article
                        key={p.id}
                        className="print-avoid-break pb-4 border-b border-[#CBD5E1] last:border-b-0"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[15px] font-bold text-[#0F172A]">
                            {p.title}
                          </h3>
                          <span className="font-mono text-xs font-bold text-[#3730A3] shrink-0">
                            {p.quarter} ({p.status === 'active' ? '진행 중' : '완료'})
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#475569] mt-0.5">
                          역할: {p.role}
                          {skills.length > 0 ? ` · 기술: ${skills.join(', ')}` : ''}
                        </p>
                        <p className="mt-2 text-[13px] text-[#334155] leading-relaxed">
                          {p.summary_public}
                        </p>
                        <p className="mt-1.5 text-[13px] text-[#0F172A] font-medium leading-relaxed">
                          ▸ 성과: {p.impact_public}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 2: Technical Skills */}
            {bundle.skills.length > 0 && (
              <section className="print-avoid-break">
                <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#0F172A] pb-1.5 border-b border-[#0F172A] mb-3">
                  2. 보유 SW · 기술 스택
                </h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  {SKILL_CATEGORIES.map((cat) => {
                    const list = bundle.skills.filter((s) => s.category === cat);
                    if (list.length === 0) return null;
                    return (
                      <div key={cat} className="border border-[#CBD5E1] p-2.5">
                        <p className="font-mono font-bold text-[#0F6B63] mb-1">{cat}</p>
                        <p className="text-[#334155] leading-relaxed">
                          {list
                            .map(
                              (s) =>
                                `${s.name}(Lv.${s.level}${skillUsage[s.id] ? `, ${skillUsage[s.id]}건` : ''})`
                            )
                            .join(' · ')}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section 3: Publications & Patents */}
            {bundle.publications_patents.length > 0 && (
              <section className="print-avoid-break">
                <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#0F172A] pb-1.5 border-b border-[#0F172A] mb-3">
                  3. 논문 · 특허
                </h2>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#0F172A]">
                      <th className="py-1.5 pr-2 font-mono">구분</th>
                      <th className="py-1.5 pr-2 font-mono">제목</th>
                      <th className="py-1.5 pr-2 font-mono">학회/번호</th>
                      <th className="py-1.5 pr-2 font-mono">상태</th>
                      <th className="py-1.5 font-mono">일자</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bundle.publications_patents.map((pub) => (
                      <tr key={pub.id} className="border-b border-[#CBD5E1]">
                        <td className="py-2 pr-2 font-bold whitespace-nowrap">
                          {pub.type === 'paper' ? '논문' : '특허'}
                        </td>
                        <td className="py-2 pr-2 text-[#0F172A]">{pub.title}</td>
                        <td className="py-2 pr-2 font-mono text-[#334155]">
                          {pub.venue_or_number}
                        </td>
                        <td className="py-2 pr-2 whitespace-nowrap">
                          {PUB_STATUS_LABELS[pub.status]}
                        </td>
                        <td className="py-2 font-mono whitespace-nowrap tabular-nums">
                          {pub.published_at}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            {/* Section 4: Credentials & English */}
            {activeCredentials.length > 0 && (
              <section className="print-avoid-break">
                <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#0F172A] pb-1.5 border-b border-[#0F172A] mb-3">
                  4. 자격증 · 어학 성적
                </h2>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#0F172A]">
                      <th className="py-1.5 pr-2 font-mono">구분</th>
                      <th className="py-1.5 pr-2 font-mono">명칭</th>
                      <th className="py-1.5 pr-2 font-mono">등급/점수</th>
                      <th className="py-1.5 pr-2 font-mono">발급기관</th>
                      <th className="py-1.5 font-mono">취득일 / 만료</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeCredentials.map((c) => {
                      const exp = getEffectiveExpiresAt(c);
                      return (
                        <tr key={c.id} className="border-b border-[#CBD5E1]">
                          <td className="py-2 pr-2 font-bold whitespace-nowrap">
                            {c.type === 'english' ? '어학' : '자격증'}
                          </td>
                          <td className="py-2 pr-2 text-[#0F172A]">{c.name}</td>
                          <td className="py-2 pr-2 font-mono font-bold">{c.score_or_grade}</td>
                          <td className="py-2 pr-2 text-[#334155]">{c.issuer}</td>
                          <td className="py-2 font-mono whitespace-nowrap tabular-nums">
                            {c.acquired_at}
                            {exp ? ` (~${exp}, ${formatDday(getDaysUntilExpiry(c))})` : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
