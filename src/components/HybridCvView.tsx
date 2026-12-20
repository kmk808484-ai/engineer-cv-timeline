'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Sidebar, type TocItem } from '@/components/Sidebar';
import { HeroSection } from '@/components/HeroSection';
import { GoalsSection } from '@/components/GoalsSection';
import { TimelineSection } from '@/components/TimelineSection';
import { SkillsMatrix } from '@/components/SkillsMatrix';
import { ArchiveSections } from '@/components/ArchiveSections';
import { SettingsDrawer } from '@/components/SettingsDrawer';
import { ReviewExportModal } from '@/components/ReviewExportModal';
import { PhotoLightbox } from '@/components/PhotoLightbox';
import {
  addProjectPhoto,
  deleteBlogPost,
  deleteCredential,
  deleteGoal,
  deleteProjectPhoto,
  deleteProjectWithReview,
  deletePublicationPatent,
  deleteSkill,
  fetchCvBundle,
  promoteGoalToArchive,
  saveBlogPost,
  saveCredential,
  saveGoal,
  saveProfile,
  saveProjectReviewOnly,
  saveProjectWithReview,
  savePublicationPatent,
  saveSkill,
  saveThemeConfig,
  seedSampleData,
} from '@/lib/firestore-data';
import {
  computeSkillUsageMap,
  formatDday,
  getDaysUntilExpiry,
  getPubCategory,
  getTodayIso,
  isCredentialExpired,
  isCredentialExpiringSoon,
} from '@/lib/cv-utils';
import { applyThemeToDocument } from '@/lib/theme';
import {
  DEFAULT_PROFILE,
  DEFAULT_THEME_CONFIG,
  type CvBundle,
  type FullBackupPayload,
  type Goal,
  type Profile,
  type ProjectPhoto,
  type ThemeConfig,
} from '@/types/cv';

