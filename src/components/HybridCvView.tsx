'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Filter,
  Github,
  Globe,
  Lock,
  LogOut,
  Mail,
  Printer,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  ArrowUpRight,
  AlertTriangle,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { fetchCvBundle, promoteGoalToArchive } from '@/lib/firestore-data';
import {
  compareQuartersDesc,
  computeSkillUsageMap,
  dateToQuarter,
  formatDday,
  getDaysUntilExpiry,
  getEffectiveExpiresAt,
  isCredentialExpired,
  isCredentialExpiringSoon,
} from '@/lib/cv-utils';
import {
  DEFAULT_PROFILE,
  GOAL_CATEGORY_LABELS,
  GOAL_STATUS_LABELS,
  PUB_STATUS_LABELS,
  SKILL_CATEGORIES,
  SKILL_LEVEL_LABELS,
  type CvBundle,
  type Goal,
  type Project,
} from '@/types/cv';

const TOC_ITEMS = [
  { id: 'section-goals', label: '목표 로드맵 (예정)' },
  { id: 'section-timeline', label: '분기별 프로젝트 타임라인' },
  { id: 'section-skills', label: '가능 SW · 기술 매트릭스' },
  { id: 'section-pubs', label: '논문 · 특허' },
  { id: 'section-creds', label: '자격증 · 어학' },
  { id: 'section-blog', label: '기술 블로그' },
];

