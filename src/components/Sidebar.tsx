'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Edit3,
  Github,
  Globe,
  Link2,
  Linkedin,
  Mail,
  MapPin,
  Plus,
  RotateCcw,
  Trash2,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { compressImageToDataUrl } from '@/lib/theme';
import {
  formatDday,
  getCurrentQuarter,
  getDaysUntilExpiry,
  isCredentialExpiringSoon,
} from '@/lib/cv-utils';
import {
  computeLanguageProficiency,
  formatDisplayUrl,
  formatLanguageShortLabel,
} from '@/components/CvPrimitives';
import {
  ALL_SKILL_CATEGORIES,
  type Credential,
  type Profile,
  type Skill,
  type SkillCategory,
} from '@/types/cv';

export interface SidebarProps {
  profile: Profile;
  skills: Skill[];
  skillUsageMap: Record<string, number>;
  languageCredentials: Credential[];
  selectedSkill: string;
  onSelectSkill: (skillName: string) => void;
  cvUrl?: string;
  isOwner: boolean;
  editorMode: boolean;
  onSaveProfile: (next: Omit<Profile, 'updated_at'>) => Promise<void>;
  onSaveSkill?: (input: Omit<Skill, 'id' | 'updated_at'> & { id?: string }) => Promise<void>;
  onDeleteSkill?: (id: string) => Promise<void>;
  onNotify?: (msg: string, isError?: boolean) => void;
  readOnly?: boolean;
}

