'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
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
} from '@/lib/cv-utils';
import { formatCvPeriod, splitBulletLines } from '@/components/CvPrimitives';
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
  readOnly?: boolean;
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
  readOnly = false,
}: TimelineSectionProps) {
  const canEdit = !readOnly && isOwner && editorMode;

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

  const [inlineRevProjectId, setInlineRevProjectId] = useState<string | null>(null);
  const [inlineRevForm, setInlineRevForm] = useState({
    kpi_target: '',
    kpi_actual: '',
    contribution_pct: 70,
    troubleshooting: '',
    manager_note: '',
  });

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

  const milestonesByQuarter = useMemo(() => {
    const map: Record<string, { id: string; label: string }[]> = {};
    for (const pub of publicationsPatents) {
      const q = dateToQuarter(pub.published_at);
      if (q) {
        map[q] = map[q] || [];
        map[q].push({
          id: `pub-${pub.id}`,
          label: `${pub.type === 'patent' ? '특허' : '논문'} · ${pub.title}`,
        });
      }
    }
    for (const cred of credentials) {
      const q = dateToQuarter(cred.acquired_at);
      if (q) {
        map[q] = map[q] || [];
        map[q].push({
          id: `cred-${cred.id}`,
          label: `${cred.name} (${cred.score_or_grade})`,
        });
      }
    }
    return map;
  }, [publicationsPatents, credentials]);

  const sortedProjects = useMemo(() => {
    return [...projects].sort((a, b) => {
      const qDiff = compareQuartersDesc(a.quarter, b.quarter);
      if (qDiff !== 0) return qDiff;
      return (b.created_at || '').localeCompare(a.created_at || '');
    });
  }, [projects]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const p of sortedProjects) {
      const y = (p.quarter || '').slice(0, 4);
      if (/^\d{4}$/.test(y)) set.add(y);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [sortedProjects]);

  const availableQuarters = useMemo(() => {
    const set = new Set<string>();
    for (const p of sortedProjects) {
      if (p.quarter) set.add(p.quarter);
    }
    return Array.from(set).sort(compareQuartersDesc);
  }, [sortedProjects]);

  // Helper to check if a project matches active filter (quarter or year + skill)
  const matchesFilter = (p: Project): boolean => {
    if (selectedQuarter) {
      if (/^\d{4}$/.test(selectedQuarter)) {
        if (!(p.quarter || '').startsWith(selectedQuarter)) return false;
      } else if (p.quarter !== selectedQuarter) {
        return false;
      }
    }
    if (selectedSkill) {
      const names = (p.skill_ids || [])
        .map((id) => skillById.get(id)?.name?.toLowerCase())
        .filter(Boolean);
      if (!names.includes(selectedSkill.toLowerCase())) return false;
    }
    return true;
  };

  const visibleCount = useMemo(
    () => sortedProjects.filter(matchesFilter).length,
    [sortedProjects, selectedQuarter, selectedSkill, skillById]
  );

  // Track first occurrence of each quarter so milestones show once per quarter group
  const shownMilestoneQuarters = new Set<string>();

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
      const hasReviewData =
        kpiTarget.trim() ||
        kpiActual.trim() ||
        troubleshooting.trim() ||
        managerNote.trim();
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
          skill_ids: Array.from(new Set(skillIds)),
          is_public: isPublic,
        },
        hasReviewData
          ? {
              kpi_target: kpiTarget.trim(),
              kpi_actual: kpiActual.trim(),
              contribution_pct: contribution,
              troubleshooting: troubleshooting.trim(),
              manager_note: managerNote.trim(),
            }
          : null
      );
      setModalOpen(false);
      onNotify('프로젝트 정보를 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '프로젝트 저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const startInlineReviewEdit = (projectId: string) => {
    const rev = reviews[projectId];
    setInlineRevForm({
      kpi_target: rev?.kpi_target || '',
      kpi_actual: rev?.kpi_actual || '',
      contribution_pct: rev?.contribution_pct ?? 70,
      troubleshooting: rev?.troubleshooting || '',
      manager_note: rev?.manager_note || '',
    });
    setInlineRevProjectId(projectId);
  };

  const handleSaveInlineReview = async (projectId: string) => {
    setSaving(true);
    try {
      await onSaveReviewOnly(projectId, inlineRevForm);
      setInlineRevProjectId(null);
      onNotify('사내 비공개 고과 기록을 저장했습니다.');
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
    <section
      id="section-timeline"
      className="cv-main-section scroll-mt-16"
      aria-labelledby="heading-work-experience"
    >
      {/* Hidden shared multi-file photo input */}
      {canEdit && (
        <input
          ref={photoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handlePhotoFilesSelected}
          className="hidden"
        />
      )}

      {/* Section Header */}
      <div className="cv-main-section-head">
        <div className="cv-main-heading-group">
          <span className="cv-main-icon-badge" aria-hidden="true">
            <Briefcase size={16} strokeWidth={1.9} />
          </span>
          <h2 id="heading-work-experience" className="cv-main-heading">
            Work Experience
            <span className="cv-main-heading-ko">· 분기 타임라인</span>
          </h2>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openAddModal}
            className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--navy)] text-white hover:bg-[var(--navy-dark)] cursor-pointer"
          >
            <Plus size={12} aria-hidden="true" />
            프로젝트 추가
          </button>
        )}
      </div>

      <div className="cv-section-body">
        {/* Filter Chips (web only — hidden in @media print) */}
        {!readOnly && (availableQuarters.length > 0 || selectedSkill) && (
          <div className="cv-filter-bar no-print" role="group" aria-label="경력 구간 필터">
            <button
              type="button"
              onClick={() => onUpdateFilter('', selectedSkill)}
              className={`cv-filter-chip ${!selectedQuarter ? 'active' : ''}`}
            >
              전체 보기
            </button>

            {availableYears.length > 1 &&
              availableYears.map((y) => {
                const active = selectedQuarter === y;
                return (
                  <button
                    key={`yr-${y}`}
                    type="button"
                    onClick={() => onUpdateFilter(active ? '' : y, selectedSkill)}
                    className={`cv-filter-chip tabular-nums ${active ? 'active' : ''}`}
                  >
                    {y}
                  </button>
                );
              })}

            {availableQuarters.map((q) => {
              const active = selectedQuarter === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateFilter(active ? '' : q, selectedSkill)}
                  className={`cv-filter-chip tabular-nums ${active ? 'active' : ''}`}
                >
                  {formatQuarterDisplay(q)}
                </button>
              );
            })}

            {selectedSkill && (
              <button
                type="button"
                onClick={() => onUpdateFilter(selectedQuarter, '')}
                className="cv-filter-chip active inline-flex items-center gap-1"
              >
                <span>{selectedSkill}</span>
                <X size={11} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Empty message when filtered out or no items */}
        {sortedProjects.length === 0 ? (
          <p className="cv-body-text text-[var(--text-muted)]">
            {canEdit
              ? '등록된 프로젝트가 없습니다. 우측 상단 [프로젝트 추가] 버튼으로 경력을 추가해 보세요.'
              : '등록된 공개 프로젝트가 없습니다.'}
          </p>
        ) : (
          <>
            {!readOnly && visibleCount === 0 && (
              <p className="no-print cv-body-text text-[var(--text-muted)] mb-3">
                선택한 필터 조건에 해당하는 프로젝트가 없습니다.
              </p>
            )}

            {/* Vertical Timeline — ALL items remain in DOM; filtered items use .hidden-item so @media print restores all */}
            <div className="cv-timeline">
              {sortedProjects.map((project) => {
                const isVisible = readOnly ? true : matchesFilter(project);
                const review = reviews[project.id];
                const photos = photosByProjectId[project.id] || [];
                const linkedBlogs = blogsByProjectId[project.id] || [];
                const isEditingInlineRev = inlineRevProjectId === project.id;

                const showMilestones =
                  Boolean(project.quarter) &&
                  !shownMilestoneQuarters.has(project.quarter) &&
                  (milestonesByQuarter[project.quarter]?.length || 0) > 0;
                if (project.quarter && showMilestones) {
                  shownMilestoneQuarters.add(project.quarter);
                }
                const quarterMilestones = showMilestones
                  ? milestonesByQuarter[project.quarter] || []
                  : [];

                const summaryBullets = splitBulletLines(project.summary_public);
                const impactBullets = splitBulletLines(project.impact_public);

                return (
                  <article
                    key={project.id}
                    className={`cv-timeline-item ${!isVisible ? 'hidden-item' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`cv-timeline-dot ${
                        project.status === 'active' ? 'cv-timeline-dot--active' : ''
                      }`}
                    />

                    {/* Title + Period Row */}
                    <div className="cv-item-head">
                      <h3 className="cv-item-title">
                        {project.title}
                        {!project.is_public && canEdit && (
                          <span className="no-print ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-100 text-amber-800 align-middle">
                            비공개
                          </span>
                        )}
                      </h3>
                      <span className="cv-item-period">
                        {formatCvPeriod(project.quarter, project.status)}
                      </span>
                    </div>

                    {/* Subtitle (Role) + Owner Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="cv-item-sub">{project.role}</p>

                      {canEdit && (
                        <div className="no-print inline-flex items-center gap-1 mb-1">
                          <button
                            type="button"
                            disabled={uploadingPhotoFor === project.id}
                            onClick={() => triggerPhotoUpload(project)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border)] bg-white text-[10.5px] font-medium text-[var(--navy)] hover:border-[var(--navy)] cursor-pointer disabled:opacity-50"
                            title="CFD · 설비 · 도면 사진 첨부"
                          >
                            <ImagePlus size={11} aria-hidden="true" />
                            <span>{uploadingPhotoFor === project.id ? '업로드...' : '사진'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(project)}
                            className="p-1 rounded border border-[var(--border)] bg-white text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
                            title="수정"
                          >
                            <Edit3 size={11} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm('이 프로젝트와 첨부 사진·고과 기록을 삭제할까요?')) {
                                return;
                              }
                              await onDeleteProject(
                                project.id,
                                photos.map((ph) => ph.id)
                              );
                            }}
                            className="p-1 rounded border border-[var(--border)] bg-white text-red-600 hover:border-red-400 cursor-pointer"
                            title="삭제"
                          >
                            <Trash2 size={11} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Bullets (Summary + Quantified Impact) */}
                    {(summaryBullets.length > 0 || impactBullets.length > 0) && (
                      <ul className="cv-bullet-list">
                        {summaryBullets.map((line, idx) => (
                          <li key={`sum-${idx}`}>{line}</li>
                        ))}
                        {impactBullets.map((line, idx) => (
                          <li key={`imp-${idx}`}>
                            <strong className="font-semibold text-[var(--navy)]">성과:</strong>{' '}
                            {line}
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Same-quarter Milestone Badges */}
                    {quarterMilestones.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {quarterMilestones.map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--cream)] text-[var(--navy)] border border-[var(--gold)]/70"
                          >
                            <Award size={10} aria-hidden="true" />
                            <span>{m.label}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Skill Tags (subtle inline metadata) */}
                    {(project.skill_ids || []).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {project.skill_ids.map((sid) => {
                          const sk = skillById.get(sid);
                          if (!sk) return null;
                          const active =
                            selectedSkill.toLowerCase() === sk.name.toLowerCase();
                          if (readOnly) {
                            return (
                              <span
                                key={sid}
                                className="px-1.5 py-0.5 rounded text-[10.5px] bg-[#F2F4F7] text-[var(--text-muted)]"
                              >
                                {sk.name}
                              </span>
                            );
                          }
                          return (
                            <button
                              key={sid}
                              type="button"
                              onClick={() =>
                                onUpdateFilter(selectedQuarter, active ? '' : sk.name)
                              }
                              className={`px-1.5 py-0.5 rounded text-[10.5px] transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[var(--navy)] text-white font-semibold'
                                  : 'bg-[#F2F4F7] text-[var(--text-muted)] hover:text-[var(--navy)] hover:bg-[#E5E9F0]'
                              }`}
                            >
                              {sk.name}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Attached Photos Gallery */}
                    {photos.length > 0 && (
                      <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {photos.map((ph, idx) => (
                          <div
                            key={ph.id}
                            className="group relative rounded overflow-hidden border border-[var(--border)] bg-slate-50"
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
                                <span
                                  className="no-print absolute bottom-1 right-1 p-1 rounded bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                  aria-hidden="true"
                                >
                                  <ZoomIn size={12} />
                                </span>
                              </div>
                              {ph.caption && (
                                <p className="px-1.5 py-1 text-[10.5px] text-[var(--text-muted)] truncate bg-white">
                                  {ph.caption}
                                </p>
                              )}
                            </button>

                            {canEdit && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm('이 첨부 사진을 삭제할까요?')) return;
                                  await onDeleteProjectPhoto(ph.id);
                                }}
                                title="사진 삭제"
                                className="no-print absolute top-1 right-1 p-1 rounded-full bg-red-600/90 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              >
                                <X size={10} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Linked Blog Posts */}
                    {linkedBlogs.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        {linkedBlogs.map((bp) => (
                          <a
                            key={bp.id}
                            href={bp.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--navy)] hover:underline"
                          >
                            <BookOpen size={11} aria-hidden="true" />
                            <span>{bp.title}</span>
                            <ExternalLink size={10} aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Owner-Only Confidential Review Area (never rendered for public visitors, never printed) */}
                    {canEdit && (
                      <div className="no-print mt-2.5 rounded-r border-l-3 border-[var(--navy)] bg-[#F3F6FA] p-3 text-[11.5px]">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--navy)]">
                            <Lock size={11} aria-hidden="true" />
                            비공개 고과 KPI · 내부 메모
                          </span>
                          <div className="flex items-center gap-1.5">
                            {review && !isEditingInlineRev && (
                              <span className="font-mono font-bold text-[var(--navy)] tabular-nums">
                                기여도 {review.contribution_pct}%
                              </span>
                            )}
                            {!isEditingInlineRev && (
                              <button
                                type="button"
                                onClick={() => startInlineReviewEdit(project.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[var(--border)] text-[10.5px] font-medium text-[var(--navy)] hover:border-[var(--navy)] cursor-pointer"
                              >
                                <Edit3 size={10} aria-hidden="true" />
                                {review ? '수정' : '입력'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={onOpenReviewExport}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--navy)] text-[10.5px] font-medium text-white cursor-pointer"
                            >
                              <ClipboardList size={10} aria-hidden="true" />
                              마크다운
                            </button>
                          </div>
                        </div>

                        {isEditingInlineRev ? (
                          <div className="space-y-2 mt-2">
                            <div className="grid sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block font-semibold text-[var(--navy)] mb-0.5">
                                  KPI 목표
                                </label>
                                <textarea
                                  rows={2}
                                  value={inlineRevForm.kpi_target}
                                  onChange={(e) =>
                                    setInlineRevForm((f) => ({ ...f, kpi_target: e.target.value }))
                                  }
                                  className="w-full rounded border border-[var(--border)] bg-white px-2 py-1 text-[11.5px]"
                                />
                              </div>
                              <div>
                                <label className="block font-semibold text-[var(--navy)] mb-0.5">
                                  KPI 실적
                                </label>
                                <textarea
                                  rows={2}
                                  value={inlineRevForm.kpi_actual}
                                  onChange={(e) =>
                                    setInlineRevForm((f) => ({ ...f, kpi_actual: e.target.value }))
                                  }
                                  className="w-full rounded border border-[var(--border)] bg-white px-2 py-1 text-[11.5px]"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block font-semibold text-[var(--navy)] mb-0.5">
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
                                className="w-full accent-[#1B3459]"
                              />
                            </div>
                            <textarea
                              rows={2}
                              placeholder="장애 대응 / 기술 난제 해결"
                              value={inlineRevForm.troubleshooting}
                              onChange={(e) =>
                                setInlineRevForm((f) => ({
                                  ...f,
                                  troubleshooting: e.target.value,
                                }))
                              }
                              className="w-full rounded border border-[var(--border)] bg-white px-2 py-1 text-[11.5px]"
                            />
                            <textarea
                              rows={2}
                              placeholder="고과 · 내부 메모"
                              value={inlineRevForm.manager_note}
                              onChange={(e) =>
                                setInlineRevForm((f) => ({ ...f, manager_note: e.target.value }))
                              }
                              className="w-full rounded border border-[var(--border)] bg-white px-2 py-1 text-[11.5px]"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInlineRevProjectId(null)}
                                className="px-2.5 py-1 rounded bg-white border border-[var(--border)] text-[var(--text-muted)] cursor-pointer"
                              >
                                취소
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleSaveInlineReview(project.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--navy)] text-white font-semibold cursor-pointer"
                              >
                                <Check size={11} aria-hidden="true" />
                                저장
                              </button>
                            </div>
                          </div>
                        ) : review ? (
                          <div className="space-y-1 text-[var(--text-main)]">
                            <p>
                              <strong className="text-[var(--navy)]">목표:</strong>{' '}
                              {review.kpi_target || '-'}
                            </p>
                            <p>
                              <strong className="text-[var(--navy)]">실적:</strong>{' '}
                              {review.kpi_actual || '-'}
                            </p>
                            {review.troubleshooting && (
                              <p>
                                <strong className="text-[var(--navy)]">난제 해결:</strong>{' '}
                                {review.troubleshooting}
                              </p>
                            )}
                            {review.manager_note && (
                              <p className="text-[var(--text-muted)]">
                                <strong className="text-[var(--navy)]">메모:</strong>{' '}
                                {review.manager_note}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-[var(--text-muted)]">
                            등록된 비공개 KPI가 없습니다.
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Project + Confidential Review Modal */}
      {modalOpen && canEdit && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitModal}
            className="w-full max-w-2xl bg-white rounded-[10px] border border-[var(--border)] p-6 space-y-4 shadow-xl text-xs my-8"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <h3 className="text-base font-bold text-[var(--navy)]">
                {editingId ? '프로젝트 · 고과 수정' : '새 프로젝트 · 고과 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 rounded-lg overflow-hidden border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setModalTab('public')}
                className={`py-2 font-bold cursor-pointer ${
                  modalTab === 'public'
                    ? 'bg-[var(--navy)] text-white'
                    : 'bg-[#F3F5F8] text-[var(--text-muted)]'
                }`}
              >
                대외 공개 CV 정보
              </button>
              <button
                type="button"
                onClick={() => setModalTab('review')}
                className={`py-2 font-bold cursor-pointer ${
                  modalTab === 'review'
                    ? 'bg-[var(--navy-dark)] text-white'
                    : 'bg-[var(--cream)] text-[var(--navy)]'
                }`}
              >
                사내 고과 비공개 KPI
              </button>
            </div>

            {modalTab === 'public' ? (
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1 text-[var(--text-main)]">
                    프로젝트명 *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="예: 고밀도 AI 데이터센터 하이브리드 공랭·수랭 열관리 최적화"
                    className="w-full border border-[var(--border)] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1 text-[var(--text-main)]">
                      분기 (YYYY-Q#) *
                    </label>
                    <input
                      required
                      value={quarter}
                      onChange={(e) => setQuarter(e.target.value)}
                      placeholder="2026-Q4"
                      className="w-full border border-[var(--border)] rounded-md px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-[var(--text-main)]">
                      상태
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                      className="w-full border border-[var(--border)] rounded-md px-2.5 py-2 bg-white text-sm"
                    >
                      <option value="active">진행 중 (현재)</option>
                      <option value="done">완료</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-[var(--text-main)]">
                      담당 역할
                    </label>
                    <input
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="리드 HVAC 엔지니어"
                      className="w-full border border-[var(--border)] rounded-md px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[var(--text-main)]">
                    프로젝트 공개 요약 (줄바꿈 시 불릿 분리)
                  </label>
                  <textarea
                    rows={3}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="w-full border border-[var(--border)] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[var(--text-main)]">
                    핵심 정량 성과 (Impact)
                  </label>
                  <textarea
                    rows={2}
                    value={impact}
                    onChange={(e) => setImpact(e.target.value)}
                    placeholder="예: 핫스팟 온도 6.4℃ 저감, PUE 1.38 → 1.24 개선"
                    className="w-full border border-[var(--border)] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1.5 text-[var(--text-main)]">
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
                          className={`px-2.5 py-1 rounded-full text-[11px] cursor-pointer transition-colors border ${
                            active
                              ? 'bg-[var(--navy)] border-[var(--navy)] text-white'
                              : 'bg-white border-[var(--border)] text-[var(--text-muted)]'
                          }`}
                        >
                          {sk.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--text-main)]">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                  />
                  대외 공개 CV에 표시
                </label>
              </div>
            ) : (
              <div className="space-y-3 bg-[#F3F6FA] border border-[var(--border)] rounded-lg p-4">
                <div>
                  <label className="block font-semibold text-[var(--navy)] mb-1">KPI 목표</label>
                  <textarea
                    rows={2}
                    value={kpiTarget}
                    onChange={(e) => setKpiTarget(e.target.value)}
                    className="w-full border border-[var(--border)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--navy)] mb-1">
                    KPI 달성 실적
                  </label>
                  <textarea
                    rows={2}
                    value={kpiActual}
                    onChange={(e) => setKpiActual(e.target.value)}
                    className="w-full border border-[var(--border)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--navy)] mb-1">
                    본인 기여도: {contribution}%
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={contribution}
                    onChange={(e) => setContribution(Number(e.target.value))}
                    className="w-full accent-[#1B3459]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--navy)] mb-1">
                    장애 대응 / 기술적 난제 해결
                  </label>
                  <textarea
                    rows={2}
                    value={troubleshooting}
                    onChange={(e) => setTroubleshooting(e.target.value)}
                    className="w-full border border-[var(--border)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--navy)] mb-1">
                    고과 · 내부 메모
                  </label>
                  <textarea
                    rows={2}
                    value={managerNote}
                    onChange={(e) => setManagerNote(e.target.value)}
                    className="w-full border border-[var(--border)] rounded-md bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-md border border-[var(--border)] text-[var(--text-muted)] font-medium cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--navy)] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                <Check size={14} aria-hidden="true" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
