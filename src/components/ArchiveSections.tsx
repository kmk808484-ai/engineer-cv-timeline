'use client';

import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Edit3,
  ExternalLink,
  GraduationCap,
  Info,
  Plus,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { formatDday, getDaysUntilExpiry, getTodayIso } from '@/lib/cv-utils';
import { formatYearMonthKo } from '@/components/CvPrimitives';
import {
  PUB_STATUS_LABELS,
  type BlogPost,
  type Credential,
  type CredentialType,
  type Profile,
  type Project,
  type PublicationPatent,
  type PubPatentStatus,
  type PubPatentType,
  type Skill,
} from '@/types/cv';

interface ArchiveSectionsProps {
  profile: Profile;
  skills: Skill[];
  publicationsPatents: PublicationPatent[];
  credentials: Credential[];
  blogPosts: BlogPost[];
  projects: Project[];
  isOwner: boolean;
  editorMode: boolean;
  getIdToken?: () => Promise<string | null>;
  onSavePub?: (
    input: Omit<PublicationPatent, 'id' | 'updated_at'> & { id?: string }
  ) => Promise<void>;
  onDeletePub?: (id: string) => Promise<void>;
  onSaveCred?: (input: Omit<Credential, 'id' | 'updated_at'> & { id?: string }) => Promise<void>;
  onDeleteCred?: (id: string) => Promise<void>;
  onSaveBlog?: (input: Omit<BlogPost, 'id' | 'updated_at'> & { id?: string }) => Promise<void>;
  onDeleteBlog?: (id: string) => Promise<void>;
  onNotify?: (msg: string, isError?: boolean) => void;
  readOnly?: boolean;
}

