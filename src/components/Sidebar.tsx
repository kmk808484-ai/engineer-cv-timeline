'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  Check,
  Edit3,
  Github,
  Globe,
  Lock,
  LogOut,
  Mail,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { compressImageToDataUrl } from '@/lib/theme';
import { formatDday, getDaysUntilExpiry } from '@/lib/cv-utils';
import type { Credential, Profile, Skill } from '@/types/cv';

export interface TocItem {
  id: string;
  label: string;
}

interface SidebarProps {
  profile: Profile;
  primaryEnglish: Credential | null;
  paperCount: number;
  conferenceCount: number;
  patentCount: number;
  topCoreSkills: Skill[];
  selectedSkill: string;
  onSelectSkill: (skillName: string) => void;
  tocItems: TocItem[];
  activeSection: string;
  isOwner: boolean;
  editorMode: boolean;
  onToggleEditorMode: () => void;
  onSaveProfile: (next: Omit<Profile, 'updated_at'>) => Promise<void>;
  onSignOut: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function Sidebar({
  profile,
  primaryEnglish,
  paperCount,
  conferenceCount,
  patentCount,
  topCoreSkills,
  selectedSkill,
  onSelectSkill,
  tocItems,
  activeSection,
  isOwner,
  editorMode,
  onToggleEditorMode,
  onSaveProfile,
  onSignOut,
  onNotify,
}: SidebarProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [editingInfo, setEditingInfo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.role);
  const [email, setEmail] = useState(profile.email);
  const [githubUrl, setGithubUrl] = useState(profile.github_url);
  const [blogUrl, setBlogUrl] = useState(profile.blog_url);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const openInlineEdit = () => {
    setName(profile.name);
    setRole(profile.role);
    setEmail(profile.email);
    setGithubUrl(profile.github_url);
    setBlogUrl(profile.blog_url);
    setEditingInfo(true);
  };

  const handleSaveInline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        ...profile,
        name: name.trim(),
        role: role.trim(),
        email: email.trim(),
        github_url: githubUrl.trim(),
        blog_url: blogUrl.trim(),
      });
      setEditingInfo(false);
      onNotify('프로필 정보를 저장했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '프로필 저장 실패', true);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 320, 320, 0.85);
      await onSaveProfile({
        ...profile,
        avatar_url: dataUrl,
      });
      onNotify('프로필 사진을 업데이트했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '사진 업로드 실패', true);
    } finally {
      setUploadingAvatar(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleResetAvatar = async () => {
    setUploadingAvatar(true);
    try {
      await onSaveProfile({
        ...profile,
        avatar_url: '',
      });
      onNotify('프로필 사진을 초기화했습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '초기화 실패', true);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const initials = (profile.name || 'CV').slice(0, 2);

  return (
    <>
      {/* Mobile Compact Header (<1024px) */}
      <header
        className="no-print lg:hidden sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          color: 'var(--sidebar-text)',
          borderColor: 'var(--sidebar-border)',
        }}
      >
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-full shrink-0 overflow-hidden flex items-center justify-center font-bold text-sm"
              style={{ backgroundColor: 'var(--sidebar-pill)' }}
            >
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{profile.name}</p>
              <p
                className="text-xs truncate"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                {profile.role}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={onToggleEditorMode}
                className="px-2.5 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-opacity"
                style={{
                  backgroundColor: editorMode ? '#0D9488' : 'var(--sidebar-pill)',
                  color: editorMode ? '#FFFFFF' : 'var(--sidebar-text)',
                }}
              >
                {editorMode ? '편집·고과 ON' : '편집 모드'}
              </button>
            )}
            <Link
              href="/export/cv"
              className="px-2.5 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1"
              style={{
                backgroundColor: 'var(--sidebar-pill)',
                color: 'var(--sidebar-text)',
              }}
            >
              <Printer className="w-3.5 h-3.5" />
              PDF
            </Link>
          </div>
        </div>

        {/* Mobile Horizontal Scroll TOC */}
        <nav
          aria-label="섹션 목차"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto px-4 py-2 border-t"
          style={{ borderColor: 'var(--sidebar-border)' }}
        >
          {tocItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="shrink-0 px-2.5 py-1 rounded-full text-xs transition-colors"
                style={{
                  backgroundColor: active ? 'var(--sidebar-pill)' : 'transparent',
                  color: active ? 'var(--sidebar-text)' : 'var(--sidebar-muted)',
                  fontWeight: active ? 700 : 400,
                }}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </header>

      {/* Desktop Fixed Sidebar (w-72 = 288px, sticky, no-scrollbar, NO inner white card boxes) */}
      <aside
        className="no-print hidden lg:flex lg:flex-col lg:justify-between w-72 shrink-0 sticky top-0 h-screen overflow-y-auto no-scrollbar px-6 py-7"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          color: 'var(--sidebar-text)',
        }}
      >
        <div>
          {/* Avatar + Identity */}
          <div
            className="pb-5 border-b"
            style={{ borderColor: 'var(--sidebar-border)' }}
          >
            <div className="flex items-center gap-3.5">
              <div className="relative group shrink-0">
                <div
                  className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center text-base font-bold"
                  style={{
                    backgroundColor: 'var(--sidebar-pill)',
                    border: '1px solid var(--sidebar-border)',
                  }}
                >
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>

                {isOwner && editorMode && (
                  <>
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => fileRef.current?.click()}
                      title="프로필 사진 업로드 (JPG/PNG)"
                      className="absolute inset-0 rounded-full bg-black/55 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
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

              <div className="min-w-0 flex-1">
                {!editingInfo ? (
                  <div className="group/name">
                    <div className="flex items-center justify-between gap-1">
                      <h2 className="text-lg font-bold tracking-tight truncate">
                        {profile.name}
                      </h2>
                      {isOwner && editorMode && (
                        <button
                          type="button"
                          onClick={openInlineEdit}
                          title="프로필 인라인 수정"
                          className="p-1 rounded hover:opacity-100 opacity-75 cursor-pointer"
                          style={{ color: 'var(--sidebar-text)' }}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p
                      className="text-xs leading-snug mt-0.5"
                      style={{ color: 'var(--sidebar-muted)' }}
                    >
                      {profile.role}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            {isOwner && editorMode && profile.avatar_url && !editingInfo && (
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={handleResetAvatar}
                className="mt-2 inline-flex items-center gap-1 text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                <RotateCcw className="w-3 h-3" />
                사진 초기화
              </button>
            )}

            {/* Inline Profile Editor */}
            {editingInfo && isOwner && editorMode ? (
              <form onSubmit={handleSaveInline} className="mt-4 space-y-2 text-xs">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="이름"
                  className="w-full px-2.5 py-1.5 rounded bg-white text-[#13294B] text-xs font-medium"
                />
                <input
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="직무 타이틀"
                  className="w-full px-2.5 py-1.5 rounded bg-white text-[#13294B] text-xs"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="이메일"
                  className="w-full px-2.5 py-1.5 rounded bg-white text-[#13294B] text-xs"
                />
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="GitHub URL"
                  className="w-full px-2.5 py-1.5 rounded bg-white text-[#13294B] text-xs"
                />
                <input
                  type="url"
                  value={blogUrl}
                  onChange={(e) => setBlogUrl(e.target.value)}
                  placeholder="블로그 URL"
                  className="w-full px-2.5 py-1.5 rounded bg-white text-[#13294B] text-xs"
                />
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded bg-[#2563EB] text-white font-bold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    저장
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingInfo(false)}
                    className="px-2.5 py-1.5 rounded cursor-pointer"
                    style={{ backgroundColor: 'var(--sidebar-pill)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            ) : (
              <div
                className="mt-4 space-y-1.5 text-xs"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                {profile.email && (
                  <a
                    href={`mailto:${profile.email}`}
                    className="flex items-center gap-2 hover:opacity-100 opacity-90 truncate"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{profile.email}</span>
                  </a>
                )}
                <div className="flex items-center gap-3 pt-0.5">
                  {profile.github_url && (
                    <a
                      href={profile.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:opacity-100 opacity-90"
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
                      className="inline-flex items-center gap-1.5 hover:opacity-100 opacity-90"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      블로그
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Compact Static Spec Summary (Directly on sidebar bg, NO inner boxes) */}
          <div
            className="py-5 border-b space-y-3"
            style={{ borderColor: 'var(--sidebar-border)' }}
          >
            <p
              className="mono-scaled uppercase tracking-wider font-semibold"
              style={{ color: 'var(--sidebar-muted)' }}
            >
              핵심 스펙 요약
            </p>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt style={{ color: 'var(--sidebar-muted)' }}>어학 성적</dt>
                <dd className="mono-scaled font-medium tabular-nums text-right">
                  {primaryEnglish
                    ? `${primaryEnglish.name.split(' ')[0]} ${primaryEnglish.score_or_grade} (${formatDday(getDaysUntilExpiry(primaryEnglish))})`
                    : '-'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt style={{ color: 'var(--sidebar-muted)' }}>실적 요약</dt>
                <dd className="mono-scaled font-medium tabular-nums text-right">
                  특허 {patentCount} · 논문 {paperCount} · 학술 {conferenceCount}
                </dd>
              </div>
            </dl>

            {topCoreSkills.length > 0 && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {topCoreSkills.map((sk) => {
                  const active = selectedSkill.toLowerCase() === sk.name.toLowerCase();
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => onSelectSkill(active ? '' : sk.name)}
                      className="px-2 py-0.5 rounded-full text-[11px] font-mono transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? '#2563EB' : 'var(--sidebar-pill)',
                        color: active ? '#FFFFFF' : 'var(--sidebar-text)',
                      }}
                    >
                      {sk.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Scroll-Spy TOC */}
          <nav aria-label="섹션 목차" className="py-5">
            <p
              className="mono-scaled uppercase tracking-wider font-semibold mb-2.5"
              style={{ color: 'var(--sidebar-muted)' }}
            >
              목차
            </p>
            <ul className="space-y-1">
              {tocItems.map((item) => {
                const active = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-md text-[13px] transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--sidebar-pill)' : 'transparent',
                        color: active ? 'var(--sidebar-text)' : 'var(--sidebar-muted)',
                        fontWeight: active ? 700 : 400,
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: active ? '#60A5FA' : 'transparent',
                        }}
                      />
                      <span>{item.label}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Bottom Permission-Based Action Area */}
        <div
          className="pt-5 border-t space-y-2.5"
          style={{ borderColor: 'var(--sidebar-border)' }}
        >
          {isOwner && (
            <button
              type="button"
              onClick={onToggleEditorMode}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              style={{
                backgroundColor: editorMode ? '#0D9488' : 'var(--sidebar-pill)',
                color: editorMode ? '#FFFFFF' : 'var(--sidebar-text)',
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                {editorMode ? '편집자 · 고과 모드' : '대외 CV 모드'}
              </span>
              <span className="font-mono text-[11px] uppercase">
                {editorMode ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          <Link
            href="/export/cv"
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--sidebar-pill)',
              color: 'var(--sidebar-text)',
              border: '1px solid var(--sidebar-border)',
            }}
          >
            <Printer className="w-3.5 h-3.5" />
            A4 경력기술서 PDF 저장
          </Link>

          {isOwner && (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center justify-center gap-1.5 py-1 text-[11px] opacity-75 hover:opacity-100 cursor-pointer"
              style={{ color: 'var(--sidebar-muted)' }}
            >
              <LogOut className="w-3 h-3" />
              관리자 로그아웃
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