export function Sidebar({
  profile,
  skills,
  skillUsageMap,
  languageCredentials,
  selectedSkill,
  onSelectSkill,
  cvUrl,
  isOwner,
  editorMode,
  onSaveProfile,
  onSaveSkill,
  onDeleteSkill,
  onNotify,
  readOnly = false,
}: SidebarProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Inline Skill CRUD modal state (owner + editor mode only)
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState('');
  const [skillCategory, setSkillCategory] = useState<SkillCategory>('열유체 · 에너지 해석 SW');
  const [skillName, setSkillName] = useState('');
  const [skillLevel, setSkillLevel] = useState(3);
  const [skillQuarter, setSkillQuarter] = useState(getCurrentQuarter());
  const [savingSkill, setSavingSkill] = useState(false);

  const canEdit = !readOnly && isOwner && editorMode;

  const sortedSkills = useMemo(() => {
    return [...skills].sort((a, b) => {
      if (b.level !== a.level) return b.level - a.level;
      return (skillUsageMap[b.id] || 0) - (skillUsageMap[a.id] || 0);
    });
  }, [skills, skillUsageMap]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 360, 360, 0.85);
      await onSaveProfile({ ...profile, avatar_url: dataUrl });
      onNotify?.('프로필 사진을 업데이트했습니다.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '사진 업로드 실패', true);
    } finally {
      setUploadingAvatar(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleResetAvatar = async () => {
    setUploadingAvatar(true);
    try {
      await onSaveProfile({ ...profile, avatar_url: '' });
      onNotify?.('프로필 사진을 초기화했습니다.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '초기화 실패', true);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const openAddSkill = () => {
    setEditingSkillId('');
    setSkillCategory('열유체 · 에너지 해석 SW');
    setSkillName('');
    setSkillLevel(3);
    setSkillQuarter(getCurrentQuarter());
    setSkillModalOpen(true);
  };

  const openEditSkill = (sk: Skill) => {
    setEditingSkillId(sk.id);
    setSkillCategory(sk.category);
    setSkillName(sk.name);
    setSkillLevel(sk.level);
    setSkillQuarter(sk.last_used_quarter || getCurrentQuarter());
    setSkillModalOpen(true);
  };

  const handleSubmitSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveSkill) return;
    const normQ = skillQuarter.trim().replace(/\s+/, '-').toUpperCase();
    if (!skillName.trim() || !/^\d{4}-Q[1-4]$/.test(normQ)) {
      onNotify?.('역량명과 최근 사용 분기(예: 2026-Q4)를 입력해 주세요.', true);
      return;
    }
    setSavingSkill(true);
    try {
      await onSaveSkill({
        id: editingSkillId || undefined,
        category: skillCategory,
        name: skillName.trim(),
        level: skillLevel,
        last_used_quarter: normQ,
      });
      setSkillModalOpen(false);
      onNotify?.('역량 항목을 저장했습니다.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSavingSkill(false);
    }
  };

  const githubIsLinkedin = (profile.github_url || '').toLowerCase().includes('linkedin.com');
  const displayCvUrl = cvUrl || 'https://engineer-cv-timeline.cloud.run/';

  // Contact rows (rendered conditionally so no empty rows/broken icons appear)
  const contactRows = [
    profile.email
      ? {
          key: 'email',
          icon: <Mail size={13} strokeWidth={2} aria-hidden="true" />,
          label: profile.email,
          href: `mailto:${profile.email}`,
          external: false,
        }
      : null,
    profile.location
      ? {
          key: 'location',
          icon: <MapPin size={13} strokeWidth={2} aria-hidden="true" />,
          label: profile.location,
          href: '',
          external: false,
        }
      : null,
    profile.github_url
      ? {
          key: 'github',
          icon: githubIsLinkedin ? (
            <Linkedin size={13} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Github size={13} strokeWidth={2} aria-hidden="true" />
          ),
          label: formatDisplayUrl(profile.github_url),
          href: profile.github_url,
          external: true,
        }
      : null,
    profile.blog_url
      ? {
          key: 'blog',
          icon: <Globe size={13} strokeWidth={2} aria-hidden="true" />,
          label: formatDisplayUrl(profile.blog_url),
          href: profile.blog_url,
          external: true,
        }
      : null,
    {
      key: 'webcv',
      icon: <Link2 size={13} strokeWidth={2} aria-hidden="true" />,
      label: formatDisplayUrl(displayCvUrl),
      href: displayCvUrl,
      external: true,
    },
  ].filter((row): row is NonNullable<typeof row> => Boolean(row));

  // Build language rows: Korean Native + active language credentials
  const languageRows = useMemo(() => {
    const items: {
      id: string;
      name: string;
      pct: number;
      detail: string;
      soon: boolean;
    }[] = [
      {
        id: 'lang-ko-native',
        name: '한국어',
        pct: 100,
        detail: '모국어 (Native)',
        soon: false,
      },
    ];
    for (const c of languageCredentials) {
      const days = getDaysUntilExpiry(c);
      const ddayText = days !== null ? ` · ${formatDday(days)}` : '';
      items.push({
        id: c.id,
        name: formatLanguageShortLabel(c),
        pct: computeLanguageProficiency(c),
        detail: `${c.name} ${c.score_or_grade}${ddayText}`,
        soon: isCredentialExpiringSoon(c),
      });
    }
    return items;
  }, [languageCredentials]);

  return (
    <aside className="cv-sidebar" aria-label="프로필 및 기본 정보">
      {/* Inverted Navy Arch Profile Frame */}
      <div className="flex flex-col items-center">
        <div className="cv-arch-wrap">
          <div className="cv-arch">
            <div className="cv-avatar-ring group">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.name} />
              ) : (
                <User
                  size={64}
                  strokeWidth={1.5}
                  color="#64748B"
                  aria-hidden="true"
                />
              )}

              {canEdit && (
                <>
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileRef.current?.click()}
                    title="프로필 사진 업로드 (JPG/PNG/WebP)"
                    className="no-print absolute inset-0 rounded-full bg-[#132541]/65 text-white flex flex-col items-center justify-center gap-1 text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Camera size={18} aria-hidden="true" />
                    <span>{uploadingAvatar ? '업로드...' : '사진 변경'}</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {canEdit && profile.avatar_url && (
          <button
            type="button"
            disabled={uploadingAvatar}
            onClick={handleResetAvatar}
            className="no-print mt-1.5 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
          >
            <RotateCcw size={11} aria-hidden="true" />
            <span>사진 초기화</span>
          </button>
        )}
      </div>

      {/* CONTACT */}
      <section className="cv-side-section" aria-labelledby="side-contact-heading">
        <h2 id="side-contact-heading" className="cv-side-heading">
          <span>Contact</span>
        </h2>
        <ul className="cv-contact-list">
          {contactRows.map((row) => (
            <li key={row.key} className="cv-contact-item">
              <span className="cv-side-icon-badge" aria-hidden="true">
                {row.icon}
              </span>
              <span className="cv-contact-text">
                {row.href ? (
                  <a
                    href={row.href}
                    target={row.external ? '_blank' : undefined}
                    rel={row.external ? 'noopener noreferrer' : undefined}
                  >
                    {row.label}
                  </a>
                ) : (
                  row.label
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* SKILLS */}
      {(canEdit || sortedSkills.length > 0) && (
        <section className="cv-side-section" aria-labelledby="side-skills-heading">
          <h2 id="side-skills-heading" className="cv-side-heading">
            <span>Skills</span>
            {canEdit && onSaveSkill && (
              <button
                type="button"
                onClick={openAddSkill}
                title="역량 추가"
                className="no-print inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--navy)] text-white hover:bg-[var(--navy-dark)] cursor-pointer"
              >
                <Plus size={12} aria-hidden="true" />
              </button>
            )}
          </h2>

          {sortedSkills.length === 0 ? (
            <p className="text-[12px] text-[var(--text-muted)]">등록된 핵심 역량이 없습니다.</p>
          ) : (
            <ul className="cv-skill-list">
              {sortedSkills.map((sk) => {
                const active = selectedSkill.toLowerCase() === sk.name.toLowerCase();
                const usage = skillUsageMap[sk.id] || 0;
                return (
                  <li key={sk.id} className="cv-skill-item group">
                    {readOnly ? (
                      <span className="inline-flex items-start gap-2.5 min-w-0">
                        <span className="cv-navy-dot" aria-hidden="true" />
                        <span className="break-words">{sk.name}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectSkill(active ? '' : sk.name)}
                        className={`cv-bullet-btn ${active ? 'active' : ''}`}
                        title={
                          usage > 0
                            ? `${sk.name} · 활용 프로젝트 ${usage}건 (클릭해 타임라인 필터)`
                            : `${sk.name} (클릭해 타임라인 필터)`
                        }
                      >
                        <span className="cv-navy-dot" aria-hidden="true" />
                        <span className="cv-bullet-label break-words">{sk.name}</span>
                      </button>
                    )}

                    {canEdit && onSaveSkill && onDeleteSkill && (
                      <span className="no-print inline-flex items-center gap-1 shrink-0 opacity-70 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => openEditSkill(sk)}
                          title="수정"
                          className="p-0.5 text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
                        >
                          <Edit3 size={11} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`"${sk.name}" 역량을 삭제할까요?`)) return;
                            await onDeleteSkill(sk.id);
                          }}
                          title="삭제"
                          className="p-0.5 text-red-600 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 size={11} aria-hidden="true" />
                        </button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* LANGUAGES */}
      <section className="cv-side-section" aria-labelledby="side-languages-heading">
        <h2 id="side-languages-heading" className="cv-side-heading">
          <span>Languages</span>
        </h2>
        <div className="cv-lang-list">
          {languageRows.map((row) => (
            <div key={row.id} className="cv-lang-row">
              <span className="cv-lang-name">{row.name}</span>
              <div
                className="cv-lang-track"
                role="progressbar"
                aria-valuenow={row.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${row.name} 숙련도 ${row.pct}%`}
              >
                <div className="cv-lang-fill" style={{ width: `${row.pct}%` }} />
              </div>
              <span className="cv-lang-pct">{row.pct}%</span>
              <span
                className={`cv-lang-meta ${row.soon && canEdit ? 'text-amber-700 font-semibold' : ''}`}
              >
                {row.detail}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* REFERENCES */}
      <section className="cv-side-section" aria-labelledby="side-references-heading">
        <h2 id="side-references-heading" className="cv-side-heading">
          <span>References</span>
        </h2>
        <div className="cv-contact-item">
          <span className="cv-side-icon-badge" aria-hidden="true">
            <UserCheck size={13} strokeWidth={2} />
          </span>
          <span className="cv-contact-text" style={{ wordBreak: 'keep-all' }}>
            요청 시 제공 (Available Upon Request)
          </span>
        </div>
      </section>

      {/* Skill Modal (Owner + Editor Mode Only) */}
      {skillModalOpen && canEdit && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitSkill}
            className="w-full max-w-sm bg-white rounded-[10px] border border-[var(--border)] p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border)]">
              <h3 className="text-sm font-bold text-[var(--navy)]">
                {editingSkillId ? '역량 / SW 수정' : '역량 / SW 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setSkillModalOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div>
              <label className="block font-semibold text-[var(--text-main)] mb-1">분류</label>
              <select
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value as SkillCategory)}
                className="w-full border border-[var(--border)] rounded-md px-2.5 py-2 bg-white"
              >
                {ALL_SKILL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[var(--text-main)] mb-1">명칭 *</label>
              <input
                required
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="예: ANSYS Fluent, Revit MEP"
                className="w-full border border-[var(--border)] rounded-md px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[var(--text-main)] mb-1">
                  숙련도 (1~4)
                </label>
                <select
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(Number(e.target.value))}
                  className="w-full border border-[var(--border)] rounded-md px-2.5 py-2 bg-white"
                >
                  <option value={1}>1 - 기초</option>
                  <option value={2}>2 - 프로젝트 활용</option>
                  <option value={3}>3 - 독립 수행</option>
                  <option value={4}>4 - 실무 주도</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--text-main)] mb-1">
                  최근 사용 분기
                </label>
                <input
                  required
                  value={skillQuarter}
                  onChange={(e) => setSkillQuarter(e.target.value)}
                  placeholder="2026-Q4"
                  className="w-full border border-[var(--border)] rounded-md px-2.5 py-2 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setSkillModalOpen(false)}
                className="px-3.5 py-1.5 rounded-md border border-[var(--border)] text-[var(--text-muted)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={savingSkill}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-md bg-[var(--navy)] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                <Check size={14} aria-hidden="true" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
