'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ClipboardList,
  Edit3,
  ExternalLink,
  ImagePlus,
  Lock,
  Plus,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  compareQuartersDesc,
  dateToQuarter,
  formatQuarterDisplay,
  getCurrentQuarter,
  getPubCategory,
  getPubCategoryLabel,
} from '@/lib/cv-utils';
import { compressImageToDataUrl } from '@/lib/theme';
import type {
  BlogPost,
  Credential,
  Project,
  ProjectPhoto,
  ProjectReview,
  ProjectStatus,
  PublicationPatent,
  Skill,
} from '@/types/cv';

interface TimelineSectionProps {
  projects: Project[];
  projectPhotos: ProjectPhoto[];
  reviews: Record<string, ProjectReview>;
  skills: Skill[];
  publicationsPatents: PublicationPatent[];
  credentials: Credential[];
  blogPosts: BlogPost[];
  selectedQuarter: string;
  selectedSkill: string;
  onUpdateFilter: (quarter: string, skill: string) => void;
  isOwner: boolean;
  editorMode: boolean;
  onSaveProjectWithReview: (
    project: Omit<Project, 'id' | 'created_at' | 'updated_at'> & {
      id?: string;
      created_at?: string;
    },
    review: Omit<ProjectReview, 'project_id' | 'updated_at'> | null
  ) => Promise<void>;
  onSaveReviewOnly: (
    projectId: string,
    review: Omit<ProjectReview, 'project_id' | 'updated_at'>
  ) => Promise<void>;
  onDeleteProject: (projectId: string, photoIds: string[]) => Promise<void>;
  onAddProjectPhoto: (input: {
    project_id: string;
    data_url: string;
    caption: string;
    is_public: boolean;
  }) => Promise<void>;
  onDeleteProjectPhoto: (photoId: string) => Promise<void>;
  onOpenLightbox: (photos: ProjectPhoto[], index: number) => void;
  onOpenReviewExport: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function TimelineSection({
  projects,
  projectPhotos,
  reviews,
  skills,
  publicationsPatents,
  credentials,
  blogPosts,
  selectedQuarter,
  selectedSkill,
  onUpdateFilter,
  isOwner,
  editorMode,
  onSaveProjectWithReview,
  onSaveReviewOnly,
  onDeleteProject,
  onAddProjectPhoto,
  onDeleteProjectPhoto,
  onOpenLightbox,
  onOpenReviewExport,
  onNotify,
}: TimelineSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'public' | 'review'>('public');
  const [editingId, setEditingId] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [title, setTitle] = useState('');
  const [quarter, setQuarter] = useState(getCurrentQuarter());
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [role, setRole] = useState('');
  const [summary, setSummary] = useState('');
  const [impact, setImpact] = useState('');
  const [skillIds, setSkillIds] = useState<string[]>([]);
  const [isPublic, setIsPublic] = useState(true);
  const [kpiTarget, setKpiTarget] = useState('');
  const [kpiActual, setKpiActual] = useState('');
  const [contribution, setContribution] = useState(70);
  const [troubleshooting, setTroubleshooting] = useState('');
  const [managerNote, setManagerNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Inline confidential review editing directly inside a project card
  const [inlineRevProjectId, setInlineRevProjectId] = useState<string | null>(null);
  const [inlineRevForm, setInlineRevForm] = useState({
    kpi_target: '',
    kpi_actual: '',
    contribution_pct: 70,
    troubleshooting: '',
    manager_note: '',
  });

  // Photo uploading state
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTargetProject, setUploadTargetProject] = useState<Project | null>(null);
  const [uploadingPhotoFor, setUploadingPhotoFor] = useState<string | null>(null);

  const skillById = useMemo(
    () => new Map<string, Skill>(skills.map((s) => [s.id, s])),
    [skills]
  );

  const photosByProjectId = useMemo(() => {
    const map: Record<string, ProjectPhoto[]> = {};
    for (const ph of projectPhotos) {
      map[ph.project_id] = map[ph.project_id] || [];
      map[ph.project_id].push(ph);
    }
    return map;
  }, [projectPhotos]);

  const blogsByProjectId = useMemo(() => {
    const map: Record<string, BlogPost[]> = {};
    for (const post of blogPosts) {
      if (post.project_id) {
        map[post.project_id] = map[post.project_id] || [];
        map[post.project_id].push(post);
      }
    }
    return map;
  }, [blogPosts]);

  const availableQuarters = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) {
      if (p.quarter) set.add(p.quarter);
    }
    return Array.from(set).sort(compareQuartersDesc);
  }, [projects]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (selectedQuarter && p.quarter !== selectedQuarter) return false;
      if (selectedSkill) {
        const names = (p.skill_ids || [])
          .map((id) => skillById.get(id)?.name?.toLowerCase())
          .filter(Boolean);
        if (!names.includes(selectedSkill.toLowerCase())) return false;
      }
      return true;
    });
  }, [projects, selectedQuarter, selectedSkill, skillById]);

  const timelineGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        quarter: string;
        projects: Project[];
        milestones: { id: string; label: string }[];
      }
    >();

    for (const p of filteredProjects) {
      if (!groups.has(p.quarter)) {
        groups.set(p.quarter, { quarter: p.quarter, projects: [], milestones: [] });
      }
      groups.get(p.quarter)!.projects.push(p);
    }

    for (const pub of publicationsPatents) {
      const q = dateToQuarter(pub.published_at);
      if (q && groups.has(q)) {
        groups.get(q)!.milestones.push({
          id: `pub-${pub.id}`,
          label: `${getPubCategoryLabel(getPubCategory(pub))} · ${pub.title}`,
        });
      }
    }
    for (const cred of credentials) {
      const q = dateToQuarter(cred.acquired_at);
      if (q && groups.has(q)) {
        groups.get(q)!.milestones.push({
          id: `cred-${cred.id}`,
          label: `${cred.name} (${cred.score_or_grade})`,
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) =>
      compareQuartersDesc(a.quarter, b.quarter)
    );
  }, [filteredProjects, publicationsPatents, credentials]);

  const openAddModal = () => {
    setEditingId('');
    setCreatedAt('');
    setTitle('');
    setQuarter(getCurrentQuarter());
    setStatus('active');
    setRole('');
    setSummary('');
    setImpact('');
    setSkillIds([]);
    setIsPublic(true);
    setKpiTarget('');
    setKpiActual('');
    setContribution(70);
    setTroubleshooting('');
    setManagerNote('');
    setModalTab('public');
    setModalOpen(true);
  };

  const openEditModal = (p: Project) => {
    const rev = reviews[p.id];
    setEditingId(p.id);
    setCreatedAt(p.created_at);
    setTitle(p.title);
    setQuarter(p.quarter);
    setStatus(p.status);
    setRole(p.role);
    setSummary(p.summary_public);
    setImpact(p.impact_public);
    setSkillIds(p.skill_ids || []);
    setIsPublic(p.is_public);
    setKpiTarget(rev?.kpi_target || '');
    setKpiActual(rev?.kpi_actual || '');
    setContribution(rev?.contribution_pct ?? 70);
    setTroubleshooting(rev?.troubleshooting || '');
    setManagerNote(rev?.manager_note || '');
    setModalTab('public');
    setModalOpen(true);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const normQ = quarter.trim().replace(/\s+/, '-').toUpperCase();
    if (!title.trim() || !/^\d{4}-Q[1-4]$/.test(normQ)) {
      onNotify('프로젝트명과 분기(예: 2026-Q4)를 올바르게 입력해 주세요.', true);
      return;
    }
    setSaving(true);
    try {
      await onSaveProjectWithReview(
        {
          id: editingId || undefined,
          created_at: createdAt || undefined,
          title: title.trim(),
          quarter: normQ,
          status,
          role: role.trim() || 'HVAC 엔지니어',
          summary_public: summary.trim(),
          impact_public: impact.trim(),
          skill_ids: skillIds,
          is_public: isPublic,
        },
        {
          kpi_target: kpiTarget.trim(),
          kpi_actual: kpiActual.trim(),
          contribution_pct: contribution,
          troubleshooting: troubleshooting.trim(),
          manager_note: managerNote.trim(),
        }
      );
      setModalOpen(false);
      onNotify('프로젝트와 고과 정보를 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const startInlineReviewEdit = (projectId: string) => {
    const existing = reviews[projectId];
    setInlineRevForm({
      kpi_target: existing?.kpi_target || '',
      kpi_actual: existing?.kpi_actual || '',
      contribution_pct: existing?.contribution_pct ?? 70,
      troubleshooting: existing?.troubleshooting || '',
      manager_note: existing?.manager_note || '',
    });
    setInlineRevProjectId(projectId);
  };

  const handleSaveInlineReview = async (projectId: string) => {
    setSaving(true);
    try {
      await onSaveReviewOnly(projectId, inlineRevForm);
      setInlineRevProjectId(null);
      onNotify('비공개 고과 KPI를 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '고과 저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const triggerPhotoUpload = (project: Project) => {
    setUploadTargetProject(project);
    photoInputRef.current?.click();
  };

  const handlePhotoFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!uploadTargetProject || files.length === 0) return;

    setUploadingPhotoFor(uploadTargetProject.id);
    try {
      let uploadedCount = 0;
      for (const file of files.slice(0, 6)) {
        const dataUrl = await compressImageToDataUrl(file, 1400, 1050, 0.82);
        const caption = file.name.replace(/\.[^.]+$/, '');
        await onAddProjectPhoto({
          project_id: uploadTargetProject.id,
          data_url: dataUrl,
          caption,
          is_public: uploadTargetProject.is_public,
        });
        uploadedCount += 1;
      }
      onNotify(`사진 ${uploadedCount}장을 프로젝트에 첨부했습니다.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '사진 업로드 실패', true);
    } finally {
      setUploadingPhotoFor(null);
      setUploadTargetProject(null);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  return (
    <section id="section-timeline" className="scroll-mt-24 space-y-6">
      {/* Hidden shared multi-file photo input */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={handlePhotoFilesSelected}
        className="hidden"
      />

      {/* Section Title + Add Project */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="heading-scaled-lg font-bold text-[var(--text-primary)] tracking-tight">
            분기별 프로젝트 타임라인
          </h2>
          <span className="mono-scaled text-[var(--text-muted)] tabular-nums">
            {filteredProjects.length}건
          </span>
        </div>

        {isOwner && editorMode && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-white hover:bg-[var(--accent-text)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            프로젝트 추가
          </button>
        )}
      </div>

      {/* Borderless Pill Filter Bar (NO outer rectangular card box) */}
      {(availableQuarters.length > 0 || selectedSkill) && (
        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateFilter('', selectedSkill)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: !selectedQuarter ? 'var(--bg-pill-active)' : 'var(--bg-pill)',
              color: !selectedQuarter ? 'var(--text-pill-active)' : 'var(--text-secondary)',
            }}
          >
            전체 분기
          </button>

          {availableQuarters.map((q) => {
            const active = selectedQuarter === q;
            return (
              <button
                key={q}
                type="button"
                onClick={() => onUpdateFilter(active ? '' : q, selectedSkill)}
                className="px-3.5 py-1.5 rounded-full mono-scaled font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-pill-active)' : 'var(--bg-pill)',
                  color: active ? 'var(--text-pill-active)' : 'var(--text-secondary)',
                }}
              >
                {formatQuarterDisplay(q)}
              </button>
            );
          })}

          {selectedSkill && (
            <button
              type="button"
              onClick={() => onUpdateFilter(selectedQuarter, '')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#13294B] text-white cursor-pointer"
            >
              <span>SW: {selectedSkill}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Timeline Groups */}
      {timelineGroups.length === 0 ? (
        editorMode || selectedQuarter || selectedSkill ? (
          <div className="bg-white border border-[var(--border-color)] rounded-[10px] p-6 text-sm text-[var(--text-muted)]">
            {selectedQuarter || selectedSkill
              ? '선택한 필터 조건에 해당하는 프로젝트가 없습니다.'
              : '등록된 프로젝트가 없습니다. 우측 상단 [+ 프로젝트 추가] 또는 히어로의 [HVAC 샘플 채우기]로 시작해 보세요.'}
          </div>
        ) : null
      ) : (
        <div className="space-y-9">
          {timelineGroups.map((group, groupIdx) => {
            const isLatest = groupIdx === 0;
            return (
              <div key={group.quarter} className="relative space-y-4">
                {/* Circular Timeline Dot */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[33px] sm:-left-[41px] top-1.5 w-3.5 h-3.5 rounded-full ${
                    isLatest
                      ? 'bg-[#2563EB] ring-4 ring-[#2563EB]/15'
                      : 'bg-[#94A3B8]'
                  }`}
                />

                {/* Quarter Heading + Same-Quarter Milestone Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="mono-scaled text-base font-bold text-[var(--text-primary)] tracking-tight">
                    {formatQuarterDisplay(group.quarter)}
                  </h3>
                  {group.milestones.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F0FDFA] text-[#0F766E] border border-[#0D9488]/30"
                    >
                      <Award className="w-3 h-3 shrink-0" />
                      <span className="truncate max-w-[260px]">{m.label}</span>
                    </span>
                  ))}
                </div>

                {/* Project Cards */}
                <div className="space-y-4">
                  {group.projects.map((project) => {
                    const review = reviews[project.id];
                    const photos = photosByProjectId[project.id] || [];
                    const linkedBlogs = blogsByProjectId[project.id] || [];
                    const isEditingInlineRev = inlineRevProjectId === project.id;

                    return (
                      <article
                        key={project.id}
                        className="bg-white border border-[var(--border-color)] rounded-[10px] p-5 shadow-2xs transition-colors"
                      >
                        {/* Header Row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                  project.status === 'active'
                                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                    : 'bg-[var(--bg-pill)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {project.status === 'active' ? '진행 중' : '완료'}
                              </span>
                              {!project.is_public && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-100 text-amber-800">
                                  비공개
                                </span>
                              )}
                              <span className="text-xs font-medium text-[var(--text-muted)]">
                                {project.role}
                              </span>
                            </div>

                            <h4 className="heading-scaled-md font-bold text-[var(--text-primary)] leading-snug">
                              {project.title}
                            </h4>
                          </div>

                          {isOwner && editorMode && (
                            <div className="no-print flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={uploadingPhotoFor === project.id}
                                onClick={() => triggerPhotoUpload(project)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-[var(--bg-pill)] text-[var(--accent-text)] hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                                title="CFD·설비·도면 사진 첨부"
                              >
                                <ImagePlus className="w-3.5 h-3.5" />
                                {uploadingPhotoFor === project.id ? '업로드...' : '사진 첨부'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(project)}
                                className="p-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--accent)] cursor-pointer"
                                title="프로젝트 수정"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm('이 프로젝트와 첨부 사진·고과 기록을 삭제할까요?'))
                                    return;
                                  await onDeleteProject(
                                    project.id,
                                    photos.map((ph) => ph.id)
                                  );
                                }}
                                className="p-1.5 rounded-md border border-[var(--border-color)] text-red-600 hover:border-red-400 cursor-pointer"
                                title="프로젝트 삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Summary & Impact */}
                        <p className="mt-3 text-[var(--text-secondary)] leading-relaxed">
                          {project.summary_public}
                        </p>
                        {project.impact_public && (
                          <div className="mt-3 px-3.5 py-2.5 rounded-lg bg-[var(--bg-page)] border-l-3 border-[var(--accent)] text-sm text-[var(--text-primary)] font-medium">
                            {project.impact_public}
                          </div>
                        )}

                        {/* Attached CFD / Facility / Drawing Photos Gallery */}
                        {photos.length > 0 && (
                          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {photos.map((ph, idx) => (
                              <div
                                key={ph.id}
                                className="group relative rounded-lg overflow-hidden border border-[var(--border-color)] bg-slate-50"
                              >
                                <button
                                  type="button"
                                  onClick={() => onOpenLightbox(photos, idx)}
                                  className="block w-full text-left cursor-pointer"
                                >
                                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                                    <img
                                      src={ph.data_url}
                                      alt={ph.caption || project.title}
                                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                                    />
                                    <span className="absolute bottom-1.5 right-1.5 p-1 rounded bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                      <ZoomIn className="w-3.5 h-3.5" />
                                    </span>
                                  </div>
                                  {ph.caption && (
                                    <p className="px-2 py-1.5 text-[11px] text-[var(--text-muted)] truncate bg-white">
                                      {ph.caption}
                                    </p>
                                  )}
                                </button>

                                {isOwner && editorMode && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!confirm('이 첨부 사진을 삭제할까요?')) return;
                                      await onDeleteProjectPhoto(ph.id);
                                    }}
                                    title="사진 삭제"
                                    className="no-print absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600/90 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Skill Tags */}
                        {(project.skill_ids || []).length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-1.5">
                            {project.skill_ids.map((sid) => {
                              const sk = skillById.get(sid);
                              if (!sk) return null;
                              const active =
                                selectedSkill.toLowerCase() === sk.name.toLowerCase();
                              return (
                                <button
                                  key={sid}
                                  type="button"
                                  onClick={() =>
                                    onUpdateFilter(selectedQuarter, active ? '' : sk.name)
                                  }
                                  className="px-2.5 py-0.5 rounded-full mono-scaled font-medium transition-colors cursor-pointer"
                                  style={{
                                    backgroundColor: active
                                      ? 'var(--bg-pill-active)'
                                      : 'var(--bg-pill)',
                                    color: active
                                      ? 'var(--text-pill-active)'
                                      : 'var(--text-secondary)',
                                  }}
                                >
                                  {sk.name}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Linked Blog Posts */}
                        {linkedBlogs.length > 0 && (
                          <div className="mt-3.5 pt-3 border-t border-[var(--border-color)] flex flex-wrap items-center gap-2">
                            <span className="mono-scaled text-[var(--text-muted)]">
                              관련 기술 글:
                            </span>
                            {linkedBlogs.map((bp) => (
                              <a
                                key={bp.id}
                                href={bp.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                              >
                                <BookOpen className="w-3.5 h-3.5" />
                                {bp.title}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ))}
                          </div>
                        )}

                        {/* CONFIDENTIAL REVIEW AREA (Owner + Editor/Review Mode ONLY — ZERO DOM for public visitors) */}
                        {isOwner && editorMode && (
                          <div
                            className="no-print mt-4 rounded-r-lg p-4 border-l-4"
                            style={{
                              backgroundColor: 'var(--review-bg)',
                              borderColor: 'var(--review-border)',
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                              <span
                                className="inline-flex items-center gap-1.5 text-xs font-bold"
                                style={{ color: 'var(--review-text)' }}
                              >
                                <Lock className="w-3.5 h-3.5" />
                                사내 고과 비공개 영역 (KPI · 기여도 · 내부 메모)
                              </span>

                              <div className="flex items-center gap-2">
                                {review && !isEditingInlineRev && (
                                  <span
                                    className="mono-scaled font-bold tabular-nums"
                                    style={{ color: 'var(--review-text)' }}
                                  >
                                    기여도 {review.contribution_pct}%
                                  </span>
                                )}
                                {!isEditingInlineRev && (
                                  <button
                                    type="button"
                                    onClick={() => startInlineReviewEdit(project.id)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#0D9488]/40 text-[11px] font-bold text-[#0F766E] hover:bg-teal-50 cursor-pointer"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    {review ? '고과 수정' : '고과 입력'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={onOpenReviewExport}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0D9488] text-[11px] font-bold text-white hover:bg-[#0F766E] cursor-pointer"
                                >
                                  <ClipboardList className="w-3 h-3" />
                                  마크다운
                                </button>
                              </div>
                            </div>

                            {isEditingInlineRev ? (
                              <div className="space-y-2.5 text-xs">
                                <div className="grid sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block font-bold text-[#0F766E] mb-1">
                                      KPI 목표
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={inlineRevForm.kpi_target}
                                      onChange={(e) =>
                                        setInlineRevForm((f) => ({
                                          ...f,
                                          kpi_target: e.target.value,
                                        }))
                                      }
                                      className="w-full rounded border border-[#0D9488]/40 bg-white px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block font-bold text-[#0F766E] mb-1">
                                      KPI 달성 실적
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={inlineRevForm.kpi_actual}
                                      onChange={(e) =>
                                        setInlineRevForm((f) => ({
                                          ...f,
                                          kpi_actual: e.target.value,
                                        }))
                                      }
                                      className="w-full rounded border border-[#0D9488]/40 bg-white px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block font-bold text-[#0F766E] mb-1">
                                    기여도: {inlineRevForm.contribution_pct}%
                                  </label>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={inlineRevForm.contribution_pct}
                                    onChange={(e) =>
                                      setInlineRevForm((f) => ({
                                        ...f,
                                        contribution_pct: Number(e.target.value),
                                      }))
                                    }
                                    className="w-full accent-[#0D9488]"
                                  />
                                </div>
                                <div>
                                  <label className="block font-bold text-[#0F766E] mb-1">
                                    장애 대응 / 기술 난제 해결
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={inlineRevForm.troubleshooting}
                                    onChange={(e) =>
                                      setInlineRevForm((f) => ({
                                        ...f,
                                        troubleshooting: e.target.value,
                                      }))
                                    }
                                    className="w-full rounded border border-[#0D9488]/40 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="block font-bold text-[#0F766E] mb-1">
                                    고과 · 내부 메모
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={inlineRevForm.manager_note}
                                    onChange={(e) =>
                                      setInlineRevForm((f) => ({
                                        ...f,
                                        manager_note: e.target.value,
                                      }))
                                    }
                                    className="w-full rounded border border-[#0D9488]/40 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setInlineRevProjectId(null)}
                                    className="px-3 py-1.5 rounded bg-white border border-[var(--border-color)] text-[var(--text-secondary)] cursor-pointer"
                                  >
                                    취소
                                  </button>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => handleSaveInlineReview(project.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0D9488] text-white font-bold cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    고과 저장
                                  </button>
                                </div>
                              </div>
                            ) : !review ? (
                              <p className="text-xs text-[var(--text-muted)]">
                                아직 등록된 고과 KPI가 없습니다. 우측 상단 <strong>고과 입력</strong> 버튼으로 바로 작성할 수 있습니다.
                              </p>
                            ) : (
                              <div className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                                <div className="w-full h-1.5 rounded-full bg-teal-200/70 overflow-hidden">
                                  <div
                                    className="h-full bg-[#0D9488]"
                                    style={{ width: `${review.contribution_pct}%` }}
                                  />
                                </div>
                                <div className="grid sm:grid-cols-2 gap-3">
                                  <div>
                                    <p className="font-bold text-[#0F766E] mb-0.5">KPI 목표</p>
                                    <p className="leading-relaxed">{review.kpi_target || '-'}</p>
                                  </div>
                                  <div>
                                    <p className="font-bold text-[#0F766E] mb-0.5">KPI 달성 실적</p>
                                    <p className="leading-relaxed font-semibold text-[var(--text-primary)]">
                                      {review.kpi_actual || '-'}
                                    </p>
                                  </div>
                                </div>
                                {review.troubleshooting && (
                                  <div>
                                    <p className="font-bold text-[#0F766E] mb-0.5">
                                      장애 대응 / 기술 난제 해결
                                    </p>
                                    <p className="leading-relaxed">{review.troubleshooting}</p>
                                  </div>
                                )}
                                {review.manager_note && (
                                  <div>
                                    <p className="font-bold text-[#0F766E] mb-0.5">
                                      고과 · 협업 메모
                                    </p>
                                    <p className="leading-relaxed">{review.manager_note}</p>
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
          })}
        </div>
      )}

      {/* Project + Confidential Review Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitModal}
            className="w-full max-w-2xl bg-white rounded-[12px] border border-[var(--border-color)] p-6 space-y-4 shadow-xl text-xs my-8"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-color)]">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {editingId ? '프로젝트 · 고과 수정' : '새 프로젝트 · 고과 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 rounded-lg overflow-hidden border border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setModalTab('public')}
                className={`py-2 font-bold cursor-pointer ${
                  modalTab === 'public'
                    ? 'bg-[#13294B] text-white'
                    : 'bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                대외 공개 CV 정보
              </button>
              <button
                type="button"
                onClick={() => setModalTab('review')}
                className={`py-2 font-bold cursor-pointer ${
                  modalTab === 'review'
                    ? 'bg-[#0D9488] text-white'
                    : 'bg-[#F0FDFA] text-[#0F766E]'
                }`}
              >
                사내 고과 비공개 KPI
              </button>
            </div>

            {modalTab === 'public' ? (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                    프로젝트명 *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="예: 고밀도 AI 데이터센터 하이브리드 공랭·수랭 열관리 최적화"
                    className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                      분기 (YYYY-Q#) *
                    </label>
                    <input
                      required
                      value={quarter}
                      onChange={(e) => setQuarter(e.target.value)}
                      placeholder="2026-Q4"
                      className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                      상태
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                      className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
                    >
                      <option value="active">진행 중</option>
                      <option value="done">완료</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                      담당 역할
                    </label>
                    <input
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="리드 HVAC 엔지니어"
                      className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                    프로젝트 공개 요약
                  </label>
                  <textarea
                    rows={3}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[var(--text-secondary)]">
                    핵심 정량 성과 (Impact)
                  </label>
                  <textarea
                    rows={2}
                    value={impact}
                    onChange={(e) => setImpact(e.target.value)}
                    placeholder="예: 핫스팟 온도 6.4℃ 저감, PUE 1.38 → 1.24 개선"
                    className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1.5 text-[var(--text-secondary)]">
                    활용 SW · 기술 태그
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {skills.map((sk) => {
                      const active = skillIds.includes(sk.id);
                      return (
                        <button
                          key={sk.id}
                          type="button"
                          onClick={() =>
                            setSkillIds((prev) =>
                              active ? prev.filter((id) => id !== sk.id) : [...prev, sk.id]
                            )
                          }
                          className={`px-2.5 py-1 rounded-full font-mono text-[11px] cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-[var(--bg-pill)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {sk.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                  />
                  대외 공개 CV에 표시
                </label>
              </div>
            ) : (
              <div className="space-y-3 bg-[#F0FDFA] border border-[#0D9488]/30 rounded-lg p-4">
                <div>
                  <label className="block font-bold text-[#0F766E] mb-1">KPI 목표</label>
                  <textarea
                    rows={2}
                    value={kpiTarget}
                    onChange={(e) => setKpiTarget(e.target.value)}
                    className="w-full border border-[var(--border-color)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F766E] mb-1">KPI 달성 실적</label>
                  <textarea
                    rows={2}
                    value={kpiActual}
                    onChange={(e) => setKpiActual(e.target.value)}
                    className="w-full border border-[var(--border-color)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F766E] mb-1">
                    본인 기여도: {contribution}%
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={contribution}
                    onChange={(e) => setContribution(Number(e.target.value))}
                    className="w-full accent-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F766E] mb-1">
                    장애 대응 / 기술적 난제 해결
                  </label>
                  <textarea
                    rows={2}
                    value={troubleshooting}
                    onChange={(e) => setTroubleshooting(e.target.value)}
                    className="w-full border border-[var(--border-color)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0F766E] mb-1">
                    고과 · 내부 메모
                  </label>
                  <textarea
                    rows={2}
                    value={managerNote}
                    onChange={(e) => setManagerNote(e.target.value)}
                    className="w-full border border-[var(--border-color)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] font-medium cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--accent)] text-white font-bold cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
