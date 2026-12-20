'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, User } from 'lucide-react';
import { Sidebar } from '@/components/Sidebar';
import { TimelineSection } from '@/components/TimelineSection';
import { ArchiveSections } from '@/components/ArchiveSections';
import {
  CvDiamondDivider,
  CvNameAccentBar,
  CvSheetSkeleton,
  CvWaveFooter,
  formatLoadErrorMessage,
} from '@/components/CvPrimitives';
import { fetchCvBundle } from '@/lib/firestore-data';
import { computeSkillUsageMap, isCredentialExpired } from '@/lib/cv-utils';
import { applyThemeToDocument } from '@/lib/theme';
import { DEFAULT_PROFILE, DEFAULT_THEME_CONFIG, type CvBundle } from '@/types/cv';

export default function ExportCvPage() {
  const [bundle, setBundle] = useState<CvBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cvUrl, setCvUrl] = useState('https://engineer-cv-timeline.cloud.run/');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setCvUrl(`${window.location.origin}/`);
    }
    // Public A4 CV export strictly fetches public records ONLY (never includes confidential project_reviews)
    fetchCvBundle(false)
      .then((data) => {
        setBundle(data);
        applyThemeToDocument(data.profile?.theme_config || DEFAULT_THEME_CONFIG);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'CV 데이터를 불러오지 못했습니다.')
      )
      .finally(() => setLoading(false));
  }, []);

  const profile = bundle?.profile || DEFAULT_PROFILE;

  const skillUsageMap = useMemo(
    () => computeSkillUsageMap(bundle?.projects || []),
    [bundle]
  );

  const activeLanguageCreds = useMemo(() => {
    return (bundle?.credentials || []).filter(
      (c) => c.type === 'english' && !isCredentialExpired(c)
    );
  }, [bundle]);

  const activeCredentials = useMemo(() => {
    return (bundle?.credentials || []).filter(
      (c) => !(c.type === 'english' && isCredentialExpired(c))
    );
  }, [bundle]);

  if (loading) {
    return <CvSheetSkeleton />;
  }

  return (
    <div className="cv-page-shell">
      {/* Compact Floating Toolbar (Hidden on print) */}
      <div className="cv-floating-toolbar no-print" role="toolbar" aria-label="인쇄 도구">
        <Link href="/" className="cv-tool-btn">
          <ArrowLeft size={13} aria-hidden="true" />
          <span>돌아가기</span>
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="cv-tool-btn cv-tool-btn--primary"
        >
          <Printer size={13} aria-hidden="true" />
          <span>A4 PDF 저장</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="no-print max-w-[860px] mx-auto mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900"
        >
          {formatLoadErrorMessage(error)}
        </div>
      )}

      {/* Classic 2-Column A4 Sheet */}
      <div className="cv-sheet">
        <Sidebar
          profile={profile}
          skills={bundle?.skills || []}
          skillUsageMap={skillUsageMap}
          languageCredentials={activeLanguageCreds}
          selectedSkill=""
          onSelectSkill={() => {}}
          cvUrl={cvUrl}
          isOwner={false}
          editorMode={false}
          onSaveProfile={async () => {}}
          readOnly
        />

          <main className="cv-main">
            <header className="cv-header">
              <h1 className="cv-name">{profile.name}</h1>
              <CvNameAccentBar />
              <p className="cv-role">{profile.role}</p>
              {profile.headline && <p className="cv-header-summary">{profile.headline}</p>}
              <CvDiamondDivider />
            </header>

            {profile.bio && (
              <section className="cv-main-section" aria-labelledby="export-objective">
                <div className="cv-main-section-head">
                  <div className="cv-main-heading-group">
                    <span className="cv-main-icon-badge" aria-hidden="true">
                      <User size={16} strokeWidth={1.9} />
                    </span>
                    <h2 id="export-objective" className="cv-main-heading">
                      Career Objective
                      <span className="cv-main-heading-ko">· 커리어 목표</span>
                    </h2>
                  </div>
                </div>
                <div className="cv-section-body">
                  <p className="cv-body-text">{profile.bio}</p>
                </div>
              </section>
            )}

            <TimelineSection
              projects={bundle?.projects || []}
              projectPhotos={bundle?.project_photos || []}
              reviews={{}}
              skills={bundle?.skills || []}
              publicationsPatents={bundle?.publications_patents || []}
              credentials={activeCredentials}
              blogPosts={bundle?.blog_posts || []}
              selectedQuarter=""
              selectedSkill=""
              onUpdateFilter={() => {}}
              isOwner={false}
              editorMode={false}
              onSaveProjectWithReview={async () => {}}
              onSaveReviewOnly={async () => {}}
              onDeleteProject={async () => {}}
              onAddProjectPhoto={async () => {}}
              onDeleteProjectPhoto={async () => {}}
              onOpenLightbox={() => {}}
              onOpenReviewExport={() => {}}
              onNotify={() => {}}
              readOnly
            />

            <ArchiveSections
              profile={profile}
              skills={bundle?.skills || []}
              publicationsPatents={bundle?.publications_patents || []}
              credentials={activeCredentials}
              blogPosts={bundle?.blog_posts || []}
              projects={bundle?.projects || []}
              isOwner={false}
              editorMode={false}
              readOnly
            />
          </main>

          <CvWaveFooter />
        </div>
    </div>
  );
}