export function HybridCvView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isOwner, authReady, signOutOwner } = useAuth();

  const [bundle, setBundle] = useState<CvBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('section-timeline');
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewExportOpen, setReviewExportOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{
    photos: ProjectPhoto[];
    index: number;
  } | null>(null);

  const selectedQuarter = searchParams.get('q') || '';
  const selectedSkill = searchParams.get('skill') || '';

  const showNotice = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchCvBundle(isOwner);
      setBundle(data);
      applyThemeToDocument(data.profile?.theme_config || DEFAULT_THEME_CONFIG);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => {
    if (!authReady) return;
    if (!isOwner) {
      setEditorMode(false);
      setSettingsOpen(false);
      setReviewExportOpen(false);
    } else if (searchParams.get('edit') === '1') {
      setEditorMode(true);
    }
    loadData();
  }, [authReady, isOwner, loadData, searchParams]);

  const profile: Profile = bundle?.profile || DEFAULT_PROFILE;

  const visibleProjects = useMemo(() => {
    if (!bundle) return [];
    return bundle.projects.filter((p) => (editorMode && isOwner ? true : p.is_public));
  }, [bundle, editorMode, isOwner]);

  const visiblePhotos = useMemo(() => {
    if (!bundle) return [];
    return bundle.project_photos.filter((p) => (editorMode && isOwner ? true : p.is_public));
  }, [bundle, editorMode, isOwner]);

  const visiblePubs = useMemo(() => {
    if (!bundle) return [];
    return bundle.publications_patents.filter((p) =>
      editorMode && isOwner ? true : p.is_public
    );
  }, [bundle, editorMode, isOwner]);

  const visibleCreds = useMemo(() => {
    if (!bundle) return [];
    return bundle.credentials.filter((c) => {
      const canSeePrivate = editorMode && isOwner;
      if (!canSeePrivate && !c.is_public) return false;
      if (!isOwner && c.type === 'english' && isCredentialExpired(c)) return false;
      return true;
    });
  }, [bundle, editorMode, isOwner]);

  const visibleGoals = useMemo(() => {
    if (!bundle) return [];
    return bundle.goals.filter((g) => (editorMode && isOwner ? true : g.is_public));
  }, [bundle, editorMode, isOwner]);

  const skillUsageMap = useMemo(
    () => computeSkillUsageMap(visibleProjects),
    [visibleProjects]
  );

  const topCoreSkills = useMemo(() => {
    return [...(bundle?.skills || [])]
      .sort((a, b) => {
        if (b.level !== a.level) return b.level - a.level;
        return (skillUsageMap[b.id] || 0) - (skillUsageMap[a.id] || 0);
      })
      .slice(0, 5);
  }, [bundle, skillUsageMap]);

  const primaryEnglish = useMemo(() => {
    return (
      visibleCreds.find((c) => c.type === 'english' && !isCredentialExpired(c)) || null
    );
  }, [visibleCreds]);

  const patentCount = useMemo(
    () => visiblePubs.filter((p) => getPubCategory(p) === 'patent').length,
    [visiblePubs]
  );
  const paperCount = useMemo(
    () => visiblePubs.filter((p) => getPubCategory(p) === 'paper').length,
    [visiblePubs]
  );
  const conferenceCount = useMemo(
    () => visiblePubs.filter((p) => getPubCategory(p) === 'conference').length,
    [visiblePubs]
  );
  const certCount = useMemo(
    () => visibleCreds.filter((c) => c.type === 'cert').length,
    [visibleCreds]
  );
  const languageCount = useMemo(
    () => visibleCreds.filter((c) => c.type === 'english').length,
    [visibleCreds]
  );

  const latestQuarter = useMemo(
    () => visibleProjects[0]?.quarter || '2026-Q4',
    [visibleProjects]
  );

  const expiringEnglishAlert = useMemo(() => {
    if (!isOwner || !bundle) return [];
    return bundle.credentials.filter(
      (c) => c.type === 'english' && isCredentialExpiringSoon(c)
    );
  }, [isOwner, bundle]);

  const tocItems: TocItem[] = useMemo(() => {
    const items: TocItem[] = [];
    const hasGoals = editorMode || visibleGoals.some((g) => g.status !== 'achieved');
    if (hasGoals) items.push({ id: 'section-goals', label: '예정 목표 로드맵' });
    items.push({ id: 'section-timeline', label: '분기별 프로젝트' });
    if (editorMode || (bundle?.skills.length || 0) > 0) {
      items.push({ id: 'section-skills', label: '가능 SW · 기술' });
    }
    if (editorMode || patentCount > 0) {
      items.push({ id: 'section-patents', label: '특허' });
    }
    if (editorMode || certCount > 0) {
      items.push({ id: 'section-certs', label: '자격증' });
    }
    if (editorMode || paperCount > 0) {
      items.push({ id: 'section-papers', label: '논문' });
    }
    if (editorMode || conferenceCount > 0) {
      items.push({ id: 'section-conferences', label: '학술대회' });
    }
    if (editorMode || languageCount > 0) {
      items.push({ id: 'section-languages', label: '어학 성적' });
    }
    if (editorMode || (bundle?.blog_posts.length || 0) > 0) {
      items.push({ id: 'section-blog', label: '기술 블로그' });
    }
    return items;
  }, [
    editorMode,
    visibleGoals,
    patentCount,
    certCount,
    paperCount,
    conferenceCount,
    languageCount,
    bundle,
  ]);

  // Scroll-Spy observer
  useEffect(() => {
    if (loading) return;
    const elements = tocItems
      .map((t) => document.getElementById(t.id))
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
  }, [loading, tocItems]);

  const updateFilter = useCallback(
    (nextQuarter: string, nextSkill: string) => {
      const params = new URLSearchParams();
      if (nextQuarter) params.set('q', nextQuarter);
      if (nextSkill) params.set('skill', nextSkill);
      if (editorMode && isOwner) params.set('edit', '1');
      const qs = params.toString();
      router.replace(qs ? `/?${qs}` : '/', { scroll: false });
    },
    [router, editorMode, isOwner]
  );

  const handleSaveProfile = async (next: Omit<Profile, 'updated_at'>) => {
    await saveProfile(next);
    await loadData();
  };

  const handleSaveTheme = async (theme: ThemeConfig) => {
    await saveThemeConfig(bundle?.profile || DEFAULT_PROFILE, theme);
    await loadData();
  };

  const handlePromoteGoal = async (goal: Goal) => {
    try {
      const res = await promoteGoalToArchive(goal);
      showNotice(
        `"${goal.title}" 목표를 달성 처리하고 아카이브(${res.targetCollection})로 이관했습니다.`
      );
      await loadData();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '목표 이관 실패', true);
    }
  };

  const handleSeedSample = async () => {
    if (
      !confirm(
        'HVAC 엔지니어 초기 시드 데이터(프로필, 4분기 프로젝트+고과 KPI, 11개 SW, 특허·논문·학술대회 5건, 자격·어학 5건, 목표 2건, 블로그 2건)를 생성할까요?'
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await seedSampleData();
      showNotice('HVAC 엔지니어 4분기 샘플 데이터를 채웠습니다.');
      await loadData();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '샘플 채우기 실패', true);
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    if (!bundle) return;
    const payload: FullBackupPayload = {
      exported_at: new Date().toISOString(),
      version: '2.0',
      profile: bundle.profile,
      projects: bundle.projects,
      project_photos: bundle.project_photos,
      project_reviews: Object.values(bundle.reviews),
      skills: bundle.skills,
      publications_patents: bundle.publications_patents,
      credentials: bundle.credentials,
      goals: bundle.goals,
      blog_posts: bundle.blog_posts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hvac-cv-backup-${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('전체 경력·고과 JSON 백업 파일을 다운로드했습니다.');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] lg:flex lg:items-start">
      {/* Left Fixed Deep Slate Teal Sidebar */}
      <Sidebar
        profile={profile}
        primaryEnglish={primaryEnglish}
        paperCount={paperCount}
        conferenceCount={conferenceCount}
        patentCount={patentCount}
        topCoreSkills={topCoreSkills}
        selectedSkill={selectedSkill}
        onSelectSkill={(sk) => updateFilter(selectedQuarter, sk)}
        tocItems={tocItems}
        activeSection={activeSection}
        isOwner={isOwner}
        editorMode={editorMode}
        onToggleEditorMode={() => setEditorMode((v) => !v)}
        onSaveProfile={handleSaveProfile}
        onSignOut={signOutOwner}
        onNotify={showNotice}
      />

      {/* Right Main Area */}
      <main className="flex-1 min-w-0">
        {/* Blueprint Dot-Grid Hero */}
        <HeroSection
          profile={profile}
          latestQuarter={latestQuarter}
          projectCount={visibleProjects.length}
          pubPatentCount={visiblePubs.length}
          primaryEnglish={primaryEnglish}
          isOwner={isOwner}
          editorMode={editorMode}
          onSaveProfile={handleSaveProfile}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenReviewExport={() => setReviewExportOpen(true)}
          onSeedSample={handleSeedSample}
          onExportJson={handleExportJson}
          busy={busy}
          onNotify={showNotice}
        />

        {/* Body Content */}
        <div className="max-w-4xl px-5 sm:px-9 lg:px-12 py-8 space-y-12">
          {/* Owner Editor Mode Status Strip */}
          {isOwner && editorMode && (
            <div
              className="no-print px-4 py-3 rounded-[10px] border-l-4 flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--review-bg)',
                borderColor: 'var(--review-border)',
                color: 'var(--review-text)',
              }}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  <strong>편집자 · 고과 모드 ON</strong> — 화면 위 모든 항목을 바로 추가·수정·삭제하고 사진 첨부 및 디자인 설정을 변경할 수 있습니다.
                </span>
              </span>
            </div>
          )}

          {/* Owner English < 90d Expiry Alert */}
          {isOwner && editorMode && expiringEnglishAlert.length > 0 && (
            <div className="no-print px-4 py-2.5 rounded-[10px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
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
          )}

          {/* Toast/Notice Banner */}
          {notice && (
            <div
              role="status"
              className={`no-print px-4 py-2.5 rounded-[10px] border text-xs flex items-center justify-between gap-3 ${
                notice.isError
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : 'bg-white border-[var(--accent)] text-[var(--accent-text)]'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="font-mono font-bold cursor-pointer"
              >
                닫기
              </button>
            </div>
          )}

          {loading && (
            <div className="py-16 text-center mono-scaled text-[var(--text-muted)]">
              경력 데이터를 불러오는 중...
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="p-4 rounded-[10px] bg-red-50 border border-red-300 text-red-900 text-xs font-mono whitespace-pre-wrap"
            >
              {loadError}
            </div>
          )}

          {!loading && bundle && (
            <>
              {/* Linear Timeline Axis (Goals + Quarterly Projects) */}
              <div className="relative pl-6 sm:pl-8 border-l-2 border-[var(--border-color)] space-y-10">
                <GoalsSection
                  goals={visibleGoals}
                  isOwner={isOwner}
                  editorMode={editorMode}
                  onSaveGoal={async (input) => {
                    await saveGoal(input);
                    await loadData();
                  }}
                  onDeleteGoal={async (id) => {
                    await deleteGoal(id);
                    showNotice('예정 목표를 삭제했습니다.');
                    await loadData();
                  }}
                  onPromoteGoal={handlePromoteGoal}
                  onNotify={showNotice}
                />

                <TimelineSection
                  projects={visibleProjects}
                  projectPhotos={visiblePhotos}
                  reviews={bundle.reviews}
                  skills={bundle.skills}
                  publicationsPatents={visiblePubs}
                  credentials={visibleCreds}
                  blogPosts={bundle.blog_posts}
                  selectedQuarter={selectedQuarter}
                  selectedSkill={selectedSkill}
                  onUpdateFilter={updateFilter}
                  isOwner={isOwner}
                  editorMode={editorMode}
                  onSaveProjectWithReview={async (proj, rev) => {
                    await saveProjectWithReview(proj, rev);
                    await loadData();
                  }}
                  onSaveReviewOnly={async (projectId, rev) => {
                    await saveProjectReviewOnly(projectId, rev);
                    await loadData();
                  }}
                  onDeleteProject={async (projectId, photoIds) => {
                    await deleteProjectWithReview(projectId, photoIds);
                    showNotice('프로젝트를 삭제했습니다.');
                    await loadData();
                  }}
                  onAddProjectPhoto={async (input) => {
                    await addProjectPhoto(input);
                    await loadData();
                  }}
                  onDeleteProjectPhoto={async (photoId) => {
                    await deleteProjectPhoto(photoId);
                    showNotice('첨부 사진을 삭제했습니다.');
                    await loadData();
                  }}
                  onOpenLightbox={(photos, index) => setLightbox({ photos, index })}
                  onOpenReviewExport={() => setReviewExportOpen(true)}
                  onNotify={showNotice}
                />
              </div>

              {/* Bottom Static Archive Sections */}
              <div className="pt-8 border-t border-[var(--border-color)] space-y-12">
                <SkillsMatrix
                  skills={bundle.skills}
                  skillUsageMap={skillUsageMap}
                  selectedSkill={selectedSkill}
                  onSelectSkill={(sk) => updateFilter(selectedQuarter, sk)}
                  isOwner={isOwner}
                  editorMode={editorMode}
                  onSaveSkill={async (input) => {
                    await saveSkill(input);
                    await loadData();
                  }}
                  onDeleteSkill={async (id) => {
                    await deleteSkill(id);
                    showNotice('SW 항목을 삭제했습니다.');
                    await loadData();
                  }}
                  onNotify={showNotice}
                />

                <ArchiveSections
                  publicationsPatents={visiblePubs}
                  credentials={visibleCreds}
                  blogPosts={bundle.blog_posts}
                  projects={visibleProjects}
                  isOwner={isOwner}
                  editorMode={editorMode}
                  getIdToken={async () => (user ? user.getIdToken() : null)}
                  onSavePub={async (input) => {
                    await savePublicationPatent(input);
                    await loadData();
                  }}
                  onDeletePub={async (id) => {
                    await deletePublicationPatent(id);
                    showNotice('특허/논문/학술대회 항목을 삭제했습니다.');
                    await loadData();
                  }}
                  onSaveCred={async (input) => {
                    await saveCredential(input);
                    await loadData();
                  }}
                  onDeleteCred={async (id) => {
                    await deleteCredential(id);
                    showNotice('자격증/어학 항목을 삭제했습니다.');
                    await loadData();
                  }}
                  onSaveBlog={async (input) => {
                    await saveBlogPost(input);
                    await loadData();
                  }}
                  onDeleteBlog={async (id) => {
                    await deleteBlogPost(id);
                    showNotice('기술 블로그 글을 삭제했습니다.');
                    await loadData();
                  }}
                  onNotify={showNotice}
                />
              </div>
            </>
          )}

          {/* Clean Footer */}
          <footer className="pt-6 border-t border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2 mono-scaled text-[var(--text-muted)]">
            <span>
              {profile.name} · {profile.role}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488]" />
              {profile.location || 'Seoul, South Korea'}
            </span>
          </footer>
        </div>
      </main>

      {/* Owner-Only Overlays */}
      {isOwner && (
        <>
          <SettingsDrawer
            open={settingsOpen}
            savedTheme={profile.theme_config || DEFAULT_THEME_CONFIG}
            onClose={() => setSettingsOpen(false)}
            onSaveTheme={handleSaveTheme}
            onNotify={showNotice}
          />
          <ReviewExportModal
            open={reviewExportOpen}
            bundle={bundle}
            onClose={() => setReviewExportOpen(false)}
          />
        </>
      )}

      {/* Photo Lightbox */}
      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          onChangeIndex={(next) => setLightbox((prev) => (prev ? { ...prev, index: next } : null))}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
