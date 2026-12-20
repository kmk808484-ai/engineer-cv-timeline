'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  ClipboardList,
  Database,
  Download,
  Edit3,
  Lock,
  LogOut,
  Palette,
  Printer,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Sidebar } from '@/components/Sidebar';
import { GoalsSection } from '@/components/GoalsSection';
import { TimelineSection } from '@/components/TimelineSection';
import { ArchiveSections } from '@/components/ArchiveSections';
import { SettingsDrawer } from '@/components/SettingsDrawer';
import { ReviewExportModal } from '@/components/ReviewExportModal';
import { PhotoLightbox } from '@/components/PhotoLightbox';
import {
  CvDiamondDivider,
  CvNameAccentBar,
  CvSheetSkeleton,
  CvWaveFooter,
  formatLoadErrorMessage,
} from '@/components/CvPrimitives';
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
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewExportOpen, setReviewExportOpen] = useState(false);
  const [cvUrl, setCvUrl] = useState('https://engineer-cv-timeline.cloud.run/');
  const [lightbox, setLightbox] = useState<{
    photos: ProjectPhoto[];
    index: number;
  } | null>(null);

  // Inline header profile editor (owner + editor mode)
  const [editingHeader, setEditingHeader] = useState(false);
  const [savingHeader, setSavingHeader] = useState(false);
  const [headerForm, setHeaderForm] = useState({
    name: '',
    role: '',
    headline: '',
    bio: '',
    years_exp: '',
    email: '',
    location: '',
    github_url: '',
    blog_url: '',
  });

  const selectedQuarter = searchParams.get('q') || '';
  const selectedSkill = searchParams.get('skill') || '';

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setCvUrl(`${window.location.origin}/`);
    }
  }, []);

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
      setEditingHeader(false);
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

  const activeLanguageCreds = useMemo(() => {
    return visibleCreds.filter(
      (c) => c.type === 'english' && (editorMode || !isCredentialExpired(c))
    );
  }, [visibleCreds, editorMode]);

  const visibleGoals = useMemo(() => {
    if (!bundle) return [];
    return bundle.goals.filter((g) => (editorMode && isOwner ? true : g.is_public));
  }, [bundle, editorMode, isOwner]);

  const skillUsageMap = useMemo(
    () => computeSkillUsageMap(visibleProjects),
    [visibleProjects]
  );

  const expiringEnglishAlert = useMemo(() => {
    if (!isOwner || !bundle) return [];
    return bundle.credentials.filter(
      (c) => c.type === 'english' && isCredentialExpiringSoon(c)
    );
  }, [isOwner, bundle]);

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

  const openHeaderEdit = () => {
    setHeaderForm({
      name: profile.name,
      role: profile.role,
      headline: profile.headline,
      bio: profile.bio,
      years_exp: profile.years_exp,
      email: profile.email,
      location: profile.location,
      github_url: profile.github_url,
      blog_url: profile.blog_url,
    });
    setEditingHeader(true);
  };

  const handleSaveHeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!headerForm.name.trim() || !headerForm.role.trim() || !headerForm.headline.trim()) {
      showNotice('성명, 직함, 핵심 요약문은 필수 입력 항목입니다.', true);
      return;
    }
    setSavingHeader(true);
    try {
      await handleSaveProfile({
        ...profile,
        name: headerForm.name.trim(),
        role: headerForm.role.trim(),
        headline: headerForm.headline.trim(),
        bio: headerForm.bio.trim(),
        years_exp: headerForm.years_exp.trim(),
        email: headerForm.email.trim(),
        location: headerForm.location.trim(),
        github_url: headerForm.github_url.trim(),
        blog_url: headerForm.blog_url.trim(),
      });
      setEditingHeader(false);
      showNotice('프로필 및 기본 정보를 저장했습니다.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '프로필 저장 실패', true);
    } finally {
      setSavingHeader(false);
    }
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
        'HVAC 엔지니어 초기 시드 데이터(프로필, 4분기 프로젝트+고과 KPI, 11개 SW, 논문·특허 4건, 자격·어학 5건, 목표 2건, 블로그 2건)를 생성할까요?'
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

  // Render 2-column A4 skeleton immediately while loading to avoid CLS
  if (loading && !bundle) {
    return <CvSheetSkeleton />;
  }

  return (
    <div className="cv-page-shell">
      {/* Compact Floating Action Toolbar (Public visitors see ONLY A4 PDF 저장 button) */}
      <div className="cv-floating-toolbar no-print" role="toolbar" aria-label="문서 도구">
        {isOwner && (
          <button
            type="button"
            onClick={() => setEditorMode((v) => !v)}
            className={`cv-tool-btn ${editorMode ? 'cv-tool-btn--primary' : ''}`}
          >
            <Lock size={13} aria-hidden="true" />
            <span>{editorMode ? '편집·고과 ON' : '편집 모드'}</span>
          </button>
        )}

        {isOwner && editorMode && (
          <>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="cv-tool-btn"
              title="폰트 및 디자인 설정"
            >
              <Palette size={13} aria-hidden="true" />
              <span className="hidden sm:inline">디자인</span>
            </button>
            <button
              type="button"
              onClick={() => setReviewExportOpen(true)}
              className="cv-tool-btn"
              title="기간별 고과 마크다운 집계"
            >
              <ClipboardList size={13} aria-hidden="true" />
              <span className="hidden sm:inline">고과</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSeedSample}
              className="cv-tool-btn disabled:opacity-50"
              title="HVAC 샘플 데이터 채우기"
            >
              <Database size={13} aria-hidden="true" />
              <span className="hidden sm:inline">샘플</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="cv-tool-btn"
              title="JSON 백업 다운로드"
            >
              <Download size={13} aria-hidden="true" />
              <span className="hidden sm:inline">백업</span>
            </button>
            <button
              type="button"
              onClick={signOutOwner}
              className="cv-tool-btn"
              title="로그아웃"
            >
              <LogOut size={13} aria-hidden="true" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => window.print()}
          className="cv-tool-btn cv-tool-btn--primary"
          title="A4 세로 PDF로 저장하거나 인쇄합니다"
        >
          <Printer size={13} aria-hidden="true" />
          <span>A4 PDF 저장</span>
        </button>
      </div>

      {/* Toast Notice */}
      {notice && (
        <div
          role="status"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full shadow-lg text-xs font-medium flex items-center gap-3 max-w-[92vw]"
          style={{
            backgroundColor: notice.isError ? '#991B1B' : '#132541',
            color: '#FFFFFF',
          }}
        >
          <span className="truncate">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-white/80 hover:text-white font-bold cursor-pointer shrink-0"
          >
            닫기
          </button>
        </div>
      )}

      {/* Owner Status & Expiry Alert Strips (above A4 sheet, hidden on print) */}
      {(loadError || (isOwner && editorMode && expiringEnglishAlert.length > 0)) && (
        <div className="no-print max-w-[860px] mx-auto mb-3 space-y-2 px-4 sm:px-0">
          {loadError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs"
            >
              {formatLoadErrorMessage(loadError)}
            </div>
          )}
          {isOwner && editorMode && expiringEnglishAlert.length > 0 && (
            <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
              <AlertTriangle size={14} className="text-amber-600 shrink-0" aria-hidden="true" />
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
        </div>
      )}

      {/* Classic 2-Column Navy / Cream / Gold A4 CV Sheet */}
      <div className="cv-sheet">
        {/* Left Cream Sidebar */}
        <Sidebar
          profile={profile}
          skills={bundle?.skills || []}
          skillUsageMap={skillUsageMap}
          languageCredentials={activeLanguageCreds}
          selectedSkill={selectedSkill}
          onSelectSkill={(sk) => updateFilter(selectedQuarter, sk)}
          cvUrl={cvUrl}
          isOwner={isOwner}
          editorMode={editorMode}
          onSaveProfile={handleSaveProfile}
          onSaveSkill={async (input) => {
            await saveSkill(input);
            await loadData();
          }}
          onDeleteSkill={async (id) => {
            await deleteSkill(id);
            showNotice('역량 항목을 삭제했습니다.');
            await loadData();
          }}
          onNotify={showNotice}
        />

        {/* Right White Main Content */}
        <main className="cv-main">
          {/* Header */}
          <header className="cv-header">
            {editingHeader && isOwner && editorMode ? (
              <form
                onSubmit={handleSaveHeader}
                className="no-print bg-[#F9FAFB] border border-[var(--border)] rounded-lg p-4 space-y-2.5 text-xs"
              >
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-[var(--navy)] mb-0.5">
                      성명 *
                    </label>
                    <input
                      required
                      value={headerForm.name}
                      onChange={(e) => setHeaderForm((f) => ({ ...f, name: e.target.value }))}
                      className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--navy)] mb-0.5">
                      직함 *
                    </label>
                    <input
                      required
                      value={headerForm.role}
                      onChange={(e) => setHeaderForm((f) => ({ ...f, role: e.target.value }))}
                      className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--navy)] mb-0.5">
                    핵심 요약문 (헤더 2~3줄) *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={headerForm.headline}
                    onChange={(e) => setHeaderForm((f) => ({ ...f, headline: e.target.value }))}
                    className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--navy)] mb-0.5">
                    커리어 목표 (Career Objective)
                  </label>
                  <textarea
                    rows={2}
                    value={headerForm.bio}
                    onChange={(e) => setHeaderForm((f) => ({ ...f, bio: e.target.value }))}
                    className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold text-[var(--navy)] mb-0.5">
                      총 경력
                    </label>
                    <input
                      value={headerForm.years_exp}
                      onChange={(e) =>
                        setHeaderForm((f) => ({ ...f, years_exp: e.target.value }))
                      }
                      placeholder="7년+"
                      className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--navy)] mb-0.5">
                      이메일
                    </label>
                    <input
                      type="email"
                      value={headerForm.email}
                      onChange={(e) => setHeaderForm((f) => ({ ...f, email: e.target.value }))}
                      className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--navy)] mb-0.5">
                      거주지
                    </label>
                    <input
                      value={headerForm.location}
                      onChange={(e) =>
                        setHeaderForm((f) => ({ ...f, location: e.target.value }))
                      }
                      className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-[var(--navy)] mb-0.5">
                      GitHub / LinkedIn URL
                    </label>
                    <input
                      type="url"
                      value={headerForm.github_url}
                      onChange={(e) =>
                        setHeaderForm((f) => ({ ...f, github_url: e.target.value }))
                      }
                      placeholder="https://..."
                      className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--navy)] mb-0.5">
                      포트폴리오 / 블로그 URL
                    </label>
                    <input
                      type="url"
                      value={headerForm.blog_url}
                      onChange={(e) =>
                        setHeaderForm((f) => ({ ...f, blog_url: e.target.value }))
                      }
                      placeholder="https://..."
                      className="w-full border border-[var(--border)] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingHeader(false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[var(--border)] bg-white text-[var(--text-muted)] cursor-pointer"
                  >
                    <X size={12} aria-hidden="true" />
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={savingHeader}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded bg-[var(--navy)] text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Check size={12} aria-hidden="true" />
                    저장
                  </button>
                </div>
              </form>
            ) : (
              <div className="relative group">
                <div className="flex items-start justify-between gap-3">
                  <h1 className="cv-name">{profile.name}</h1>
                  {isOwner && editorMode && (
                    <button
                      type="button"
                      onClick={openHeaderEdit}
                      className="no-print shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border)] bg-white text-[11px] font-semibold text-[var(--navy)] hover:border-[var(--navy)] cursor-pointer"
                    >
                      <Edit3 size={11} aria-hidden="true" />
                      프로필 수정
                    </button>
                  )}
                </div>
                <CvNameAccentBar />
                <p className="cv-role">{profile.role}</p>
                {profile.headline && (
                  <p className="cv-header-summary">{profile.headline}</p>
                )}
              </div>
            )}
            <CvDiamondDivider />
          </header>

          {/* CAREER OBJECTIVE */}
          {(profile.bio || (isOwner && editorMode) || visibleGoals.some((g) => g.status !== 'achieved')) && (
            <section
              id="section-objective"
              className="cv-main-section"
              aria-labelledby="heading-career-objective"
            >
              <div className="cv-main-section-head">
                <div className="cv-main-heading-group">
                  <span className="cv-main-icon-badge" aria-hidden="true">
                    <User size={16} strokeWidth={1.9} />
                  </span>
                  <h2 id="heading-career-objective" className="cv-main-heading">
                    Career Objective
                    <span className="cv-main-heading-ko">· 커리어 목표</span>
                  </h2>
                </div>
              </div>
              <div className="cv-section-body">
                {profile.bio && <p className="cv-body-text">{profile.bio}</p>}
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
              </div>
            </section>
          )}

          {/* WORK EXPERIENCE (Quarterly Timeline) */}
          <TimelineSection
            projects={visibleProjects}
            projectPhotos={visiblePhotos}
            reviews={bundle?.reviews || {}}
            skills={bundle?.skills || []}
            publicationsPatents={visiblePubs}
            credentials={visibleCreds}
            blogPosts={bundle?.blog_posts || []}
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

          {/* EDUCATION, CERTIFICATIONS, ADDITIONAL INFORMATION */}
          <ArchiveSections
            profile={profile}
            skills={bundle?.skills || []}
            publicationsPatents={visiblePubs}
            credentials={visibleCreds}
            blogPosts={bundle?.blog_posts || []}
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
              showNotice('학술·연구 항목을 삭제했습니다.');
              await loadData();
            }}
            onSaveCred={async (input) => {
              await saveCredential(input);
              await loadData();
            }}
            onDeleteCred={async (id) => {
              await deleteCredential(id);
              showNotice('자격·어학 항목을 삭제했습니다.');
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
        </main>

        {/* Bottom Curved Navy Wave Footer */}
        <CvWaveFooter />
      </div>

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
