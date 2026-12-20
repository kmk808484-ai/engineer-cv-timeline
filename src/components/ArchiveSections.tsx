'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Edit3,
  ExternalLink,
  FileText,
  Plus,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  encodePubVenue,
  formatDday,
  formatPubVenue,
  getDaysUntilExpiry,
  getEffectiveExpiresAt,
  getPubCategory,
  getTodayIso,
  isCredentialExpired,
  isCredentialExpiringSoon,
  type PubCategory,
} from '@/lib/cv-utils';
import {
  PUB_STATUS_LABELS,
  type BlogPost,
  type Credential,
  type CredentialType,
  type Project,
  type PublicationPatent,
  type PubPatentStatus,
} from '@/types/cv';

interface ArchiveSectionsProps {
  publicationsPatents: PublicationPatent[];
  credentials: Credential[];
  blogPosts: BlogPost[];
  projects: Project[];
  isOwner: boolean;
  editorMode: boolean;
  getIdToken: () => Promise<string | null>;
  onSavePub: (
    input: Omit<PublicationPatent, 'id' | 'updated_at'> & { id?: string }
  ) => Promise<void>;
  onDeletePub: (id: string) => Promise<void>;
  onSaveCred: (input: Omit<Credential, 'id' | 'updated_at'> & { id?: string }) => Promise<void>;
  onDeleteCred: (id: string) => Promise<void>;
  onSaveBlog: (input: Omit<BlogPost, 'id' | 'updated_at'> & { id?: string }) => Promise<void>;
  onDeleteBlog: (id: string) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ArchiveSections({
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
}: ArchiveSectionsProps) {
  const [saving, setSaving] = useState(false);

  // Publication/Patent/Conference modal
  const [pubModal, setPubModal] = useState(false);
  const [pubId, setPubId] = useState('');
  const [pubCategory, setPubCategory] = useState<PubCategory>('patent');
  const [pubTitle, setPubTitle] = useState('');
  const [pubVenue, setPubVenue] = useState('');
  const [pubStatus, setPubStatus] = useState<PubPatentStatus>('pending');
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

  // Grouped archive lists (Order: 특허 -> 자격증 -> 논문 -> 학술대회 -> 어학 -> 블로그)
  const patents = publicationsPatents.filter((p) => getPubCategory(p) === 'patent');
  const papers = publicationsPatents.filter((p) => getPubCategory(p) === 'paper');
  const conferences = publicationsPatents.filter((p) => getPubCategory(p) === 'conference');
  const certs = credentials.filter((c) => c.type === 'cert');
  const languages = credentials.filter((c) => c.type === 'english');

  // Pub handlers
  const openAddPub = (defaultCategory: PubCategory) => {
    setPubId('');
    setPubCategory(defaultCategory);
    setPubTitle('');
    setPubVenue('');
    setPubStatus(
      defaultCategory === 'patent'
        ? 'pending'
        : defaultCategory === 'conference'
          ? 'registered'
          : 'submitted'
    );
    setPubRole(
      defaultCategory === 'patent'
        ? '주발명자'
        : defaultCategory === 'conference'
          ? '발표자 / 제1저자'
          : '제1저자'
    );
    setPubUrl('');
    setPubDate(getTodayIso());
    setPubIsPublic(true);
    setPubModal(true);
  };

  const openEditPub = (p: PublicationPatent) => {
    setPubId(p.id);
    setPubCategory(getPubCategory(p));
    setPubTitle(p.title);
    setPubVenue(formatPubVenue(p.venue_or_number));
    setPubStatus(p.status);
    setPubRole(p.author_role);
    setPubUrl(p.url || '');
    setPubDate(p.published_at);
    setPubIsPublic(p.is_public);
    setPubModal(true);
  };

  const handleSubmitPub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim()) return;
    setSaving(true);
    try {
      const storageType = pubCategory === 'patent' ? 'patent' : 'paper';
      const label =
        pubCategory === 'patent' ? '특허' : pubCategory === 'conference' ? '학술대회' : '논문';
      await onSavePub({
        id: pubId || undefined,
        type: storageType,
        title: pubTitle.trim(),
        venue_or_number: encodePubVenue(pubCategory, pubVenue),
        status: pubStatus,
        author_role: pubRole.trim() || '저자',
        url: pubUrl.trim(),
        published_at: pubDate,
        is_public: pubIsPublic,
      });
      setPubModal(false);
      onNotify(`${label} 항목을 저장했습니다.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  // Cred handlers
  const openAddCred = (defaultType: CredentialType) => {
    setCredId('');
    setCredType(defaultType);
    setCredName('');
    setCredIssuer('');
    setCredScore('');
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
    if (!credName.trim()) return;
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
      onNotify(credType === 'english' ? '어학 성적을 저장했습니다.' : '자격증 정보를 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  // Blog handlers
  const openAddBlog = () => {
    setBlogId('');
    setBlogUrl('');
    setBlogTitle('');
    setBlogPlatform('');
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
    setBlogSummary(b.summary);
    setBlogProjectId(b.project_id || '');
    setBlogModal(true);
  };

  const handleParseOg = async () => {
    if (!blogUrl.trim()) return;
    setOgParsing(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('인증 토큰을 가져올 수 없습니다.');
      const res = await fetch('/api/og', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: blogUrl.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'OG 파싱 실패');
      if (json.title) setBlogTitle(json.title);
      if (json.summary) setBlogSummary(json.summary);
      if (json.platform) setBlogPlatform(json.platform);
      onNotify('OG 메타정보를 자동으로 채웠습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'OG 자동 파싱 오류', true);
    } finally {
      setOgParsing(false);
    }
  };

  const handleSubmitBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blogTitle.trim() || !blogUrl.trim()) return;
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
      onNotify('기술 블로그 글을 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const renderPubSection = (
    sectionId: string,
    title: string,
    category: PubCategory,
    items: PublicationPatent[],
    venueHeader: string,
    emptyText: string
  ) => {
    if (!editorMode && items.length === 0) return null;
    const badgeClass =
      category === 'patent'
        ? 'bg-[#F0FDFA] text-[#0F766E]'
        : category === 'conference'
          ? 'bg-amber-50 text-amber-800'
          : 'bg-[var(--accent-soft)] text-[var(--accent-text)]';
    const badgeLabel =
      category === 'patent' ? '특허' : category === 'conference' ? '학술대회' : '논문';

    return (
      <section id={sectionId} className="scroll-mt-24">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="heading-scaled-lg font-bold text-[var(--text-primary)] tracking-tight">
              {title}
            </h2>
            <span className="mono-scaled text-[var(--text-muted)] tabular-nums">
              {items.length}건
            </span>
          </div>
          {isOwner && editorMode && (
            <button
              type="button"
              onClick={() => openAddPub(category)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-white hover:bg-[var(--accent-text)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              추가
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-white border border-[var(--border-color)] rounded-[10px] p-5 text-xs text-[var(--text-muted)]">
            {emptyText}
          </div>
        ) : (
          <div className="bg-white border border-[var(--border-color)] rounded-[10px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] bg-[var(--bg-page)]">
                  <th className="py-3 px-4 mono-scaled font-semibold text-[var(--text-muted)]">
                    구분
                  </th>
                  <th className="py-3 px-4 mono-scaled font-semibold text-[var(--text-muted)]">
                    {venueHeader}
                  </th>
                  <th className="py-3 px-4 mono-scaled font-semibold text-[var(--text-muted)]">
                    상태
                  </th>
                  <th className="py-3 px-4 mono-scaled font-semibold text-[var(--text-muted)]">
                    역할
                  </th>
                  <th className="py-3 px-4 mono-scaled font-semibold text-[var(--text-muted)]">
                    일자
                  </th>
                  {isOwner && editorMode && <th className="py-3 px-3 w-20" />}
                </tr>
              </thead>
              <tbody>
                {items.map((pub) => (
                  <tr
                    key={pub.id}
                    className="border-b border-[var(--border-color)] last:border-b-0 hover:bg-[var(--bg-surface-hover)]"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeClass}`}
                      >
                        {badgeLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                        {pub.url ? (
                          <a
                            href={pub.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 hover:text-[var(--accent)] hover:underline"
                          >
                            {pub.title}
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        ) : (
                          <span>{pub.title}</span>
                        )}
                        {!pub.is_public && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-100 text-amber-800">
                            비공개
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 mono-scaled text-[var(--text-muted)]">
                        {formatPubVenue(pub.venue_or_number)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-pill)] text-[var(--text-secondary)]">
                        {PUB_STATUS_LABELS[pub.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {pub.author_role}
                    </td>
                    <td className="py-3.5 px-4 mono-scaled text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                      {pub.published_at}
                    </td>
                    {isOwner && editorMode && (
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditPub(pub)}
                            className="p-1 rounded border border-[var(--border-color)] text-[var(--text-secondary)] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm('삭제할까요?')) return;
                              await onDeletePub(pub.id);
                            }}
                            className="p-1 rounded border border-[var(--border-color)] text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  };

  const renderCredSection = (
    sectionId: string,
    title: string,
    type: CredentialType,
    items: Credential[],
    emptyText: string
  ) => {
    if (!editorMode && items.length === 0) return null;

    return (
      <section id={sectionId} className="scroll-mt-24">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="heading-scaled-lg font-bold text-[var(--text-primary)] tracking-tight">
              {title}
            </h2>
            <span className="mono-scaled text-[var(--text-muted)] tabular-nums">
              {items.length}건
            </span>
          </div>
          {isOwner && editorMode && (
            <button
              type="button"
              onClick={() => openAddCred(type)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-white hover:bg-[var(--accent-text)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              추가
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-white border border-[var(--border-color)] rounded-[10px] p-5 text-xs text-[var(--text-muted)]">
            {emptyText}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((c) => {
              const exp = getEffectiveExpiresAt(c);
              const days = getDaysUntilExpiry(c);
              const expired = isCredentialExpired(c);
              const soon = isCredentialExpiringSoon(c);
              return (
                <article
                  key={c.id}
                  className={`bg-white border border-[var(--border-color)] rounded-[10px] p-4 flex flex-col justify-between ${
                    expired ? 'opacity-65' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.type === 'english'
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'bg-[#F0FDFA] text-[#0F766E]'
                        }`}
                      >
                        {c.type === 'english' ? '어학' : '국가기술자격'}
                      </span>

                      {exp ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full mono-scaled font-semibold ${
                            expired
                              ? 'bg-red-100 text-red-700'
                              : soon
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[var(--bg-pill)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {soon && <AlertTriangle className="w-3 h-3" />}
                          {formatDday(days)}
                        </span>
                      ) : (
                        <span className="mono-scaled text-[var(--text-muted)]">영구</span>
                      )}
                    </div>

                    <h3 className="font-bold text-[var(--text-primary)] leading-snug">
                      {c.name}
                    </h3>
                    <p className="mt-1 text-base font-bold font-mono text-[var(--accent-text)]">
                      {c.score_or_grade}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {c.issuer} · 취득 {c.acquired_at}
                      {exp ? ` (~${exp})` : ''}
                    </p>
                  </div>

                  {isOwner && editorMode && (
                    <div className="mt-3 pt-2.5 border-t border-[var(--border-color)] flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditCred(c)}
                        className="p-1 rounded border border-[var(--border-color)] text-[var(--text-secondary)] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm('삭제할까요?')) return;
                          await onDeleteCred(c.id);
                        }}
                        className="p-1 rounded border border-[var(--border-color)] text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-12">
      {/* 1. Patents */}
      {renderPubSection(
        'section-patents',
        '특허',
        'patent',
        patents,
        '발명 명칭 · 출원/등록번호',
        '등록된 특허가 없습니다.'
      )}

      {/* 2. Certifications */}
      {renderCredSection(
        'section-certs',
        '자격증',
        'cert',
        certs,
        '등록된 자격증이 없습니다.'
      )}

      {/* 3. Papers */}
      {renderPubSection(
        'section-papers',
        '논문',
        'paper',
        papers,
        '논문 제목 · 저널/DOI',
        '등록된 논문이 없습니다.'
      )}

      {/* 4. Conferences */}
      {renderPubSection(
        'section-conferences',
        '학술대회',
        'conference',
        conferences,
        '발표 제목 · 학술대회명',
        '등록된 학술대회 발표가 없습니다.'
      )}

      {/* 5. Languages */}
      {renderCredSection(
        'section-languages',
        '어학 성적',
        'english',
        languages,
        '등록된 어학 성적이 없습니다.'
      )}

      {/* 3. Technical Blog */}
      {(editorMode || blogPosts.length > 0) && (
        <section id="section-blog" className="scroll-mt-24">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-baseline gap-2.5">
              <h2 className="heading-scaled-lg font-bold text-[var(--text-primary)] tracking-tight">
                기술 블로그 아카이브
              </h2>
              <span className="mono-scaled text-[var(--text-muted)] tabular-nums">
                {blogPosts.length}편
              </span>
            </div>
            {isOwner && editorMode && (
              <button
                type="button"
                onClick={openAddBlog}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-white hover:bg-[var(--accent-text)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                글 추가
              </button>
            )}
          </div>

          {blogPosts.length === 0 ? (
            <div className="bg-white border border-[var(--border-color)] rounded-[10px] p-5 text-xs text-[var(--text-muted)]">
              등록된 기술 블로그 글이 없습니다.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {blogPosts.map((post) => {
                const linkedProj = projects.find((p) => p.id === post.project_id);
                return (
                  <article
                    key={post.id}
                    className="bg-white border border-[var(--border-color)] hover:border-[var(--accent)] rounded-[10px] p-4 flex flex-col justify-between transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mono-scaled text-[var(--text-muted)] mb-1.5">
                        <span className="font-semibold text-[var(--accent-text)]">
                          {post.platform || 'Tech Blog'}
                        </span>
                        <span className="tabular-nums">{post.published_at}</span>
                      </div>
                      <a
                        href={post.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group font-bold text-[var(--text-primary)] hover:text-[var(--accent)] leading-snug flex items-start justify-between gap-2"
                      >
                        <span>{post.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-1 text-[var(--text-muted)]" />
                      </a>
                      {post.summary && (
                        <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                          {post.summary}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[var(--border-color)] flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {linkedProj && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#F0FDFA] text-[#0F766E]">
                            <FileText className="w-2.5 h-2.5" />
                            {linkedProj.quarter}
                          </span>
                        )}
                        {(post.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--bg-pill)] text-[var(--text-secondary)]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      {isOwner && editorMode && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditBlog(post)}
                            className="p-1 rounded border border-[var(--border-color)] text-[var(--text-secondary)] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm('삭제할까요?')) return;
                              await onDeleteBlog(post.id);
                            }}
                            className="p-1 rounded border border-[var(--border-color)] text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Publication/Patent Modal */}
      {pubModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitPub}
            className="w-full max-w-md bg-white rounded-[12px] border border-[var(--border-color)] p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-color)]">
              <h3 className="text-sm font-bold">
                {pubId ? '연구 실적 · 특허 수정' : '연구 실적 · 특허 추가'}
              </h3>
              <button type="button" onClick={() => setPubModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">구분</label>
                <select
                  value={pubCategory}
                  onChange={(e) => setPubCategory(e.target.value as PubCategory)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
                >
                  <option value="patent">특허</option>
                  <option value="paper">논문</option>
                  <option value="conference">학술대회</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">상태</label>
                <select
                  value={pubStatus}
                  onChange={(e) => setPubStatus(e.target.value as PubPatentStatus)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
                >
                  {Object.entries(PUB_STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">제목 *</label>
              <input
                required
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">
                {pubCategory === 'patent'
                  ? '출원 · 등록번호'
                  : pubCategory === 'conference'
                    ? '학술대회명'
                    : '저널명 / DOI'}
              </label>
              <input
                value={pubVenue}
                onChange={(e) => setPubVenue(e.target.value)}
                placeholder={
                  pubCategory === 'patent'
                    ? '대한민국 특허청 · 10-2026-0098412'
                    : pubCategory === 'conference'
                      ? '대한설비공학회 2026 하계학술발표대회'
                      : 'Applied Thermal Engineering (SCIE) · DOI: ...'
                }
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">저자 / 발명자 역할</label>
                <input
                  value={pubRole}
                  onChange={(e) => setPubRole(e.target.value)}
                  className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">일자 *</label>
                <input
                  type="date"
                  required
                  value={pubDate}
                  onChange={(e) => setPubDate(e.target.value)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">링크 URL (선택)</label>
              <input
                type="url"
                value={pubUrl}
                onChange={(e) => setPubUrl(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pubIsPublic}
                onChange={(e) => setPubIsPublic(e.target.checked)}
              />
              공개 CV 표시 (해제 시 고과 전용)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPubModal(false)}
                className="px-3.5 py-2 rounded-md border border-[var(--border-color)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-md bg-[var(--accent)] text-white font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Credential Modal */}
      {credModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCred}
            className="w-full max-w-md bg-white rounded-[12px] border border-[var(--border-color)] p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-color)]">
              <h3 className="text-sm font-bold">{credId ? '자격 · 어학 수정' : '자격 · 어학 추가'}</h3>
              <button type="button" onClick={() => setCredModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">구분</label>
                <select
                  value={credType}
                  onChange={(e) => setCredType(e.target.value as CredentialType)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
                >
                  <option value="english">영어 어학 (2년 만료)</option>
                  <option value="cert">국가기술자격</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">점수 / 등급 *</label>
                <input
                  required
                  value={credScore}
                  onChange={(e) => setCredScore(e.target.value)}
                  placeholder="IH, 915, 취득"
                  className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">명칭 *</label>
              <input
                required
                value={credName}
                onChange={(e) => setCredName(e.target.value)}
                placeholder="공조냉동기계기사, OPIc (English)"
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">발급기관</label>
              <input
                value={credIssuer}
                onChange={(e) => setCredIssuer(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">취득일 *</label>
                <input
                  type="date"
                  required
                  value={credAcquired}
                  onChange={(e) => setCredAcquired(e.target.value)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">만료일 (어학 미입력 시 +2년)</label>
                <input
                  type="date"
                  value={credExpires}
                  onChange={(e) => setCredExpires(e.target.value)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">자격/성적 번호 (선택)</label>
              <input
                value={credNo}
                onChange={(e) => setCredNo(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 font-mono text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={credIsPublic}
                onChange={(e) => setCredIsPublic(e.target.checked)}
              />
              공개 CV 표시
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCredModal(false)}
                className="px-3.5 py-2 rounded-md border border-[var(--border-color)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-md bg-[var(--accent)] text-white font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Blog Modal with OG auto-parsing */}
      {blogModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitBlog}
            className="w-full max-w-md bg-white rounded-[12px] border border-[var(--border-color)] p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-color)]">
              <h3 className="text-sm font-bold">{blogId ? '블로그 글 수정' : '블로그 글 추가'}</h3>
              <button type="button" onClick={() => setBlogModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold mb-1">글 URL *</label>
              <div className="flex gap-1.5">
                <input
                  type="url"
                  required
                  value={blogUrl}
                  onChange={(e) => setBlogUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={ogParsing || !blogUrl.trim()}
                  onClick={handleParseOg}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[var(--accent)] text-white font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {ogParsing ? '파싱...' : 'OG 추출'}
                </button>
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">제목 *</label>
              <input
                required
                value={blogTitle}
                onChange={(e) => setBlogTitle(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">플랫폼</label>
                <input
                  value={blogPlatform}
                  onChange={(e) => setBlogPlatform(e.target.value)}
                  placeholder="Velog, Tistory..."
                  className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">발행일 *</label>
                <input
                  type="date"
                  required
                  value={blogDate}
                  onChange={(e) => setBlogDate(e.target.value)}
                  className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">요약</label>
              <textarea
                rows={2}
                value={blogSummary}
                onChange={(e) => setBlogSummary(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">태그 (쉼표 구분)</label>
              <input
                value={blogTags}
                onChange={(e) => setBlogTags(e.target.value)}
                placeholder="ANSYS Fluent, CFD, HVAC"
                className="w-full border border-[var(--border-color)] rounded-md px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">연결 프로젝트 (선택)</label>
              <select
                value={blogProjectId}
                onChange={(e) => setBlogProjectId(e.target.value)}
                className="w-full border border-[var(--border-color)] rounded-md px-2.5 py-2 bg-white text-sm"
              >
                <option value="">연결 안 함</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.quarter}] {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBlogModal(false)}
                className="px-3.5 py-2 rounded-md border border-[var(--border-color)] cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-md bg-[var(--accent)] text-white font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