export function ArchiveSections({
  profile,
  skills,
  publicationsPatents,
  credentials,
  blogPosts,
  projects,
  isOwner,
  editorMode,
  getIdToken,
  onSavePub,
  onDeletePub,
  onSaveCred,
  onDeleteCred,
  onSaveBlog,
  onDeleteBlog,
  onNotify,
  readOnly = false,
}: ArchiveSectionsProps) {
  const canEdit = !readOnly && isOwner && editorMode;
  const [saving, setSaving] = useState(false);

  // Publication/Patent modal
  const [pubModal, setPubModal] = useState(false);
  const [pubId, setPubId] = useState('');
  const [pubType, setPubType] = useState<PubPatentType>('paper');
  const [pubTitle, setPubTitle] = useState('');
  const [pubVenue, setPubVenue] = useState('');
  const [pubStatus, setPubStatus] = useState<PubPatentStatus>('registered');
  const [pubRole, setPubRole] = useState('');
  const [pubUrl, setPubUrl] = useState('');
  const [pubDate, setPubDate] = useState(getTodayIso());
  const [pubIsPublic, setPubIsPublic] = useState(true);

  // Credential modal
  const [credModal, setCredModal] = useState(false);
  const [credId, setCredId] = useState('');
  const [credType, setCredType] = useState<CredentialType>('cert');
  const [credName, setCredName] = useState('');
  const [credIssuer, setCredIssuer] = useState('');
  const [credScore, setCredScore] = useState('');
  const [credAcquired, setCredAcquired] = useState(getTodayIso());
  const [credExpires, setCredExpires] = useState('');
  const [credNo, setCredNo] = useState('');
  const [credIsPublic, setCredIsPublic] = useState(true);

  // Blog modal
  const [blogModal, setBlogModal] = useState(false);
  const [blogId, setBlogId] = useState('');
  const [blogUrl, setBlogUrl] = useState('');
  const [blogTitle, setBlogTitle] = useState('');
  const [blogPlatform, setBlogPlatform] = useState('');
  const [blogDate, setBlogDate] = useState(getTodayIso());
  const [blogTags, setBlogTags] = useState('');
  const [blogSummary, setBlogSummary] = useState('');
  const [blogProjectId, setBlogProjectId] = useState('');
  const [ogParsing, setOgParsing] = useState(false);

  const certList = useMemo(
    () => credentials.filter((c) => c.type === 'cert'),
    [credentials]
  );

  const langList = useMemo(
    () => credentials.filter((c) => c.type === 'english'),
    [credentials]
  );

  const paperCount = useMemo(
    () => publicationsPatents.filter((p) => p.type === 'paper').length,
    [publicationsPatents]
  );
  const patentCount = useMemo(
    () => publicationsPatents.filter((p) => p.type === 'patent').length,
    [publicationsPatents]
  );

  const specialtyText = useMemo(() => {
    const cats = Array.from(new Set(skills.map((s) => s.category))).filter(Boolean);
    if (cats.length > 0) return cats.slice(0, 3).join(' · ');
    return profile.role || 'HVAC & 공조 시스템 엔지니어링';
  }, [skills, profile.role]);

  const lastUpdatedText = useMemo(() => {
    const candidates = [
      profile.updated_at,
      ...projects.map((p) => p.updated_at),
      ...publicationsPatents.map((p) => p.updated_at),
      ...credentials.map((c) => c.updated_at),
    ]
      .filter(Boolean)
      .sort((a, b) => b.localeCompare(a));
    return formatYearMonthKo(candidates[0] || '') || '';
  }, [profile.updated_at, projects, publicationsPatents, credentials]);

  // Handlers
  const openAddPub = () => {
    setPubId('');
    setPubType('paper');
    setPubTitle('');
    setPubVenue('');
    setPubStatus('registered');
    setPubRole('제1저자');
    setPubUrl('');
    setPubDate(getTodayIso());
    setPubIsPublic(true);
    setPubModal(true);
  };

  const openEditPub = (p: PublicationPatent) => {
    setPubId(p.id);
    setPubType(p.type);
    setPubTitle(p.title);
    setPubVenue(p.venue_or_number);
    setPubStatus(p.status);
    setPubRole(p.author_role);
    setPubUrl(p.url || '');
    setPubDate(p.published_at);
    setPubIsPublic(p.is_public);
    setPubModal(true);
  };

  const handleSubmitPub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSavePub || !pubTitle.trim()) return;
    setSaving(true);
    try {
      await onSavePub({
        id: pubId || undefined,
        type: pubType,
        title: pubTitle.trim(),
        venue_or_number: pubVenue.trim() || '-',
        status: pubStatus,
        author_role: pubRole.trim() || '저자',
        url: pubUrl.trim(),
        published_at: pubDate,
        is_public: pubIsPublic,
      });
      setPubModal(false);
      onNotify?.('학술·연구 항목을 저장했습니다.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const openAddCred = (defaultType: CredentialType = 'cert') => {
    setCredId('');
    setCredType(defaultType);
    setCredName('');
    setCredIssuer('');
    setCredScore(defaultType === 'cert' ? '취득' : '');
    setCredAcquired(getTodayIso());
    setCredExpires('');
    setCredNo('');
    setCredIsPublic(true);
    setCredModal(true);
  };

  const openEditCred = (c: Credential) => {
    setCredId(c.id);
    setCredType(c.type);
    setCredName(c.name);
    setCredIssuer(c.issuer);
    setCredScore(c.score_or_grade);
    setCredAcquired(c.acquired_at);
    setCredExpires(c.expires_at || '');
    setCredNo(c.cert_no || '');
    setCredIsPublic(c.is_public);
    setCredModal(true);
  };

  const handleSubmitCred = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveCred || !credName.trim()) return;
    setSaving(true);
    try {
      await onSaveCred({
        id: credId || undefined,
        type: credType,
        name: credName.trim(),
        issuer: credIssuer.trim() || '-',
        score_or_grade: credScore.trim() || '취득',
        acquired_at: credAcquired,
        expires_at: credExpires.trim(),
        cert_no: credNo.trim(),
        is_public: credIsPublic,
      });
      setCredModal(false);
      onNotify?.('자격·어학 항목을 저장했습니다.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const openAddBlog = () => {
    setBlogId('');
    setBlogUrl('');
    setBlogTitle('');
    setBlogPlatform('Tech Blog');
    setBlogDate(getTodayIso());
    setBlogTags('');
    setBlogSummary('');
    setBlogProjectId('');
    setBlogModal(true);
  };

  const openEditBlog = (b: BlogPost) => {
    setBlogId(b.id);
    setBlogUrl(b.url);
    setBlogTitle(b.title);
    setBlogPlatform(b.platform);
    setBlogDate(b.published_at);
    setBlogTags((b.tags || []).join(', '));
    setBlogSummary(b.summary || '');
    setBlogProjectId(b.project_id || '');
    setBlogModal(true);
  };

  const handleParseOg = async () => {
    if (!blogUrl.trim() || !getIdToken) return;
    setOgParsing(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('관리자 인증 토큰이 필요합니다.');
      const res = await fetch('/api/og', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: blogUrl.trim() }),
      });
      const json = (await res.json()) as {
        title?: string;
        description?: string;
        siteName?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || '메타정보 추출 실패');
      if (json.title && !blogTitle) setBlogTitle(json.title);
      if (json.description && !blogSummary) setBlogSummary(json.description);
      if (json.siteName) setBlogPlatform(json.siteName);
      onNotify?.('URL에서 제목과 요약을 불러왔습니다.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'OG 파싱 실패', true);
    } finally {
      setOgParsing(false);
    }
  };

  const handleSubmitBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveBlog || !blogTitle.trim() || !blogUrl.trim()) return;
    setSaving(true);
    try {
      await onSaveBlog({
        id: blogId || undefined,
        title: blogTitle.trim(),
        url: blogUrl.trim(),
        platform: blogPlatform.trim() || 'Tech Blog',
        published_at: blogDate,
        tags: blogTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        summary: blogSummary.trim(),
        project_id: blogProjectId,
      });
      setBlogModal(false);
      onNotify?.('기술 블로그 글을 저장했습니다.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* EDUCATION (Academic Papers & Patents / Research Timeline) */}
      {(canEdit || publicationsPatents.length > 0) && (
        <section
          id="section-pubs"
          className="cv-main-section scroll-mt-16"
          aria-labelledby="heading-education"
        >
          <div className="cv-main-section-head">
            <div className="cv-main-heading-group">
              <span className="cv-main-icon-badge" aria-hidden="true">
                <GraduationCap size={16} strokeWidth={1.9} />
              </span>
              <h2 id="heading-education" className="cv-main-heading">
                Education
                <span className="cv-main-heading-ko">· 학술 · 연구 실적</span>
              </h2>
            </div>

            {canEdit && onSavePub && (
              <button
                type="button"
                onClick={openAddPub}
                className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--navy)] text-white hover:bg-[var(--navy-dark)] cursor-pointer"
              >
                <Plus size={12} aria-hidden="true" />
                추가
              </button>
            )}
          </div>

          <div className="cv-section-body">
            {publicationsPatents.length === 0 ? (
              <p className="cv-body-text text-[var(--text-muted)]">
                등록된 학술 논문·특허 및 연구 이력이 없습니다.
              </p>
            ) : (
              <div className="cv-timeline">
                {publicationsPatents.map((pub) => {
                  const yearLabel = (pub.published_at || '').slice(0, 7).replace('-', '.');
                  return (
                    <article key={pub.id} className="cv-timeline-item">
                      <span className="cv-timeline-dot" aria-hidden="true" />
                      <div className="cv-item-head">
                        <h3 className="cv-item-title">
                          {pub.url ? (
                            <a
                              href={pub.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 hover:text-[var(--navy)] hover:underline"
                            >
                              <span>{pub.title}</span>
                              <ExternalLink size={11} className="no-print shrink-0" aria-hidden="true" />
                            </a>
                          ) : (
                            pub.title
                          )}
                          {!pub.is_public && canEdit && (
                            <span className="no-print ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-100 text-amber-800 align-middle">
                              비공개
                            </span>
                          )}
                        </h3>
                        <span className="cv-item-period">{yearLabel || pub.published_at}</span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="cv-item-sub" style={{ marginBottom: 2 }}>
                          {pub.venue_or_number}
                        </p>
                        {canEdit && onSavePub && onDeletePub && (
                          <span className="no-print inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditPub(pub)}
                              className="p-0.5 text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
                              title="수정"
                            >
                              <Edit3 size={11} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm('이 항목을 삭제할까요?')) return;
                                await onDeletePub(pub.id);
                              }}
                              className="p-0.5 text-red-600 cursor-pointer"
                              title="삭제"
                            >
                              <Trash2 size={11} aria-hidden="true" />
                            </button>
                          </span>
                        )}
                      </div>

                      <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                        {pub.type === 'patent' ? '특허' : '논문'} · {PUB_STATUS_LABELS[pub.status]} ·{' '}
                        {pub.author_role}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* CERTIFICATIONS */}
      {(canEdit || certList.length > 0) && (
        <section
          id="section-creds"
          className="cv-main-section scroll-mt-16"
          aria-labelledby="heading-certifications"
        >
          <div className="cv-main-section-head">
            <div className="cv-main-heading-group">
              <span className="cv-main-icon-badge" aria-hidden="true">
                <Award size={16} strokeWidth={1.9} />
              </span>
              <h2 id="heading-certifications" className="cv-main-heading">
                Certifications
                <span className="cv-main-heading-ko">· 자격증</span>
              </h2>
            </div>

            {canEdit && onSaveCred && (
              <div className="no-print inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openAddCred('cert')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--navy)] text-white hover:bg-[var(--navy-dark)] cursor-pointer"
                >
                  <Plus size={12} aria-hidden="true" />
                  자격 추가
                </button>
                <button
                  type="button"
                  onClick={() => openAddCred('english')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-[var(--border)] bg-white text-[var(--navy)] hover:border-[var(--navy)] cursor-pointer"
                >
                  <Plus size={12} aria-hidden="true" />
                  어학 추가
                </button>
              </div>
            )}
          </div>

          <div className="cv-section-body">
            {certList.length === 0 ? (
              <p className="cv-body-text text-[var(--text-muted)]">등록된 자격증이 없습니다.</p>
            ) : (
              <ul className="cv-bullet-list">
                {certList.map((c) => {
                  const yr = (c.acquired_at || '').slice(0, 4);
                  return (
                    <li key={c.id} className="group">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span>
                          <strong className="font-semibold text-[var(--text-main)]">{c.name}</strong>
                          {c.issuer && c.issuer !== '-' ? (
                            <span className="text-[var(--text-muted)]"> · {c.issuer}</span>
                          ) : null}
                          {c.score_or_grade && c.score_or_grade !== '취득' ? (
                            <span className="text-[var(--navy)] font-medium">
                              {' '}
                              ({c.score_or_grade})
                            </span>
                          ) : null}
                        </span>

                        <span className="inline-flex items-center gap-2 shrink-0">
                          {yr && (
                            <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                              {yr}
                            </span>
                          )}
                          {canEdit && onSaveCred && onDeleteCred && (
                            <span className="no-print inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditCred(c)}
                                className="p-0.5 text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
                                title="수정"
                              >
                                <Edit3 size={11} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm('이 자격을 삭제할까요?')) return;
                                  await onDeleteCred(c.id);
                                }}
                                className="p-0.5 text-red-600 cursor-pointer"
                                title="삭제"
                              >
                                <Trash2 size={11} aria-hidden="true" />
                              </button>
                            </span>
                          )}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Owner inline management list for language credentials reflected in sidebar LANGUAGES */}
            {canEdit && langList.length > 0 && onSaveCred && onDeleteCred && (
              <div className="no-print mt-3 pt-2.5 border-t border-dashed border-[var(--border)] space-y-1">
                <p className="text-[10.5px] font-semibold text-[var(--text-muted)]">
                  좌측 Languages 연동 어학 성적 관리:
                </p>
                {langList.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-muted)]"
                  >
                    <span>
                      {c.name} {c.score_or_grade} ({formatDday(getDaysUntilExpiry(c))})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditCred(c)}
                        className="p-0.5 hover:text-[var(--navy)] cursor-pointer"
                      >
                        <Edit3 size={11} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm('이 어학 성적을 삭제할까요?')) return;
                          await onDeleteCred(c.id);
                        }}
                        className="p-0.5 text-red-600 cursor-pointer"
                      >
                        <Trash2 size={11} aria-hidden="true" />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ADDITIONAL INFORMATION */}
      <section
        id="section-info"
        className="cv-main-section scroll-mt-16"
        aria-labelledby="heading-additional-info"
      >
        <div className="cv-main-section-head">
          <div className="cv-main-heading-group">
            <span className="cv-main-icon-badge" aria-hidden="true">
              <Info size={16} strokeWidth={1.9} />
            </span>
            <h2 id="heading-additional-info" className="cv-main-heading">
              Additional Information
              <span className="cv-main-heading-ko">· 추가 정보</span>
            </h2>
          </div>

          {canEdit && onSaveBlog && (
            <button
              type="button"
              onClick={openAddBlog}
              className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-[var(--border)] bg-white text-[var(--navy)] hover:border-[var(--navy)] cursor-pointer"
            >
              <Plus size={12} aria-hidden="true" />
              기술 글 추가
            </button>
          )}
        </div>

        <div className="cv-section-body">
          <div className="cv-info-grid">
            {profile.years_exp && (
              <div className="cv-info-row">
                <span className="cv-info-label">총 경력</span>
                <span className="cv-info-colon" aria-hidden="true">:</span>
                <span className="cv-info-value tabular-nums">{profile.years_exp}</span>
              </div>
            )}
            <div className="cv-info-row">
              <span className="cv-info-label">핵심 전문 분야</span>
              <span className="cv-info-colon" aria-hidden="true">:</span>
              <span className="cv-info-value">{specialtyText}</span>
            </div>
            <div className="cv-info-row">
              <span className="cv-info-label">아카이브 요약</span>
              <span className="cv-info-colon" aria-hidden="true">:</span>
              <span className="cv-info-value tabular-nums">
                프로젝트 {projects.length}건 · 논문 {paperCount}건 · 특허 {patentCount}건
              </span>
            </div>
            {blogPosts.length > 0 && (
              <div className="cv-info-row" id="section-blog">
                <span className="cv-info-label">기술 블로그</span>
                <span className="cv-info-colon" aria-hidden="true">:</span>
                <div className="cv-info-value space-y-1">
                  {blogPosts.map((post) => (
                    <div key={post.id} className="flex items-start justify-between gap-2">
                      <a
                        href={post.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1 text-[var(--navy)] hover:underline"
                      >
                        <span>{post.title}</span>
                        <ExternalLink
                          size={10}
                          className="no-print mt-1 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                      {canEdit && onSaveBlog && onDeleteBlog && (
                        <span className="no-print inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditBlog(post)}
                            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--navy)] cursor-pointer"
                          >
                            <Edit3 size={10} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm('이 글을 삭제할까요?')) return;
                              await onDeleteBlog(post.id);
                            }}
                            className="p-0.5 text-red-600 cursor-pointer"
                          >
                            <Trash2 size={10} aria-hidden="true" />
                          </button>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {lastUpdatedText && (
              <div className="cv-info-row">
                <span className="cv-info-label">최종 업데이트</span>
                <span className="cv-info-colon" aria-hidden="true">:</span>
                <span className="cv-info-value tabular-nums">{lastUpdatedText}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Publication / Patent Modal */}
      {pubModal && canEdit && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitPub}
            className="w-full max-w-lg bg-white rounded-[10px] border border-[var(--border)] p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border)]">
              <h3 className="text-sm font-bold text-[var(--navy)]">
                {pubId ? '학술·연구 실적 수정' : '학술·연구 실적 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setPubModal(false)}
                className="p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">구분</label>
                <select
                  value={pubType}
                  onChange={(e) => setPubType(e.target.value as PubPatentType)}
                  className="w-full border border-[var(--border)] rounded px-2.5 py-2 bg-white"
                >
                  <option value="paper">논문</option>
                  <option value="patent">특허</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">상태</label>
                <select
                  value={pubStatus}
                  onChange={(e) => setPubStatus(e.target.value as PubPatentStatus)}
                  className="w-full border border-[var(--border)] rounded px-2.5 py-2 bg-white"
                >
                  <option value="registered">게재 / 등록</option>
                  <option value="pending">출원 완료</option>
                  <option value="submitted">투고 / 심사 중</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">제목 *</label>
              <input
                required
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                className="w-full border border-[var(--border)] rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">학회 / 출원·등록번호</label>
              <input
                value={pubVenue}
                onChange={(e) => setPubVenue(e.target.value)}
                className="w-full border border-[var(--border)] rounded px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">저자 / 발명자 역할</label>
                <input
                  value={pubRole}
                  onChange={(e) => setPubRole(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">일자</label>
                <input
                  type="date"
                  required
                  value={pubDate}
                  onChange={(e) => setPubDate(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">참고 URL (선택)</label>
              <input
                type="url"
                value={pubUrl}
                onChange={(e) => setPubUrl(e.target.value)}
                placeholder="https://..."
                className="w-full border border-[var(--border)] rounded px-3 py-2"
              />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pubIsPublic}
                onChange={(e) => setPubIsPublic(e.target.checked)}
              />
              대외 공개 CV에 표시
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setPubModal(false)}
                className="px-3.5 py-1.5 rounded border border-[var(--border)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded bg-[var(--navy)] text-white font-semibold cursor-pointer"
              >
                <Check size={14} aria-hidden="true" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Credential Modal */}
      {credModal && canEdit && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitCred}
            className="w-full max-w-lg bg-white rounded-[10px] border border-[var(--border)] p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border)]">
              <h3 className="text-sm font-bold text-[var(--navy)]">
                {credId ? '자격·어학 수정' : '자격·어학 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setCredModal(false)}
                className="p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">유형</label>
                <select
                  value={credType}
                  onChange={(e) => setCredType(e.target.value as CredentialType)}
                  className="w-full border border-[var(--border)] rounded px-2.5 py-2 bg-white"
                >
                  <option value="cert">국가기술자격 / 자격증</option>
                  <option value="english">어학 성적 (좌측 Languages 연동)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">등급 / 점수</label>
                <input
                  value={credScore}
                  onChange={(e) => setCredScore(e.target.value)}
                  placeholder={credType === 'english' ? '예: IH, 915' : '취득'}
                  className="w-full border border-[var(--border)] rounded px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">명칭 *</label>
              <input
                required
                value={credName}
                onChange={(e) => setCredName(e.target.value)}
                placeholder={credType === 'english' ? '예: OPIc (English)' : '예: 공조냉동기계기사'}
                className="w-full border border-[var(--border)] rounded px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">발급기관</label>
                <input
                  value={credIssuer}
                  onChange={(e) => setCredIssuer(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">자격/인증 번호</label>
                <input
                  value={credNo}
                  onChange={(e) => setCredNo(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">취득일</label>
                <input
                  type="date"
                  required
                  value={credAcquired}
                  onChange={(e) => setCredAcquired(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">만료일 (선택)</label>
                <input
                  type="date"
                  value={credExpires}
                  onChange={(e) => setCredExpires(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2 font-mono"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={credIsPublic}
                onChange={(e) => setCredIsPublic(e.target.checked)}
              />
              대외 공개 CV에 표시
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setCredModal(false)}
                className="px-3.5 py-1.5 rounded border border-[var(--border)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded bg-[var(--navy)] text-white font-semibold cursor-pointer"
              >
                <Check size={14} aria-hidden="true" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Blog Modal */}
      {blogModal && canEdit && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitBlog}
            className="w-full max-w-lg bg-white rounded-[10px] border border-[var(--border)] p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border)]">
              <h3 className="text-sm font-bold text-[var(--navy)]">
                {blogId ? '기술 블로그 글 수정' : '기술 블로그 글 추가'}
              </h3>
              <button
                type="button"
                onClick={() => setBlogModal(false)}
                className="p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">URL *</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={blogUrl}
                  onChange={(e) => setBlogUrl(e.target.value)}
                  placeholder="https://velog.io/..."
                  className="flex-1 border border-[var(--border)] rounded px-3 py-2"
                />
                {getIdToken && (
                  <button
                    type="button"
                    disabled={ogParsing || !blogUrl.trim()}
                    onClick={handleParseOg}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded border border-[var(--border)] bg-[#F5F2EB] text-[var(--navy)] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Wand2 size={12} aria-hidden="true" />
                    {ogParsing ? '파싱...' : 'OG'}
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">제목 *</label>
              <input
                required
                value={blogTitle}
                onChange={(e) => setBlogTitle(e.target.value)}
                className="w-full border border-[var(--border)] rounded px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">플랫폼</label>
                <input
                  value={blogPlatform}
                  onChange={(e) => setBlogPlatform(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">작성일</label>
                <input
                  type="date"
                  required
                  value={blogDate}
                  onChange={(e) => setBlogDate(e.target.value)}
                  className="w-full border border-[var(--border)] rounded px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">연결 프로젝트 (선택)</label>
              <select
                value={blogProjectId}
                onChange={(e) => setBlogProjectId(e.target.value)}
                className="w-full border border-[var(--border)] rounded px-2.5 py-2 bg-white"
              >
                <option value="">연결 안 함</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.quarter}] {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">태그 (쉼표 구분)</label>
              <input
                value={blogTags}
                onChange={(e) => setBlogTags(e.target.value)}
                placeholder="CFD, HVAC, EnergyPlus"
                className="w-full border border-[var(--border)] rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">요약</label>
              <textarea
                rows={2}
                value={blogSummary}
                onChange={(e) => setBlogSummary(e.target.value)}
                className="w-full border border-[var(--border)] rounded px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setBlogModal(false)}
                className="px-3.5 py-1.5 rounded border border-[var(--border)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded bg-[var(--navy)] text-white font-semibold cursor-pointer"
              >
                <Check size={14} aria-hidden="true" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