export function HybridCvView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isOwner, authReady, signOutOwner } = useAuth();

  const [bundle, setBundle] = useState<CvBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewMode, setReviewMode] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('section-goals');
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [promoNotice, setPromoNotice] = useState<string | null>(null);

  const selectedQuarter = searchParams.get('q') || '';
  const selectedSkill = searchParams.get('skill') || '';

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchCvBundle(isOwner);
      setBundle(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => {
    if (!authReady) return;
    if (!isOwner) {
      setReviewMode(false);
    }
    loadData();
  }, [authReady, isOwner, loadData]);

  // Scroll-Spy observer for TOC
  useEffect(() => {
    if (loading) return;
    const ids = TOC_ITEMS.map((t) => t.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-12% 0px -65% 0px', threshold: 0.01 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loading, bundle]);

  const updateFilter = useCallback(
    (nextQuarter: string, nextSkill: string) => {
      const params = new URLSearchParams();
      if (nextQuarter) params.set('q', nextQuarter);
      if (nextSkill) params.set('skill', nextSkill);
      const qs = params.toString();
      router.replace(qs ? `/?${qs}` : '/', { scroll: false });
    },
    [router]
  );

  const handlePromoteGoal = async (goal: Goal) => {
    if (!isOwner || goal.promoted_ref_id) return;
    setPromotingId(goal.id);
    setPromoNotice(null);
    try {
      const res = await promoteGoalToArchive(goal);
      setPromoNotice(
        `"${goal.title}" 목표를 달성 처리하고 아카이브(${res.targetCollection}) 초안으로 이관했습니다.`
      );
      await loadData();
    } catch (err) {
      setPromoNotice(
        `이관 중 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      );
    } finally {
      setPromotingId(null);
    }
  };

  const profile = bundle?.profile || DEFAULT_PROFILE;

  const visibleProjects = useMemo(() => {
    if (!bundle) return [];
    return bundle.projects.filter((p) => (reviewMode && isOwner ? true : p.is_public));
  }, [bundle, reviewMode, isOwner]);

  const visiblePubs = useMemo(() => {
    if (!bundle) return [];
    return bundle.publications_patents.filter((p) =>
      reviewMode && isOwner ? true : p.is_public
    );
  }, [bundle, reviewMode, isOwner]);

  const visibleCreds = useMemo(() => {
    if (!bundle) return [];
    return bundle.credentials.filter((c) => {
      const canSeePrivate = reviewMode && isOwner;
      if (!canSeePrivate && !c.is_public) return false;
      // Expired English scores auto-hidden on public CV
      if (!isOwner && c.type === 'english' && isCredentialExpired(c)) return false;
      return true;
    });
  }, [bundle, reviewMode, isOwner]);

  const visibleGoals = useMemo(() => {
    if (!bundle) return [];
    return bundle.goals.filter((g) => (reviewMode && isOwner ? true : g.is_public));
  }, [bundle, reviewMode, isOwner]);

  const activeGoals = useMemo(
    () => visibleGoals.filter((g) => g.status !== 'achieved'),
    [visibleGoals]
  );

  const skillById = useMemo(() => {
    const map = new Map<string, NonNullable<CvBundle['skills']>[number]>();
    for (const s of bundle?.skills || []) {
      map.set(s.id, s);
    }
    return map;
  }, [bundle]);

  const skillUsageMap = useMemo(
    () => computeSkillUsageMap(visibleProjects),
    [visibleProjects]
  );

  // Top 5 core skills for sidebar static spec summary
  const topCoreSkills = useMemo(() => {
    return [...(bundle?.skills || [])]
      .sort((a, b) => {
        if (b.level !== a.level) return b.level - a.level;
        return (skillUsageMap[b.id] || 0) - (skillUsageMap[a.id] || 0);
      })
      .slice(0, 5);
  }, [bundle, skillUsageMap]);

  // Primary valid English score for sidebar summary
  const primaryEnglish = useMemo(() => {
    const valid = visibleCreds.filter(
      (c) => c.type === 'english' && !isCredentialExpired(c)
    );
    return valid[0] || null;
  }, [visibleCreds]);

  const paperCount = useMemo(
    () => visiblePubs.filter((p) => p.type === 'paper').length,
    [visiblePubs]
  );
  const patentCount = useMemo(
    () => visiblePubs.filter((p) => p.type === 'patent').length,
    [visiblePubs]
  );

  // Quarters list for filter bar
  const availableQuarters = useMemo(() => {
    const set = new Set<string>();
    for (const p of visibleProjects) {
      if (p.quarter) set.add(p.quarter);
    }
    return Array.from(set).sort(compareQuartersDesc);
  }, [visibleProjects]);

  // Filtered projects for timeline
  const filteredProjects = useMemo(() => {
    return visibleProjects.filter((p) => {
      if (selectedQuarter && p.quarter !== selectedQuarter) return false;
      if (selectedSkill) {
        const names = (p.skill_ids || [])
          .map((id) => skillById.get(id)?.name?.toLowerCase())
          .filter(Boolean);
        if (!names.includes(selectedSkill.toLowerCase())) return false;
      }
      return true;
    });
  }, [visibleProjects, selectedQuarter, selectedSkill, skillById]);

  // Group filtered projects by quarter + collect same-quarter milestones
  const timelineGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        quarter: string;
        projects: Project[];
        milestones: { id: string; label: string; kind: 'paper' | 'patent' | 'cert' | 'english' }[];
      }
    >();

    for (const p of filteredProjects) {
      if (!groups.has(p.quarter)) {
        groups.set(p.quarter, { quarter: p.quarter, projects: [], milestones: [] });
      }
      groups.get(p.quarter)!.projects.push(p);
    }

    // Attach same-quarter credentials and pubs/patents as milestone badges
    for (const pub of visiblePubs) {
      const q = dateToQuarter(pub.published_at);
      if (q && groups.has(q)) {
        groups.get(q)!.milestones.push({
          id: `pub-${pub.id}`,
          kind: pub.type,
          label: `${pub.type === 'patent' ? '특허' : '논문'} · ${pub.title}`,
        });
      }
    }
    for (const cred of visibleCreds) {
      const q = dateToQuarter(cred.acquired_at);
      if (q && groups.has(q)) {
        groups.get(q)!.milestones.push({
          id: `cred-${cred.id}`,
          kind: cred.type,
          label: `${cred.name} (${cred.score_or_grade})`,
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) =>
      compareQuartersDesc(a.quarter, b.quarter)
    );
  }, [filteredProjects, visiblePubs, visibleCreds]);

  // Blogs mapped by project_id
  const blogsByProjectId = useMemo(() => {
    const map: Record<string, CvBundle['blog_posts']> = {};
    for (const post of bundle?.blog_posts || []) {
      if (post.project_id) {
        map[post.project_id] = map[post.project_id] || [];
        map[post.project_id].push(post);
      }
    }
    return map;
  }, [bundle]);

  const expiringEnglishAlert = useMemo(() => {
    if (!isOwner || !bundle) return [];
    return bundle.credentials.filter(
      (c) => c.type === 'english' && isCredentialExpiringSoon(c)
    );
  }, [isOwner, bundle]);

  const isEmpty =
    !loading &&
    bundle &&
    bundle.projects.length === 0 &&
    bundle.skills.length === 0 &&
    bundle.goals.length === 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Compact Header + Horizontal TOC (<960px / lg:hidden) */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#F1F5F9] border-b border-[#CBD5E1]">
        <div className="px-4 py-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-bold tracking-tight text-[#0F172A] truncate">
              {profile.name}
            </h1>
            <p className="text-xs text-[#475569] truncate">{profile.role}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#0F6B63]">
              <span>
                영어:{' '}
                {primaryEnglish
                  ? `${primaryEnglish.name} ${primaryEnglish.score_or_grade} (${formatDday(getDaysUntilExpiry(primaryEnglish))})`
                  : '-'}
              </span>
              <span>
                논문 {paperCount} · 특허 {patentCount}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => setReviewMode((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                  reviewMode
                    ? 'bg-[#0D9488] text-white border-[#0D9488]'
                    : 'bg-white text-[#0F172A] border-[#CBD5E1]'
                }`}
              >
                {reviewMode ? '고과 ON' : '고과 OFF'}
              </button>
            )}
            {isOwner && (
              <Link
                href="/admin"
                className="px-2.5 py-1.5 text-xs font-bold bg-white border border-[#CBD5E1] text-[#0F172A]"
              >
                관리
              </Link>
            )}
            <Link
              href="/export/cv"
              className="px-2.5 py-1.5 text-xs font-bold bg-[#0F172A] text-white flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              PDF
            </Link>
          </div>
        </div>
        {/* Mobile horizontal scrollable TOC */}
        <nav
          aria-label="섹션 목차"
          className="flex items-center gap-1 overflow-x-auto px-4 pb-2 border-t border-[#CBD5E1]/70 bg-[#F8FAFC]"
        >
          {TOC_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`shrink-0 px-2.5 py-1.5 text-xs border-b-2 transition-colors ${
                  active
                    ? 'border-[#4F46E5] text-[#3730A3] font-bold'
                    : 'border-transparent text-[#475569]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </header>

      {/* Main Split-Pane Layout */}
      <div className="max-w-[1360px] mx-auto lg:flex lg:items-start">
        {/* LEFT FIXED SIDEBAR (280px, position: sticky) */}
        <aside className="hidden lg:flex lg:flex-col lg:justify-between w-[280px] shrink-0 sticky top-0 h-screen bg-[#F1F5F9] border-r border-[#CBD5E1] px-5 py-6">
          <div className="space-y-4">
            {/* Profile Card */}
            <div className="bg-white border border-[#CBD5E1] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-[18px] font-bold tracking-tight text-[#0F172A] leading-snug">
                  {profile.name}
                </h1>
                {isOwner && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono font-medium bg-[#F0FDFA] text-[#0F6B63] border border-[#0D9488]/40">
                    <ShieldCheck className="w-3 h-3" />
                    OWNER
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] font-medium text-[#334155] leading-snug">
                {profile.role}
              </p>
              <div className="mt-2.5 pt-2.5 border-t border-[#CBD5E1]/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#475569]">
                {profile.github_url && (
                  <a
                    href={profile.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors"
                  >
                    <Github className="w-3.5 h-3.5" />
                    GitHub
                  </a>
                )}
                {profile.blog_url && (
                  <a
                    href={profile.blog_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    블로그
                  </a>
                )}
                {profile.email && (
                  <a
                    href={`mailto:${profile.email}`}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors truncate"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{profile.email}</span>
                  </a>
                )}
              </div>
            </div>

            {/* Static Spec Summary Box (Teal border) */}
            <div className="bg-white border border-[#0D9488] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold tracking-wide text-[#0F6B63] uppercase">
                  핵심 스펙 요약
                </span>
                <span className="text-[11px] font-mono text-[#475569] tabular-nums">
                  {visibleProjects.length} Projects
                </span>
              </div>

              <dl className="mt-2.5 space-y-2 text-[12px]">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#CBD5E1]/70">
                  <dt className="text-[#475569]">어학 성적</dt>
                  <dd className="font-mono font-medium text-[#0F172A] text-right tabular-nums">
                    {primaryEnglish ? (
                      <>
                        {primaryEnglish.name.split(' ')[0]} {primaryEnglish.score_or_grade}{' '}
                        <span className="text-[11px] text-[#0F6B63]">
                          ({formatDday(getDaysUntilExpiry(primaryEnglish))})
                        </span>
                      </>
                    ) : (
                      <span className="text-[#475569]">-</span>
                    )}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#CBD5E1]/70">
                  <dt className="text-[#475569]">논문 · 특허</dt>
                  <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                    논문 {paperCount} · 특허 {patentCount}
                  </dd>
                </div>

                <div>
                  <dt className="text-[#475569] mb-1.5">핵심 SW · 기술 (Top 5)</dt>
                  <dd className="flex flex-wrap gap-1">
                    {topCoreSkills.length === 0 ? (
                      <span className="text-[11px] text-[#475569]">등록된 기술 없음</span>
                    ) : (
                      topCoreSkills.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            updateFilter(
                              selectedQuarter,
                              selectedSkill === s.name ? '' : s.name
                            )
                          }
                          className={`px-1.5 py-0.5 text-[11px] font-mono border transition-colors cursor-pointer ${
                            selectedSkill === s.name
                              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                              : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#4F46E5]'
                          }`}
                        >
                          {s.name}
                        </button>
                      ))
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Section TOC (Scroll-Spy) */}
            <nav aria-label="섹션 목차">
              <p className="text-[11px] font-mono font-bold text-[#475569] uppercase tracking-wider mb-2">
                섹션 목차
              </p>
              <ul className="space-y-0.5">
                {TOC_ITEMS.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className={`flex items-center gap-2 px-2.5 py-1.5 text-[13px] border-l-2 transition-colors ${
                          active
                            ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#3730A3] font-bold'
                            : 'border-transparent text-[#334155] hover:bg-white/70 hover:text-[#0F172A]'
                        }`}
                      >
                        <span className="text-[10px] w-2.5">
                          {active ? '▸' : ''}
                        </span>
                        <span>{item.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Bottom Permission-Based Action Bar */}
          <div className="pt-4 border-t border-[#CBD5E1] space-y-2">
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => setReviewMode((v) => !v)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-[12px] font-bold border transition-colors cursor-pointer ${
                    reviewMode
                      ? 'bg-[#0D9488] text-white border-[#0D9488]'
                      : 'bg-white text-[#0F172A] border-[#0D9488] hover:bg-[#F0FDFA]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    고과 모드 (비공개 KPI)
                  </span>
                  <span className="font-mono text-[11px] uppercase">
                    {reviewMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/admin"
                    className="flex items-center justify-center gap-1 px-2 py-1.5 text-[12px] font-medium bg-white border border-[#CBD5E1] text-[#0F172A] hover:border-[#0F172A] transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    관리자
                  </Link>
                  <Link
                    href="/export/review"
                    className="flex items-center justify-center gap-1 px-2 py-1.5 text-[12px] font-medium bg-white border border-[#CBD5E1] text-[#0F6B63] hover:border-[#0D9488] transition-colors"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    고과 집계
                  </Link>
                </div>
              </>
            )}

            <Link
              href="/export/cv"
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-[12px] font-bold bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              A4 경력기술서 PDF 저장
            </Link>

            {isOwner && (
              <button
                type="button"
                onClick={signOutOwner}
                className="w-full flex items-center justify-center gap-1.5 py-1 text-[11px] text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                관리자 로그아웃
              </button>
            )}
          </div>
        </aside>

        {/* RIGHT MAIN CONTENT AREA */}
        <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 py-6 lg:py-8">
          {/* Owner Review Mode Banner */}
          {isOwner && reviewMode && (
            <div className="mb-5 px-4 py-3 bg-[#F0FDFA] border border-[#0D9488] border-l-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-[#0F6B63] font-medium">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  <strong>고과 모드 활성화됨</strong> — 비공개 KPI 목표/실적, 기여도 %, 장애대응 메모 및 사내 비공개 항목이 함께 표시됩니다.
                </span>
              </div>
              <Link
                href="/export/review"
                className="text-xs font-bold text-[#0F6B63] underline underline-offset-4 hover:text-[#0F172A]"
              >
                기간별 고과 리포트 생성 →
              </Link>
            </div>
          )}

          {/* Owner English Expiring < 90d Alert */}
          {isOwner && expiringEnglishAlert.length > 0 && (
            <div className="mb-5 px-4 py-2.5 bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  어학 성적 만료 90일 미만 알림:{' '}
                  {expiringEnglishAlert
                    .map(
                      (c) =>
                        `${c.name} ${c.score_or_grade} (${formatDday(getDaysUntilExpiry(c))})`
                    )
                    .join(', ')}
                </span>
              </div>
              <Link href="/admin?tab=credentials" className="font-bold underline shrink-0">
                갱신 관리
              </Link>
            </div>
          )}

          {/* Promotion Notice */}
          {promoNotice && (
            <div className="mb-5 px-4 py-2.5 bg-[#EEF2FF] border border-[#4F46E5] text-[#3730A3] text-xs flex items-center justify-between gap-3">
              <span>{promoNotice}</span>
              <button
                type="button"
                onClick={() => setPromoNotice(null)}
                className="font-mono font-bold cursor-pointer"
              >
                닫기
              </button>
            </div>
          )}

          {/* Intro Bio Strip */}
          {profile.bio && (
            <div className="mb-6 pb-5 border-b border-[#CBD5E1]">
              <p className="text-[15px] leading-relaxed text-[#334155] max-w-[70ch]">
                {profile.bio}
              </p>
            </div>
          )}

          {/* Top Quarter & Skill Filter Bar */}
          <div className="mb-8 bg-white border border-[#CBD5E1] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] mr-1">
                <Filter className="w-3.5 h-3.5 text-[#4F46E5]" />
                분기 필터:
              </span>
              <button
                type="button"
                onClick={() => updateFilter('', selectedSkill)}
                className={`px-2.5 py-1 text-xs font-mono border transition-colors cursor-pointer ${
                  !selectedQuarter
                    ? 'bg-[#4F46E5] text-white border-[#4F46E5] font-medium'
                    : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#4F46E5]'
                }`}
              >
                전체
              </button>
              {availableQuarters.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() =>
                    updateFilter(selectedQuarter === q ? '' : q, selectedSkill)
                  }
                  className={`px-2.5 py-1 text-xs font-mono border transition-colors cursor-pointer ${
                    selectedQuarter === q
                      ? 'bg-[#4F46E5] text-white border-[#4F46E5] font-medium'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#4F46E5]'
                  }`}
                >
                  {q}
                </button>
              ))}

              {(selectedQuarter || selectedSkill) && (
                <button
                  type="button"
                  onClick={() => updateFilter('', '')}
                  className="ml-auto inline-flex items-center gap-1 px-2 py-1 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  필터 초기화
                </button>
              )}
            </div>

            {(bundle?.skills || []).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#CBD5E1]/70">
                <span className="text-xs font-medium text-[#475569] mr-1">
                  SW·기술 태그:
                </span>
                {(bundle?.skills || []).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      updateFilter(
                        selectedQuarter,
                        selectedSkill === s.name ? '' : s.name
                      )
                    }
                    className={`px-2 py-0.5 text-[11px] font-mono border transition-colors cursor-pointer ${
                      selectedSkill.toLowerCase() === s.name.toLowerCase()
                        ? 'bg-[#0D9488] text-white border-[#0D9488]'
                        : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#0D9488]'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Loading & Error states */}
          {loading && (
            <div className="py-16 text-center text-sm text-[#475569] font-mono">
              경력 데이터를 불러오는 중...
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="mb-6 p-4 bg-red-50 border border-red-300 text-red-900 text-xs font-mono whitespace-pre-wrap"
            >
              데이터 조회 오류: {loadError}
            </div>
          )}

          {isEmpty && (
            <div className="mb-10 bg-white border border-[#CBD5E1] p-8 text-center">
              <p className="text-base font-bold text-[#0F172A]">
                아직 등록된 경력 데이터가 없습니다.
              </p>
              <p className="mt-2 text-sm text-[#475569]">
                {isOwner
                  ? '관리자 대시보드에서 분기별 프로젝트와 스펙을 직접 입력하거나 최근 4분기 샘플 데이터를 원클릭으로 생성할 수 있습니다.'
                  : '관리자가 경력 아카이브를 등록하면 이 화면에 분기 타임라인과 스펙 매트릭스가 표시됩니다.'}
              </p>
              {isOwner && (
                <Link
                  href="/admin"
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#4F46E5] text-white hover:bg-[#3730A3]"
                >
                  <Settings className="w-4 h-4" />
                  관리자 대시보드로 이동
                </Link>
              )}
            </div>
          )}

          {!loading && bundle && (
            <>
              {/* LINEAR VERTICAL TIMELINE WRAPPER */}
              <div className="relative pl-6 sm:pl-8 border-l-2 border-[#CBD5E1] space-y-10">
                {/* NODE 0: PLANNED ROADMAP GOALS */}
                <section id="section-goals" className="relative scroll-mt-24">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[33px] sm:-left-[41px] top-1.5 w-3.5 h-3.5 rounded-full bg-white border-[2.5px] border-[#4F46E5]"
                  />
                  <div className="bg-[#EEF2FF]/70 border border-dashed border-[#4F46E5] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <Target className="w-4 h-4 text-[#4F46E5]" />
                        <h2 className="text-[16px] font-bold text-[#3730A3]">
                          Next / 예정 목표 로드맵 (Planned · In Progress)
                        </h2>
                      </div>
                      <span className="text-xs font-mono text-[#3730A3] tabular-nums">
                        {activeGoals.length}개 진행/예정
                      </span>
                    </div>

                    {activeGoals.length === 0 ? (
                      <p className="text-sm text-[#475569]">
                        현재 예정된 로드맵 목표가 없습니다.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {activeGoals.map((goal) => (
                          <li
                            key={goal.id}
                            className="bg-white/90 border border-[#4F46E5]/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-mono text-xs font-bold text-[#3730A3] bg-[#EEF2FF] px-1.5 py-0.5">
                                {goal.target_quarter}
                              </span>
                              <span className="text-[11px] font-medium px-1.5 py-0.5 bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]">
                                {GOAL_CATEGORY_LABELS[goal.category]}
                              </span>
                              <span
                                className={`text-[11px] font-mono px-1.5 py-0.5 ${
                                  goal.status === 'in_progress'
                                    ? 'bg-[#0D9488]/10 text-[#0F6B63] font-bold'
                                    : 'bg-[#F8FAFC] text-[#475569]'
                                }`}
                              >
                                {GOAL_STATUS_LABELS[goal.status]}
                              </span>
                              {!goal.is_public && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 bg-amber-100 text-amber-800">
                                  비공개
                                </span>
                              )}
                              <span className="text-sm font-medium text-[#0F172A]">
                                {goal.title}
                              </span>
                            </div>

                            {isOwner && !goal.promoted_ref_id && (
                              <button
                                type="button"
                                disabled={promotingId === goal.id}
                                onClick={() => handlePromoteGoal(goal)}
                                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-[#4F46E5] text-white hover:bg-[#3730A3] disabled:opacity-50 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                {promotingId === goal.id ? '이관 중...' : '달성 시 이관'}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>

                {/* QUARTERLY PROJECT TIMELINE */}
                <section id="section-timeline" className="space-y-9 scroll-mt-24">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[20px] font-bold tracking-tight text-[#0F172A]">
                      분기별 프로젝트 타임라인
                    </h2>
                    <span className="text-xs font-mono text-[#475569] tabular-nums">
                      표시 중: {filteredProjects.length} / {visibleProjects.length}건
                    </span>
                  </div>

                  {timelineGroups.length === 0 ? (
                    <div className="bg-white border border-[#CBD5E1] p-6 text-sm text-[#475569]">
                      선택한 필터 조건에 해당하는 프로젝트가 없습니다.
                    </div>
                  ) : (
                    timelineGroups.map((group, groupIdx) => {
                      const isLatest = groupIdx === 0;
                      return (
                        <div key={group.quarter} className="relative space-y-4">
                          {/* Timeline Axis Dot */}
                          <span
                            aria-hidden="true"
                            className={`absolute -left-[33px] sm:-left-[41px] top-1.5 w-3.5 h-3.5 rounded-full ${
                              isLatest
                                ? 'bg-[#4F46E5] ring-4 ring-[#EEF2FF]'
                                : 'bg-[#94A3B8]'
                            }`}
                          />

                          {/* Quarter Heading + Same-quarter Milestone Badges */}
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-mono text-lg font-bold text-[#0F172A] tracking-tight">
                              {group.quarter.replace('-', ' ')}
                            </h3>
                            {group.milestones.map((m) => (
                              <span
                                key={m.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-[#F0FDFA] text-[#0F6B63] border border-[#0D9488]/40"
                              >
                                <Award className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[260px]">{m.label}</span>
                              </span>
                            ))}
                          </div>

                          {/* Project Cards in Quarter */}
                          <div className="space-y-4">
                            {group.projects.map((project) => {
                              const review = bundle.reviews[project.id];
                              const linkedBlogs = blogsByProjectId[project.id] || [];
                              return (
                                <article
                                  key={project.id}
                                  className={`bg-white border ${
                                    isLatest ? 'border-[#0F172A]' : 'border-[#CBD5E1]'
                                  } p-5`}
                                >
                                  {/* Card Header */}
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2 mb-1">
                                        <span
                                          className={`px-2 py-0.5 text-[11px] font-mono font-medium ${
                                            project.status === 'active'
                                              ? 'bg-[#EEF2FF] text-[#3730A3] border border-[#4F46E5]/30'
                                              : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
                                          }`}
                                        >
                                          {project.status === 'active' ? '진행 중' : '완료'}
                                        </span>
                                        {!project.is_public && (
                                          <span className="px-2 py-0.5 text-[11px] font-mono bg-amber-100 text-amber-800 border border-amber-300">
                                            비공개
                                          </span>
                                        )}
                                        <span className="text-xs font-medium text-[#475569]">
                                          {project.role}
                                        </span>
                                      </div>
                                      <h4 className="text-[17px] font-bold text-[#0F172A] leading-snug">
                                        {project.title}
                                      </h4>
                                    </div>
                                    <span className="font-mono text-xs text-[#475569] shrink-0">
                                      {project.quarter}
                                    </span>
                                  </div>

                                  {/* Public Summary & Impact */}
                                  <p className="mt-3 text-sm text-[#334155] leading-relaxed">
                                    {project.summary_public}
                                  </p>
                                  <div className="mt-3 px-3.5 py-2.5 bg-[#F8FAFC] border-l-2 border-[#0F172A] text-sm text-[#0F172A]">
                                    <span className="font-mono text-[11px] font-bold uppercase text-[#475569] mr-2">
                                      Impact
                                    </span>
                                    {project.impact_public}
                                  </div>

                                  {/* Skill Tags */}
                                  {(project.skill_ids || []).length > 0 && (
                                    <div className="mt-3.5 flex flex-wrap gap-1.5">
                                      {project.skill_ids.map((sid) => {
                                        const sk = skillById.get(sid);
                                        if (!sk) return null;
                                        const isActiveSkill =
                                          selectedSkill.toLowerCase() === sk.name.toLowerCase();
                                        return (
                                          <button
                                            key={sid}
                                            type="button"
                                            onClick={() =>
                                              updateFilter(
                                                selectedQuarter,
                                                isActiveSkill ? '' : sk.name
                                              )
                                            }
                                            className={`px-2 py-0.5 text-[11px] font-mono border transition-colors cursor-pointer ${
                                              isActiveSkill
                                                ? 'bg-[#0D9488] text-white border-[#0D9488]'
                                                : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#4F46E5]'
                                            }`}
                                          >
                                            {sk.name}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Linked Blog Posts */}
                                  {linkedBlogs.length > 0 && (
                                    <div className="mt-3.5 pt-3 border-t border-[#CBD5E1]/70 flex flex-wrap items-center gap-2">
                                      <span className="text-[11px] font-mono text-[#475569]">
                                        연결된 기술 글:
                                      </span>
                                      {linkedBlogs.map((bp) => (
                                        <a
                                          key={bp.id}
                                          href={bp.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-xs font-medium text-[#3730A3] hover:underline"
                                        >
                                          <BookOpen className="w-3 h-3" />
                                          {bp.title}
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      ))}
                                    </div>
                                  )}

                                  {/* CONFIDENTIAL REVIEW MODE EXPANSION (Owner Only) */}
                                  {isOwner && reviewMode && (
                                    <div className="mt-4 pt-3.5 pl-4 pr-3.5 pb-3.5 bg-[#F0FDFA] border border-[#0D9488]/40 border-l-[3px] border-l-[#0D9488]">
                                      <div className="flex items-center justify-between gap-2 mb-2.5">
                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F6B63]">
                                          <Lock className="w-3.5 h-3.5" />
                                          사내 고과 전용 기록 (비공개)
                                        </span>
                                        {review && (
                                          <span className="font-mono text-xs font-bold text-[#0F6B63] tabular-nums">
                                            기여도 {review.contribution_pct}%
                                          </span>
                                        )}
                                      </div>

                                      {!review ? (
                                        <p className="text-xs text-[#475569]">
                                          등록된 고과 상세 데이터가 없습니다.{' '}
                                          <Link
                                            href="/admin"
                                            className="underline font-bold text-[#0F6B63]"
                                          >
                                            관리자에서 추가
                                          </Link>
                                        </p>
                                      ) : (
                                        <div className="space-y-2.5 text-xs text-[#334155]">
                                          {/* Contribution progress bar */}
                                          <div className="w-full h-1.5 bg-[#CBD5E1]/70 overflow-hidden">
                                            <div
                                              className="h-full bg-[#0D9488]"
                                              style={{ width: `${review.contribution_pct}%` }}
                                            />
                                          </div>
                                          <div className="grid sm:grid-cols-2 gap-3">
                                            <div>
                                              <p className="font-mono text-[11px] font-bold text-[#0F6B63] mb-0.5">
                                                KPI 목표
                                              </p>
                                              <p className="leading-relaxed">{review.kpi_target}</p>
                                            </div>
                                            <div>
                                              <p className="font-mono text-[11px] font-bold text-[#0F6B63] mb-0.5">
                                                KPI 달성 실적
                                              </p>
                                              <p className="leading-relaxed font-medium text-[#0F172A]">
                                                {review.kpi_actual}
                                              </p>
                                            </div>
                                          </div>
                                          {review.troubleshooting && (
                                            <div>
                                              <p className="font-mono text-[11px] font-bold text-[#0F6B63] mb-0.5">
                                                장애 대응 / 기술적 난제 해결
                                              </p>
                                              <p className="leading-relaxed">
                                                {review.troubleshooting}
                                              </p>
                                            </div>
                                          )}
                                          {review.manager_note && (
                                            <div>
                                              <p className="font-mono text-[11px] font-bold text-[#0F6B63] mb-0.5">
                                                고과 · 협업 메모
                                              </p>
                                              <p className="leading-relaxed">
                                                {review.manager_note}
                                              </p>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </article>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  )}
                </section>
              </div>

              {/* BOTTOM STATIC ARCHIVE SECTIONS */}
              <div className="mt-14 pt-10 border-t-2 border-[#0F172A] space-y-14">
                {/* 1. SW & Technical Skills Matrix */}
                <section id="section-skills" className="scroll-mt-24">
                  <div className="flex items-baseline justify-between gap-3 mb-4">
                    <h2 className="text-[20px] font-bold tracking-tight text-[#0F172A]">
                      가능 SW · 기술 매트릭스
                    </h2>
                    <span className="text-xs text-[#475569]">
                      기술을 클릭하면 상단 타임라인이 필터링됩니다
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {SKILL_CATEGORIES.map((category) => {
                      const items = bundle.skills.filter((s) => s.category === category);
                      if (items.length === 0) return null;
                      return (
                        <div
                          key={category}
                          className="bg-white border border-[#CBD5E1] p-4"
                        >
                          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#0F6B63] pb-2 mb-3 border-b border-[#CBD5E1]">
                            {category} ({items.length})
                          </h3>
                          <ul className="space-y-2.5">
                            {items.map((skill) => {
                              const count = skillUsageMap[skill.id] || 0;
                              const isSelected =
                                selectedSkill.toLowerCase() === skill.name.toLowerCase();
                              return (
                                <li
                                  key={skill.id}
                                  className="flex items-center justify-between gap-2 text-sm"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateFilter(
                                        selectedQuarter,
                                        isSelected ? '' : skill.name
                                      )
                                    }
                                    className={`text-left font-medium hover:text-[#4F46E5] transition-colors cursor-pointer ${
                                      isSelected ? 'text-[#4F46E5] font-bold underline' : 'text-[#0F172A]'
                                    }`}
                                  >
                                    {skill.name}
                                  </button>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-[11px] font-mono text-[#475569] tabular-nums">
                                      {skill.last_used_quarter} · {count}회
                                    </span>
                                    <div
                                      className="flex items-center gap-0.5"
                                      title={SKILL_LEVEL_LABELS[skill.level] || ''}
                                    >
                                      {[1, 2, 3, 4].map((lv) => (
                                        <span
                                          key={lv}
                                          className={`w-2.5 h-2.5 ${
                                            lv <= skill.level
                                              ? 'bg-[#0D9488]'
                                              : 'bg-[#E2E8F0]'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Publications & Patents Table */}
                <section id="section-pubs" className="scroll-mt-24">
                  <div className="flex items-baseline justify-between gap-3 mb-4">
                    <h2 className="text-[20px] font-bold tracking-tight text-[#0F172A]">
                      논문 · 특허 아카이브
                    </h2>
                    <span className="font-mono text-xs text-[#475569] tabular-nums">
                      총 {visiblePubs.length}건
                    </span>
                  </div>

                  {visiblePubs.length === 0 ? (
                    <p className="text-sm text-[#475569]">등록된 논문/특허가 없습니다.</p>
                  ) : (
                    <div className="bg-white border border-[#CBD5E1] overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b-2 border-[#0F172A] bg-[#F8FAFC]">
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              구분
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              제목
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              학회 / 출원번호
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              상태
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              저자 역할
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              일자
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {visiblePubs.map((pub) => (
                            <tr
                              key={pub.id}
                              className="border-b border-[#CBD5E1] last:border-b-0 hover:bg-[#F8FAFC]"
                            >
                              <td className="py-3 px-3 font-mono text-xs font-bold text-[#0F6B63] whitespace-nowrap">
                                {pub.type === 'paper' ? '논문' : '특허'}
                              </td>
                              <td className="py-3 px-3 font-medium text-[#0F172A]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {pub.url ? (
                                    <a
                                      href={pub.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 hover:text-[#4F46E5] hover:underline"
                                    >
                                      {pub.title}
                                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                                    </a>
                                  ) : (
                                    <span>{pub.title}</span>
                                  )}
                                  {!pub.is_public && (
                                    <span className="px-1.5 py-0.5 text-[10px] font-mono bg-amber-100 text-amber-800">
                                      비공개(고과전용)
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono text-xs text-[#334155]">
                                {pub.venue_or_number}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-mono ${
                                    pub.status === 'registered'
                                      ? 'bg-[#F0FDFA] text-[#0F6B63] border border-[#0D9488]/40'
                                      : 'bg-[#EEF2FF] text-[#3730A3] border border-[#4F46E5]/30'
                                  }`}
                                >
                                  {PUB_STATUS_LABELS[pub.status]}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-xs text-[#334155] whitespace-nowrap">
                                {pub.author_role}
                              </td>
                              <td className="py-3 px-3 font-mono text-xs text-[#475569] whitespace-nowrap tabular-nums">
                                {pub.published_at}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* 3. Credentials & English Scores */}
                <section id="section-creds" className="scroll-mt-24">
                  <div className="flex items-baseline justify-between gap-3 mb-4">
                    <h2 className="text-[20px] font-bold tracking-tight text-[#0F172A]">
                      자격증 · 영어 성적
                    </h2>
                    <span className="text-xs text-[#475569]">
                      만료된 어학 성적은 공개 CV에서 자동 숨김 처리됩니다
                    </span>
                  </div>

                  {visibleCreds.length === 0 ? (
                    <p className="text-sm text-[#475569]">등록된 자격/어학 기록이 없습니다.</p>
                  ) : (
                    <div className="bg-white border border-[#CBD5E1] overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b-2 border-[#0F172A] bg-[#F8FAFC]">
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              구분
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              명칭
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              등급 / 점수
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              발급기관
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              취득일
                            </th>
                            <th className="py-2.5 px-3 font-mono text-xs font-medium text-[#0F172A]">
                              유효기간 / D-day
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleCreds.map((c) => {
                            const exp = getEffectiveExpiresAt(c);
                            const days = getDaysUntilExpiry(c);
                            const expired = isCredentialExpired(c);
                            const expiringSoon = isCredentialExpiringSoon(c);
                            return (
                              <tr
                                key={c.id}
                                className={`border-b border-[#CBD5E1] last:border-b-0 ${
                                  expired ? 'opacity-60 bg-slate-50' : 'hover:bg-[#F8FAFC]'
                                }`}
                              >
                                <td className="py-3 px-3 font-mono text-xs font-bold whitespace-nowrap">
                                  <span
                                    className={
                                      c.type === 'english'
                                        ? 'text-[#3730A3]'
                                        : 'text-[#0F6B63]'
                                    }
                                  >
                                    {c.type === 'english' ? '어학' : '자격증'}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-medium text-[#0F172A]">
                                  {c.name}
                                  {c.cert_no && (
                                    <span className="ml-2 font-mono text-[11px] text-[#475569]">
                                      #{c.cert_no}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono font-bold text-[#0F172A]">
                                  {c.score_or_grade}
                                </td>
                                <td className="py-3 px-3 text-xs text-[#334155]">
                                  {c.issuer}
                                </td>
                                <td className="py-3 px-3 font-mono text-xs text-[#475569] tabular-nums whitespace-nowrap">
                                  {c.acquired_at}
                                </td>
                                <td className="py-3 px-3 font-mono text-xs whitespace-nowrap tabular-nums">
                                  {exp ? (
                                    <span className="inline-flex items-center gap-1.5">
                                      <span className="text-[#475569]">{exp}</span>
                                      <span
                                        className={`px-1.5 py-0.5 text-[11px] font-bold ${
                                          expired
                                            ? 'bg-red-100 text-red-800'
                                            : expiringSoon
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-[#F0FDFA] text-[#0F6B63]'
                                        }`}
                                      >
                                        {formatDday(days)}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="text-[#475569]">영구</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* 4. Technical Blog Archive */}
                <section id="section-blog" className="scroll-mt-24 pb-8">
                  <div className="flex items-baseline justify-between gap-3 mb-4">
                    <h2 className="text-[20px] font-bold tracking-tight text-[#0F172A]">
                      기술 블로그 아카이브
                    </h2>
                    <span className="font-mono text-xs text-[#475569] tabular-nums">
                      총 {bundle.blog_posts.length}편
                    </span>
                  </div>

                  {bundle.blog_posts.length === 0 ? (
                    <p className="text-sm text-[#475569]">등록된 기술 블로그 글이 없습니다.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-4">
                      {bundle.blog_posts.map((post) => {
                        const linkedProject = bundle.projects.find(
                          (p) => p.id === post.project_id
                        );
                        return (
                          <a
                            key={post.id}
                            href={post.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group bg-white border border-[#CBD5E1] hover:border-[#4F46E5] p-4 flex flex-col justify-between transition-colors"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#475569] mb-1.5">
                                <span className="font-bold text-[#3730A3]">
                                  {post.platform || 'Blog'}
                                </span>
                                <span className="tabular-nums">{post.published_at}</span>
                              </div>
                              <h3 className="text-[15px] font-bold text-[#0F172A] group-hover:text-[#3730A3] leading-snug flex items-start justify-between gap-2">
                                <span>{post.title}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-1 text-[#475569]" />
                              </h3>
                              {post.summary && (
                                <p className="mt-2 text-xs text-[#334155] leading-relaxed line-clamp-3">
                                  {post.summary}
                                </p>
                              )}
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-[#CBD5E1]/70 flex flex-wrap items-center gap-1.5">
                              {linkedProject && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono bg-[#F0FDFA] text-[#0F6B63] border border-[#0D9488]/30">
                                  <FileText className="w-2.5 h-2.5" />
                                  {linkedProject.quarter}
                                </span>
                              )}
                              {(post.tags || []).map((tag) => (
                                <span
                                  key={tag}
                                  className="px-1.5 py-0.5 text-[10px] font-mono bg-[#F8FAFC] text-[#475569] border border-[#CBD5E1]"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {/* Subtle Domain Footer */}
          <footer className="mt-10 pt-4 border-t border-[#CBD5E1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] font-mono">
            <span>
              {profile.name} · Engineering Career Timeline
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-[#0D9488]" />
              {profile.location || 'South Korea'}
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
