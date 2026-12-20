'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  Database,
  Download,
  Edit3,
  Globe,
  Lock,
  LogOut,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import {
  deleteBlogPost,
  deleteCredential,
  deleteGoal,
  deleteProjectWithReview,
  deletePublicationPatent,
  deleteSkill,
  fetchCvBundle,
  importFullBackup,
  promoteGoalToArchive,
  saveBlogPost,
  saveCredential,
  saveGoal,
  saveProfile,
  saveProjectWithReview,
  savePublicationPatent,
  saveSkill,
  seedSampleData,
} from '@/lib/firestore-data';
import {
  computeSkillUsageMap,
  encodePubVenue,
  formatDday,
  formatPubVenue,
  getCurrentQuarter,
  getDaysUntilExpiry,
  getEffectiveExpiresAt,
  getPubCategory,
  getPubCategoryLabel,
  getTodayIso,
  isCredentialExpired,
  isCredentialExpiringSoon,
  type PubCategory,
} from '@/lib/cv-utils';
import {
  DEFAULT_PROFILE,
  GOAL_CATEGORY_LABELS,
  GOAL_STATUS_LABELS,
  PUB_STATUS_LABELS,
  SKILL_CATEGORIES,
  SKILL_LEVEL_LABELS,
  type BlogPost,
  type Credential,
  type CredentialType,
  type CvBundle,
  type FullBackupPayload,
  type Goal,
  type GoalCategory,
  type GoalStatus,
  type Profile,
  type Project,
  type ProjectStatus,
  type PublicationPatent,
  type PubPatentStatus,
  type Skill,
  type SkillCategory,
} from '@/types/cv';

type AdminTab =
  | 'projects'
  | 'goals'
  | 'skills'
  | 'pubs'
  | 'credentials'
  | 'blog'
  | 'profile';

const TAB_LIST: { id: AdminTab; label: string }[] = [
  { id: 'goals', label: '예정 목표 (승격)' },
  { id: 'projects', label: '프로젝트 · 고과' },
  { id: 'skills', label: 'SW · 기술' },
  { id: 'pubs', label: '특허 · 논문 · 학술' },
  { id: 'credentials', label: '자격 · 어학' },
  { id: 'blog', label: '기술 블로그' },
  { id: 'profile', label: '프로필' },
];

export function AdminDashboard() {
  const searchParams = useSearchParams();
  const { user, isOwner, authReady, signOutOwner } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialTab = (searchParams.get('tab') as AdminTab) || 'projects';
  const [tab, setTab] = useState<AdminTab>(
    TAB_LIST.some((t) => t.id === initialTab) ? initialTab : 'projects'
  );

  const [bundle, setBundle] = useState<CvBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Project + Review combined form state
  const [projSectionTab, setProjSectionTab] = useState<'public' | 'review'>('public');
  const [editingProjId, setEditingProjId] = useState<string>('');
  const [projCreatedAt, setProjCreatedAt] = useState<string>('');
  const [projTitle, setProjTitle] = useState('');
  const [projQuarter, setProjQuarter] = useState(getCurrentQuarter());
  const [projStatus, setProjStatus] = useState<ProjectStatus>('active');
  const [projRole, setProjRole] = useState('');
  const [projSummary, setProjSummary] = useState('');
  const [projImpact, setProjImpact] = useState('');
  const [projSkillIds, setProjSkillIds] = useState<string[]>([]);
  const [projIsPublic, setProjIsPublic] = useState(true);
  const [revKpiTarget, setRevKpiTarget] = useState('');
  const [revKpiActual, setRevKpiActual] = useState('');
  const [revContribution, setRevContribution] = useState(50);
  const [revTroubleshooting, setRevTroubleshooting] = useState('');
  const [revManagerNote, setRevManagerNote] = useState('');

  // Goal form state
  const [editingGoalId, setEditingGoalId] = useState('');
  const [goalCategory, setGoalCategory] = useState<GoalCategory>('patent');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalQuarter, setGoalQuarter] = useState('2027-Q1');
  const [goalStatus, setGoalStatus] = useState<GoalStatus>('planned');
  const [goalIsPublic, setGoalIsPublic] = useState(true);
  const [goalPromotedRefId, setGoalPromotedRefId] = useState('');
  const [goalPromotedCol, setGoalPromotedCol] = useState('');

  // Skill form state
  const [editingSkillId, setEditingSkillId] = useState('');
  const [skillCategory, setSkillCategory] = useState<SkillCategory>('SW');
  const [skillName, setSkillName] = useState('');
  const [skillLevel, setSkillLevel] = useState(3);
  const [skillLastQuarter, setSkillLastQuarter] = useState(getCurrentQuarter());

  // Publication/Patent/Conference form state
  const [editingPubId, setEditingPubId] = useState('');
  const [pubCategory, setPubCategory] = useState<PubCategory>('patent');
  const [pubTitle, setPubTitle] = useState('');
  const [pubVenue, setPubVenue] = useState('');
  const [pubStatus, setPubStatus] = useState<PubPatentStatus>('pending');
  const [pubAuthorRole, setPubAuthorRole] = useState('');
  const [pubUrl, setPubUrl] = useState('');
  const [pubDate, setPubDate] = useState(getTodayIso());
  const [pubIsPublic, setPubIsPublic] = useState(true);

  // Credential form state
  const [editingCredId, setEditingCredId] = useState('');
  const [credType, setCredType] = useState<CredentialType>('english');
  const [credName, setCredName] = useState('');
  const [credIssuer, setCredIssuer] = useState('');
  const [credScore, setCredScore] = useState('');
  const [credAcquired, setCredAcquired] = useState(getTodayIso());
  const [credExpires, setCredExpires] = useState('');
  const [credNo, setCredNo] = useState('');
  const [credIsPublic, setCredIsPublic] = useState(true);

  // Blog form state
  const [editingBlogId, setEditingBlogId] = useState('');
  const [blogUrl, setBlogUrl] = useState('');
  const [blogTitle, setBlogTitle] = useState('');
  const [blogPlatform, setBlogPlatform] = useState('');
  const [blogDate, setBlogDate] = useState(getTodayIso());
  const [blogTags, setBlogTags] = useState('');
  const [blogSummary, setBlogSummary] = useState('');
  const [blogProjectId, setBlogProjectId] = useState('');
  const [ogParsing, setOgParsing] = useState(false);

  // Profile form state
  const [prof, setProf] = useState<Omit<Profile, 'updated_at'>>({
    name: DEFAULT_PROFILE.name,
    role: DEFAULT_PROFILE.role,
    headline: DEFAULT_PROFILE.headline,
    bio: DEFAULT_PROFILE.bio,
    years_exp: DEFAULT_PROFILE.years_exp,
    email: DEFAULT_PROFILE.email,
    github_url: DEFAULT_PROFILE.github_url,
    blog_url: DEFAULT_PROFILE.blog_url,
    location: DEFAULT_PROFILE.location,
    avatar_url: DEFAULT_PROFILE.avatar_url,
    theme_config: DEFAULT_PROFILE.theme_config,
  });

  const showNotice = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
  };

  const loadData = useCallback(async () => {
    if (!isOwner) return;
    setLoading(true);
    try {
      const data = await fetchCvBundle(true);
      setBundle(data);
      if (data.profile) {
        setProf({
          name: data.profile.name,
          role: data.profile.role,
          headline: data.profile.headline || DEFAULT_PROFILE.headline,
          bio: data.profile.bio || '',
          years_exp: data.profile.years_exp || DEFAULT_PROFILE.years_exp,
          email: data.profile.email || '',
          github_url: data.profile.github_url || '',
          blog_url: data.profile.blog_url || '',
          location: data.profile.location || '',
          avatar_url: data.profile.avatar_url || '',
          theme_config: data.profile.theme_config || DEFAULT_PROFILE.theme_config,
        });
      }
    } catch (err) {
      showNotice(
        'err',
        `데이터 로드 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      );
    } finally {
      setLoading(false);
    }
  }, [isOwner]);

  useEffect(() => {
    if (!authReady) return;
    if (!isOwner) {
      setLoading(false);
      return;
    }
    loadData();
  }, [authReady, isOwner, loadData]);

  const skillUsageMap = useMemo(
    () => computeSkillUsageMap(bundle?.projects || []),
    [bundle]
  );

  // Reset helpers
  const resetProjectForm = () => {
    setEditingProjId('');
    setProjCreatedAt('');
    setProjTitle('');
    setProjQuarter(getCurrentQuarter());
    setProjStatus('active');
    setProjRole('');
    setProjSummary('');
    setProjImpact('');
    setProjSkillIds([]);
    setProjIsPublic(true);
    setRevKpiTarget('');
    setRevKpiActual('');
    setRevContribution(50);
    setRevTroubleshooting('');
    setRevManagerNote('');
    setProjSectionTab('public');
  };

  const startEditProject = (p: Project) => {
    const rev = bundle?.reviews[p.id];
    setEditingProjId(p.id);
    setProjCreatedAt(p.created_at);
    setProjTitle(p.title);
    setProjQuarter(p.quarter);
    setProjStatus(p.status);
    setProjRole(p.role);
    setProjSummary(p.summary_public);
    setProjImpact(p.impact_public);
    setProjSkillIds(p.skill_ids || []);
    setProjIsPublic(p.is_public);
    setRevKpiTarget(rev?.kpi_target || '');
    setRevKpiActual(rev?.kpi_actual || '');
    setRevContribution(rev?.contribution_pct ?? 50);
    setRevTroubleshooting(rev?.troubleshooting || '');
    setRevManagerNote(rev?.manager_note || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim() || !/^\d{4}-Q[1-4]$/.test(projQuarter.trim())) {
      showNotice('err', '프로젝트명과 분기(예: 2026-Q4)를 올바르게 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      await saveProjectWithReview(
        {
          id: editingProjId || undefined,
          created_at: projCreatedAt || undefined,
          title: projTitle,
          quarter: projQuarter,
          status: projStatus,
          role: projRole || '엔지니어',
          summary_public: projSummary,
          impact_public: projImpact,
          skill_ids: projSkillIds,
          is_public: projIsPublic,
        },
        {
          kpi_target: revKpiTarget,
          kpi_actual: revKpiActual,
          contribution_pct: revContribution,
          troubleshooting: revTroubleshooting,
          manager_note: revManagerNote,
        }
      );
      showNotice('ok', '프로젝트와 비공개 고과 기록을 저장했습니다.');
      resetProjectForm();
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '저장 실패');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm('이 프로젝트와 연결된 고과 기록을 모두 삭제할까요?')) return;
    setBusy(true);
    try {
      await deleteProjectWithReview(id);
      showNotice('ok', '프로젝트를 삭제했습니다.');
      if (editingProjId === id) resetProjectForm();
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '삭제 실패');
    } finally {
      setBusy(false);
    }
  };

  // Goal handlers
  const resetGoalForm = () => {
    setEditingGoalId('');
    setGoalCategory('patent');
    setGoalTitle('');
    setGoalQuarter('2027-Q1');
    setGoalStatus('planned');
    setGoalIsPublic(true);
    setGoalPromotedRefId('');
    setGoalPromotedCol('');
  };

  const startEditGoal = (g: Goal) => {
    setEditingGoalId(g.id);
    setGoalCategory(g.category);
    setGoalTitle(g.title);
    setGoalQuarter(g.target_quarter);
    setGoalStatus(g.status);
    setGoalIsPublic(g.is_public);
    setGoalPromotedRefId(g.promoted_ref_id || '');
    setGoalPromotedCol(g.promoted_collection || '');
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim() || !/^\d{4}-Q[1-4]$/.test(goalQuarter.trim())) {
      showNotice('err', '목표 제목과 목표 분기(예: 2027-Q1)를 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      await saveGoal({
        id: editingGoalId || undefined,
        category: goalCategory,
        title: goalTitle,
        target_quarter: goalQuarter,
        status: goalStatus,
        note: '',
        is_public: goalIsPublic,
        promoted_ref_id: goalPromotedRefId,
        promoted_collection: goalPromotedCol,
      });
      showNotice('ok', '목표 로드맵을 저장했습니다.');
      resetGoalForm();
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '저장 실패');
    } finally {
      setBusy(false);
    }
  };

  const handlePromoteGoal = async (g: Goal) => {
    if (g.promoted_ref_id) {
      showNotice('err', '이미 아카이브로 이관된 목표입니다.');
      return;
    }
    setBusy(true);
    try {
      const res = await promoteGoalToArchive(g);
      showNotice(
        'ok',
        `"${g.title}" 목표를 달성 처리하고 ${res.targetCollection} 아카이브에 초안을 생성했습니다.`
      );
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '이관 실패');
    } finally {
      setBusy(false);
    }
  };

  // Skill handlers
  const resetSkillForm = () => {
    setEditingSkillId('');
    setSkillCategory('SW');
    setSkillName('');
    setSkillLevel(3);
    setSkillLastQuarter(getCurrentQuarter());
  };

  const startEditSkill = (s: Skill) => {
    setEditingSkillId(s.id);
    setSkillCategory(s.category);
    setSkillName(s.name);
    setSkillLevel(s.level);
    setSkillLastQuarter(s.last_used_quarter);
  };

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    setBusy(true);
    try {
      await saveSkill({
        id: editingSkillId || undefined,
        category: skillCategory,
        name: skillName,
        level: skillLevel,
        last_used_quarter: skillLastQuarter,
      });
      showNotice('ok', 'SW·기술 항목을 저장했습니다.');
      resetSkillForm();
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '저장 실패');
    } finally {
      setBusy(false);
    }
  };

  // Pub/Patent/Conference handlers
  const resetPubForm = () => {
    setEditingPubId('');
    setPubCategory('patent');
    setPubTitle('');
    setPubVenue('');
    setPubStatus('pending');
    setPubAuthorRole('');
    setPubUrl('');
    setPubDate(getTodayIso());
    setPubIsPublic(true);
  };

  const startEditPub = (p: PublicationPatent) => {
    setEditingPubId(p.id);
    setPubCategory(getPubCategory(p));
    setPubTitle(p.title);
    setPubVenue(formatPubVenue(p.venue_or_number));
    setPubStatus(p.status);
    setPubAuthorRole(p.author_role);
    setPubUrl(p.url || '');
    setPubDate(p.published_at);
    setPubIsPublic(p.is_public);
  };

  const handleSavePub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim()) return;
    setBusy(true);
    try {
      await savePublicationPatent({
        id: editingPubId || undefined,
        type: pubCategory === 'patent' ? 'patent' : 'paper',
        title: pubTitle,
        venue_or_number: encodePubVenue(pubCategory, pubVenue),
        status: pubStatus,
        author_role: pubAuthorRole || '저자',
        url: pubUrl,
        published_at: pubDate,
        is_public: pubIsPublic,
      });
      showNotice('ok', `${getPubCategoryLabel(pubCategory)} 항목을 저장했습니다.`);
      resetPubForm();
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '저장 실패');
    } finally {
      setBusy(false);
    }
  };

  // Credential handlers
  const resetCredForm = () => {
    setEditingCredId('');
    setCredType('english');
    setCredName('');
    setCredIssuer('');
    setCredScore('');
    setCredAcquired(getTodayIso());
    setCredExpires('');
    setCredNo('');
    setCredIsPublic(true);
  };

  const startEditCred = (c: Credential) => {
    setEditingCredId(c.id);
    setCredType(c.type);
    setCredName(c.name);
    setCredIssuer(c.issuer);
    setCredScore(c.score_or_grade);
    setCredAcquired(c.acquired_at);
    setCredExpires(c.expires_at || '');
    setCredNo(c.cert_no || '');
    setCredIsPublic(c.is_public);
  };

  const handleSaveCred = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credName.trim()) return;
    setBusy(true);
    try {
      await saveCredential({
        id: editingCredId || undefined,
        type: credType,
        name: credName,
        issuer: credIssuer || '-',
        score_or_grade: credScore || '취득',
        acquired_at: credAcquired,
        expires_at: credExpires,
        cert_no: credNo,
        is_public: credIsPublic,
      });
      showNotice('ok', '자격/어학 정보를 저장했습니다.');
      resetCredForm();
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '저장 실패');
    } finally {
      setBusy(false);
    }
  };

  // Blog handlers + OG auto-parsing
  const resetBlogForm = () => {
    setEditingBlogId('');
    setBlogUrl('');
    setBlogTitle('');
    setBlogPlatform('');
    setBlogDate(getTodayIso());
    setBlogTags('');
    setBlogSummary('');
    setBlogProjectId('');
  };

  const startEditBlog = (b: BlogPost) => {
    setEditingBlogId(b.id);
    setBlogUrl(b.url);
    setBlogTitle(b.title);
    setBlogPlatform(b.platform);
    setBlogDate(b.published_at);
    setBlogTags((b.tags || []).join(', '));
    setBlogSummary(b.summary);
    setBlogProjectId(b.project_id || '');
  };

  const handleParseOg = async () => {
    if (!blogUrl.trim() || !user) return;
    setOgParsing(true);
    setNotice(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/og', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ url: blogUrl.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice('err', json.error || 'OG 자동 파싱에 실패했습니다.');
        return;
      }
      if (json.title) setBlogTitle(json.title);
      if (json.summary) setBlogSummary(json.summary);
      if (json.platform) setBlogPlatform(json.platform);
      showNotice('ok', 'OG 메타정보(제목·요약·플랫폼)를 자동으로 불러왔습니다.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'OG 파싱 오류');
    } finally {
      setOgParsing(false);
    }
  };

  const handleSaveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blogTitle.trim() || !blogUrl.trim()) return;
    setBusy(true);
    try {
      await saveBlogPost({
        id: editingBlogId || undefined,
        title: blogTitle,
        url: blogUrl,
        platform: blogPlatform || 'Blog',
        published_at: blogDate,
        tags: blogTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        summary: blogSummary,
        project_id: blogProjectId,
      });
      showNotice('ok', '기술 블로그 글을 저장했습니다.');
      resetBlogForm();
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '저장 실패');
    } finally {
      setBusy(false);
    }
  };

  // Profile save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveProfile(prof);
      showNotice('ok', '프로필 정보를 저장했습니다.');
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '저장 실패');
    } finally {
      setBusy(false);
    }
  };

  // Full JSON Backup Export
  const handleExportJson = () => {
    if (!bundle) return;
    const payload: FullBackupPayload = {
      exported_at: new Date().toISOString(),
      version: '1.0',
      profile: bundle.profile,
      projects: bundle.projects,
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
    a.download = `engineer-cv-backup-${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('ok', '전체 DB(공개 CV + 비공개 고과) JSON 백업 파일을 다운로드했습니다.');
  };

  // JSON Backup Import
  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FullBackupPayload;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.projects)) {
        throw new Error('올바른 CV 백업 JSON 형식이 아닙니다.');
      }
      await importFullBackup({
        profile: parsed.profile || null,
        projects: parsed.projects || [],
        project_reviews: parsed.project_reviews || [],
        skills: parsed.skills || [],
        publications_patents: parsed.publications_patents || [],
        credentials: parsed.credentials || [],
        goals: parsed.goals || [],
        blog_posts: parsed.blog_posts || [],
      });
      showNotice('ok', 'JSON 백업 데이터를 성공적으로 복원했습니다.');
      await loadData();
    } catch (err) {
      showNotice('err', `복원 실패: ${err instanceof Error ? err.message : '오류'}`);
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSeedSample = async () => {
    if (
      !confirm(
        '최근 4분기 엔지니어 샘플 데이터(프로필, 프로젝트 4건 + 고과 4건, 기술 8건, 논문/특허 3건, 자격/어학 4건, 목표 3건, 블로그 2건)를 생성할까요?'
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await seedSampleData();
      showNotice('ok', '최근 4분기 샘플 데이터를 생성했습니다. 메인 CV에서 바로 확인해 보세요!');
      await loadData();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '샘플 생성 실패');
    } finally {
      setBusy(false);
    }
  };

  if (authReady && !isOwner) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#0F172A] p-7 text-center">
          <Lock className="w-6 h-6 text-[#0D9488] mx-auto mb-3" />
          <h1 className="text-lg font-bold text-[#0F172A]">관리자 전용 대시보드</h1>
          <p className="mt-2 text-sm text-[#475569]">
            이 페이지는 단일 관리자 계정으로 로그인해야 접근할 수 있습니다.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Link href="/login" className="px-4 py-2 text-xs font-bold bg-[#0F172A] text-white">
              관리자 로그인
            </Link>
            <Link
              href="/"
              className="px-4 py-2 text-xs font-medium border border-[#CBD5E1] text-[#334155]"
            >
              공개 CV 보기
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-16">
      {/* Top Admin Header */}
      <header className="bg-white border-b-2 border-[#0F172A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-[#0F172A] text-white">
                ADMIN
              </span>
              <h1 className="text-lg font-bold tracking-tight">
                분기별 경력 · 고과 통합 관리 대시보드
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              관리자: <span className="font-mono">{user?.email}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleSeedSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#EEF2FF] text-[#3730A3] border border-[#4F46E5] hover:bg-[#E0E7FF] cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              4분기 샘플 채우기
            </button>
            <button
              type="button"
              disabled={busy || !bundle}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white border border-[#0D9488] text-[#0F6B63] hover:bg-[#F0FDFA] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              전체 JSON 백업
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#CBD5E1] text-[#334155] hover:border-[#0F172A] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              JSON 복원
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>
            <Link
              href="/export/review"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#0D9488] text-white hover:bg-[#0F6B63]"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              고과 집계
            </Link>
            <Link
              href="/export/cv"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#CBD5E1] text-[#0F172A]"
            >
              <Printer className="w-3.5 h-3.5" />
              A4 PDF
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0F172A] text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              CV 보기
            </Link>
            <button
              type="button"
              onClick={signOutOwner}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
              title="로그아웃"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 sm:px-8 flex items-center gap-1 overflow-x-auto border-t border-[#CBD5E1]">
          {TAB_LIST.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                tab === t.id
                  ? 'border-[#4F46E5] text-[#3730A3] bg-[#EEF2FF]/60'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {notice && (
          <div
            role="status"
            className={`px-4 py-3 text-xs border flex items-center justify-between gap-3 ${
              notice.kind === 'ok'
                ? 'bg-[#F0FDFA] border-[#0D9488] text-[#0F6B63]'
                : 'bg-red-50 border-red-300 text-red-900'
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
          <div className="py-12 text-center text-sm font-mono text-[#475569]">
            관리자 데이터를 불러오는 중...
          </div>
        )}

        {!loading && bundle && (
          <>
            {/* TAB 1: PROJECTS + CONFIDENTIAL REVIEWS COMBINED FORM */}
            {tab === 'projects' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveProject}
                  className="lg:col-span-6 bg-white border border-[#0F172A] p-5 space-y-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#CBD5E1]">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      {editingProjId ? '프로젝트 · 고과 수정' : '새 프로젝트 · 고과 동시 입력'}
                    </h2>
                    {editingProjId && (
                      <button
                        type="button"
                        onClick={resetProjectForm}
                        className="text-xs text-[#475569] underline cursor-pointer"
                      >
                        새로 작성
                      </button>
                    )}
                  </div>

                  {/* Inner Sub-tabs: Public CV vs Private Review */}
                  <div className="grid grid-cols-2 border border-[#CBD5E1]">
                    <button
                      type="button"
                      onClick={() => setProjSectionTab('public')}
                      className={`py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        projSectionTab === 'public'
                          ? 'bg-[#0F172A] text-white'
                          : 'bg-[#F8FAFC] text-[#475569]'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      공개 CV 정보
                    </button>
                    <button
                      type="button"
                      onClick={() => setProjSectionTab('review')}
                      className={`py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        projSectionTab === 'review'
                          ? 'bg-[#0D9488] text-white'
                          : 'bg-[#F0FDFA] text-[#0F6B63]'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      비공개 고과 KPI
                    </button>
                  </div>

                  {projSectionTab === 'public' ? (
                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-bold mb-1">프로젝트명 *</label>
                        <input
                          required
                          value={projTitle}
                          onChange={(e) => setProjTitle(e.target.value)}
                          placeholder="예: 멀티모달 센서 퓨전 엣지 추론 런타임 경량화"
                          className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold mb-1">분기 (YYYY-Q#) *</label>
                          <input
                            required
                            pattern="\d{4}-Q[1-4]"
                            value={projQuarter}
                            onChange={(e) => setProjQuarter(e.target.value)}
                            placeholder="2026-Q4"
                            className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                          />
                        </div>
                        <div>
                          <label className="block font-bold mb-1">상태</label>
                          <select
                            value={projStatus}
                            onChange={(e) => setProjStatus(e.target.value as ProjectStatus)}
                            className="w-full border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                          >
                            <option value="active">진행 중 (active)</option>
                            <option value="done">완료 (done)</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block font-bold mb-1">담당 역할</label>
                        <input
                          value={projRole}
                          onChange={(e) => setProjRole(e.target.value)}
                          placeholder="예: 테크 리드 · 추론 엔진 아키텍트"
                          className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">공개 요약 (summary_public)</label>
                        <textarea
                          rows={3}
                          value={projSummary}
                          onChange={(e) => setProjSummary(e.target.value)}
                          placeholder="대외 공개 가능한 프로젝트 개요"
                          className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">공개 성과 (impact_public)</label>
                        <textarea
                          rows={2}
                          value={projImpact}
                          onChange={(e) => setProjImpact(e.target.value)}
                          placeholder="일반화된 수치 성과 (예: 지연시간 54% 단축)"
                          className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1.5">연결 SW · 기술 태그</label>
                        <div className="flex flex-wrap gap-1.5">
                          {bundle.skills.length === 0 ? (
                            <span className="text-[#475569]">
                              먼저 [SW · 기술] 탭에서 기술을 추가해 주세요.
                            </span>
                          ) : (
                            bundle.skills.map((sk) => {
                              const checked = projSkillIds.includes(sk.id);
                              return (
                                <button
                                  key={sk.id}
                                  type="button"
                                  onClick={() =>
                                    setProjSkillIds((prev) =>
                                      checked
                                        ? prev.filter((id) => id !== sk.id)
                                        : [...prev, sk.id]
                                    )
                                  }
                                  className={`px-2 py-1 font-mono text-[11px] border cursor-pointer ${
                                    checked
                                      ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                                      : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1]'
                                  }`}
                                >
                                  {sk.name}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={projIsPublic}
                          onChange={(e) => setProjIsPublic(e.target.checked)}
                        />
                        <span className="font-medium text-[#0F172A]">
                          공개 CV에 표시 (해제 시 소유자 고과 모드에서만 노출)
                        </span>
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-3 text-xs bg-[#F0FDFA] border border-[#0D9488]/40 p-3.5">
                      <p className="text-[11px] text-[#0F6B63] font-medium">
                        이 영역은 비공개 컬렉션(project_reviews)에 분리 저장되며, 비로그인 방문자 요청 시 DB 레벨에서 완전히 차단됩니다.
                      </p>
                      <div>
                        <label className="block font-bold text-[#0F6B63] mb-1">
                          KPI 목표 (kpi_target)
                        </label>
                        <textarea
                          rows={2}
                          value={revKpiTarget}
                          onChange={(e) => setRevKpiTarget(e.target.value)}
                          placeholder="사내 설정 목표치"
                          className="w-full border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#0F6B63] mb-1">
                          KPI 달성 실적 (kpi_actual)
                        </label>
                        <textarea
                          rows={2}
                          value={revKpiActual}
                          onChange={(e) => setRevKpiActual(e.target.value)}
                          placeholder="실제 달성치 및 초과 달성 근거"
                          className="w-full border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#0F6B63] mb-1">
                          본인 기여도: <span className="font-mono">{revContribution}%</span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={revContribution}
                          onChange={(e) => setRevContribution(Number(e.target.value))}
                          className="w-full accent-[#0D9488]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#0F6B63] mb-1">
                          장애 대응 / 트러블슈팅 (troubleshooting)
                        </label>
                        <textarea
                          rows={3}
                          value={revTroubleshooting}
                          onChange={(e) => setRevTroubleshooting(e.target.value)}
                          placeholder="주요 기술 난제 및 해결 과정"
                          className="w-full border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#0F6B63] mb-1">
                          고과 · 협업 메모 (manager_note)
                        </label>
                        <textarea
                          rows={2}
                          value={revManagerNote}
                          onChange={(e) => setRevManagerNote(e.target.value)}
                          placeholder="유관 부서 협업, 리뷰 어필 포인트"
                          className="w-full border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-bold bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {editingProjId ? '프로젝트 + 고과 수정 저장' : '프로젝트 + 고과 함께 저장'}
                  </button>
                </form>

                {/* Existing Projects List */}
                <div className="lg:col-span-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      등록된 프로젝트 ({bundle.projects.length}건)
                    </h2>
                  </div>
                  {bundle.projects.length === 0 ? (
                    <div className="bg-white border border-[#CBD5E1] p-6 text-xs text-[#475569]">
                      등록된 프로젝트가 없습니다. 좌측 폼에서 추가하거나 상단 [4분기 샘플 채우기]를 눌러 시작해 보세요.
                    </div>
                  ) : (
                    bundle.projects.map((p) => {
                      const rev = bundle.reviews[p.id];
                      return (
                        <div
                          key={p.id}
                          className="bg-white border border-[#CBD5E1] p-4 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono mb-1">
                              <span className="font-bold text-[#3730A3]">{p.quarter}</span>
                              <span className="px-1.5 py-0.5 bg-[#F1F5F9] text-[#475569]">
                                {p.status}
                              </span>
                              {!p.is_public && (
                                <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800">
                                  비공개
                                </span>
                              )}
                              {rev ? (
                                <span className="px-1.5 py-0.5 bg-[#F0FDFA] text-[#0F6B63] border border-[#0D9488]/30">
                                  고과 KPI 등록됨 ({rev.contribution_pct}%)
                                </span>
                              ) : (
                                <span className="text-[#475569]">고과 미입력</span>
                              )}
                            </div>
                            <p className="text-sm font-bold text-[#0F172A]">{p.title}</p>
                            <p className="text-xs text-[#475569] mt-0.5">{p.role}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditProject(p)}
                              className="p-1.5 border border-[#CBD5E1] hover:border-[#0F172A] cursor-pointer"
                              title="수정"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(p.id)}
                              className="p-1.5 border border-[#CBD5E1] text-red-700 hover:border-red-500 cursor-pointer"
                              title="삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: GOALS + ONE-CLICK ARCHIVE PROMOTION */}
            {tab === 'goals' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveGoal}
                  className="lg:col-span-5 bg-white border border-[#0F172A] p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#CBD5E1]">
                    <h2 className="text-sm font-bold">
                      {editingGoalId ? '목표 수정' : '새 예정 목표 추가'}
                    </h2>
                    {editingGoalId && (
                      <button
                        type="button"
                        onClick={resetGoalForm}
                        className="underline text-[#475569] cursor-pointer"
                      >
                        초기화
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">카테고리</label>
                      <select
                        value={goalCategory}
                        onChange={(e) => setGoalCategory(e.target.value as GoalCategory)}
                        className="w-full border border-[#CBD5E1] px-2.5 py-2 bg-white text-sm"
                      >
                        {Object.entries(GOAL_CATEGORY_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">목표 분기 *</label>
                      <input
                        required
                        pattern="\d{4}-Q[1-4]"
                        value={goalQuarter}
                        onChange={(e) => setGoalQuarter(e.target.value)}
                        placeholder="2027-Q1"
                        className="w-full border border-[#CBD5E1] px-2.5 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">목표 제목 *</label>
                    <input
                      required
                      value={goalTitle}
                      onChange={(e) => setGoalTitle(e.target.value)}
                      placeholder="예: 2027-Q1 PCT 특허 출원"
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">상태</label>
                    <select
                      value={goalStatus}
                      onChange={(e) => setGoalStatus(e.target.value as GoalStatus)}
                      className="w-full border border-[#CBD5E1] px-2.5 py-2 bg-white text-sm"
                    >
                      {Object.entries(GOAL_STATUS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={goalIsPublic}
                      onChange={(e) => setGoalIsPublic(e.target.checked)}
                    />
                    <span>공개 타임라인 최상단에 표시</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-[#0F172A] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    목표 저장
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  <h2 className="text-sm font-bold">
                    목표 로드맵 ({bundle.goals.length}건) — 달성 시 원클릭으로 본 아카이브에 이관
                  </h2>
                  {bundle.goals.map((g) => (
                    <div
                      key={g.id}
                      className="bg-white border border-[#CBD5E1] p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono mb-1">
                          <span className="font-bold text-[#3730A3]">{g.target_quarter}</span>
                          <span className="px-1.5 py-0.5 bg-[#F1F5F9]">
                            {GOAL_CATEGORY_LABELS[g.category]}
                          </span>
                          <span className="px-1.5 py-0.5 bg-[#EEF2FF] text-[#3730A3]">
                            {GOAL_STATUS_LABELS[g.status]}
                          </span>
                          {g.promoted_ref_id && (
                            <span className="px-1.5 py-0.5 bg-[#F0FDFA] text-[#0F6B63]">
                              이관 완료 ({g.promoted_collection})
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-[#0F172A]">{g.title}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!g.promoted_ref_id && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePromoteGoal(g)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-[#4F46E5] text-white hover:bg-[#3730A3] cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            아카이브로 이관
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditGoal(g)}
                          className="p-1.5 border border-[#CBD5E1] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm('이 목표를 삭제할까요?')) return;
                            await deleteGoal(g.id);
                            await loadData();
                          }}
                          className="p-1.5 border border-[#CBD5E1] text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: SKILLS */}
            {tab === 'skills' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveSkill}
                  className="lg:col-span-5 bg-white border border-[#0F172A] p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#CBD5E1]">
                    <h2 className="text-sm font-bold">
                      {editingSkillId ? 'SW · 기술 수정' : '새 SW · 기술 추가'}
                    </h2>
                    {editingSkillId && (
                      <button
                        type="button"
                        onClick={resetSkillForm}
                        className="underline text-[#475569] cursor-pointer"
                      >
                        초기화
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">카테고리</label>
                      <select
                        value={skillCategory}
                        onChange={(e) => setSkillCategory(e.target.value as SkillCategory)}
                        className="w-full border border-[#CBD5E1] px-2.5 py-2 bg-white text-sm"
                      >
                        {SKILL_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">최근 사용 분기</label>
                      <input
                        required
                        pattern="\d{4}-Q[1-4]"
                        value={skillLastQuarter}
                        onChange={(e) => setSkillLastQuarter(e.target.value)}
                        className="w-full border border-[#CBD5E1] px-2.5 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">기술 / SW 명칭 *</label>
                    <input
                      required
                      value={skillName}
                      onChange={(e) => setSkillName(e.target.value)}
                      placeholder="예: Python, MATLAB / Simulink, TensorRT"
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">
                      숙련도: Lv.{skillLevel} ({SKILL_LEVEL_LABELS[skillLevel]})
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={4}
                      value={skillLevel}
                      onChange={(e) => setSkillLevel(Number(e.target.value))}
                      className="w-full accent-[#0D9488]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-[#0F172A] text-white font-bold cursor-pointer"
                  >
                    기술 저장
                  </button>
                </form>

                <div className="lg:col-span-7 grid sm:grid-cols-2 gap-3">
                  {bundle.skills.map((s) => (
                    <div
                      key={s.id}
                      className="bg-white border border-[#CBD5E1] p-3.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono text-[10px] text-[#0F6B63] font-bold">
                          {s.category}
                        </span>
                        <p className="text-sm font-bold text-[#0F172A]">{s.name}</p>
                        <p className="font-mono text-[11px] text-[#475569]">
                          Lv.{s.level} · {s.last_used_quarter} · 프로젝트 {skillUsageMap[s.id] || 0}회
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditSkill(s)}
                          className="p-1.5 border border-[#CBD5E1] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`"${s.name}" 기술을 삭제할까요?`)) return;
                            await deleteSkill(s.id);
                            await loadData();
                          }}
                          className="p-1.5 border border-[#CBD5E1] text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: PUBLICATIONS & PATENTS */}
            {tab === 'pubs' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSavePub}
                  className="lg:col-span-5 bg-white border border-[#0F172A] p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#CBD5E1]">
                    <h2 className="text-sm font-bold">
                      {editingPubId ? '특허 · 논문 · 학술 수정' : '새 특허 · 논문 · 학술 추가'}
                    </h2>
                    {editingPubId && (
                      <button
                        type="button"
                        onClick={resetPubForm}
                        className="underline text-[#475569] cursor-pointer"
                      >
                        초기화
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">구분</label>
                      <select
                        value={pubCategory}
                        onChange={(e) => setPubCategory(e.target.value as PubCategory)}
                        className="w-full border border-[#CBD5E1] px-2.5 py-2 bg-white text-sm"
                      >
                        <option value="patent">특허 (patent)</option>
                        <option value="paper">논문 (paper)</option>
                        <option value="conference">학술대회 (conference)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">상태</label>
                      <select
                        value={pubStatus}
                        onChange={(e) => setPubStatus(e.target.value as PubPatentStatus)}
                        className="w-full border border-[#CBD5E1] px-2.5 py-2 bg-white text-sm"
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
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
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
                          ? '예: KR-10-2026-0148291'
                          : pubCategory === 'conference'
                            ? '예: 대한설비공학회 2026 하계학술발표대회'
                            : '예: Applied Thermal Engineering (SCIE)'
                      }
                      className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">저자 / 발명자 역할</label>
                      <input
                        value={pubAuthorRole}
                        onChange={(e) => setPubAuthorRole(e.target.value)}
                        placeholder="예: 제1저자, 주발명자"
                        className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">일자 (YYYY-MM-DD)</label>
                      <input
                        type="date"
                        required
                        value={pubDate}
                        onChange={(e) => setPubDate(e.target.value)}
                        className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">링크 URL (선택)</label>
                    <input
                      type="url"
                      value={pubUrl}
                      onChange={(e) => setPubUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pubIsPublic}
                      onChange={(e) => setPubIsPublic(e.target.checked)}
                    />
                    <span>공개 CV 표시 (출원 전 직무발명은 해제하여 고과 전용 보관)</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-[#0F172A] text-white font-bold cursor-pointer"
                  >
                    {getPubCategoryLabel(pubCategory)} 저장
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {bundle.publications_patents.map((pub) => {
                    const cat = getPubCategory(pub);
                    return (
                    <div
                      key={pub.id}
                      className="bg-white border border-[#CBD5E1] p-4 flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono mb-1">
                          <span className="font-bold text-[#0F6B63]">
                            {getPubCategoryLabel(cat)}
                          </span>
                          <span>{formatPubVenue(pub.venue_or_number)}</span>
                          <span className="px-1.5 py-0.5 bg-[#EEF2FF] text-[#3730A3]">
                            {PUB_STATUS_LABELS[pub.status]}
                          </span>
                          {!pub.is_public && (
                            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800">
                              비공개(고과전용)
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-[#0F172A]">{pub.title}</p>
                        <p className="text-xs text-[#475569] mt-0.5">
                          {pub.author_role} · {pub.published_at}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditPub(pub)}
                          className="p-1.5 border border-[#CBD5E1] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm('삭제할까요?')) return;
                            await deletePublicationPatent(pub.id);
                            await loadData();
                          }}
                          className="p-1.5 border border-[#CBD5E1] text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                  })}
                </div>
              </div>
            )}

            {/* TAB 5: CREDENTIALS & ENGLISH */}
            {tab === 'credentials' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveCred}
                  className="lg:col-span-5 bg-white border border-[#0F172A] p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#CBD5E1]">
                    <h2 className="text-sm font-bold">
                      {editingCredId ? '자격 · 어학 수정' : '새 자격 · 어학 추가'}
                    </h2>
                    {editingCredId && (
                      <button
                        type="button"
                        onClick={resetCredForm}
                        className="underline text-[#475569] cursor-pointer"
                      >
                        초기화
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">구분</label>
                      <select
                        value={credType}
                        onChange={(e) => setCredType(e.target.value as CredentialType)}
                        className="w-full border border-[#CBD5E1] px-2.5 py-2 bg-white text-sm"
                      >
                        <option value="english">영어 어학 (2년 자동 만료)</option>
                        <option value="cert">자격증</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">점수 / 등급 *</label>
                      <input
                        required
                        value={credScore}
                        onChange={(e) => setCredScore(e.target.value)}
                        placeholder="예: IH, 915, 최종 합격"
                        className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">명칭 *</label>
                    <input
                      required
                      value={credName}
                      onChange={(e) => setCredName(e.target.value)}
                      placeholder="예: OPIc (English), TOEIC, 정보처리기사"
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">발급기관</label>
                    <input
                      value={credIssuer}
                      onChange={(e) => setCredIssuer(e.target.value)}
                      placeholder="예: ACTFL, 한국산업인력공단"
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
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
                        className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">
                        만료일 (어학 미입력 시 +2년)
                      </label>
                      <input
                        type="date"
                        value={credExpires}
                        onChange={(e) => setCredExpires(e.target.value)}
                        className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">자격/성적 번호 (선택)</label>
                    <input
                      value={credNo}
                      onChange={(e) => setCredNo(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={credIsPublic}
                      onChange={(e) => setCredIsPublic(e.target.checked)}
                    />
                    <span>공개 CV 표시</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-[#0F172A] text-white font-bold cursor-pointer"
                  >
                    자격/어학 저장
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {bundle.credentials.map((c) => {
                    const exp = getEffectiveExpiresAt(c);
                    const days = getDaysUntilExpiry(c);
                    const expired = isCredentialExpired(c);
                    const soon = isCredentialExpiringSoon(c);
                    return (
                      <div
                        key={c.id}
                        className="bg-white border border-[#CBD5E1] p-4 flex items-start justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono mb-1">
                            <span className="font-bold text-[#3730A3]">
                              {c.type === 'english' ? '어학' : '자격증'}
                            </span>
                            {expired && (
                              <span className="px-1.5 py-0.5 bg-red-100 text-red-800 font-bold">
                                만료됨 (공개 CV 자동 숨김)
                              </span>
                            )}
                            {soon && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-900 font-bold">
                                <AlertTriangle className="w-3 h-3" />
                                갱신 필요 ({formatDday(days)})
                              </span>
                            )}
                            {!expired && !soon && exp && (
                              <span className="px-1.5 py-0.5 bg-[#F0FDFA] text-[#0F6B63]">
                                {formatDday(days)}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-[#0F172A]">
                            {c.name} — <span className="font-mono">{c.score_or_grade}</span>
                          </p>
                          <p className="text-xs text-[#475569] mt-0.5 font-mono">
                            {c.issuer} · 취득 {c.acquired_at}
                            {exp ? ` · 만료 ${exp}` : ' · 영구'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditCred(c)}
                            className="p-1.5 border border-[#CBD5E1] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm('삭제할까요?')) return;
                              await deleteCredential(c.id);
                              await loadData();
                            }}
                            className="p-1.5 border border-[#CBD5E1] text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 6: TECHNICAL BLOG WITH OG AUTO-PARSING */}
            {tab === 'blog' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveBlog}
                  className="lg:col-span-5 bg-white border border-[#0F172A] p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#CBD5E1]">
                    <h2 className="text-sm font-bold">
                      {editingBlogId ? '블로그 글 수정' : '새 기술 블로그 글 추가'}
                    </h2>
                    {editingBlogId && (
                      <button
                        type="button"
                        onClick={resetBlogForm}
                        className="underline text-[#475569] cursor-pointer"
                      >
                        초기화
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold mb-1">글 URL *</label>
                    <div className="flex gap-1.5">
                      <input
                        type="url"
                        required
                        value={blogUrl}
                        onChange={(e) => setBlogUrl(e.target.value)}
                        placeholder="https://velog.io/@..."
                        className="flex-1 min-w-0 border border-[#CBD5E1] px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={ogParsing || !blogUrl.trim()}
                        onClick={handleParseOg}
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-[#4F46E5] text-white hover:bg-[#3730A3] disabled:opacity-50 cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        {ogParsing ? '파싱 중...' : 'OG 자동 파싱'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold mb-1">제목 *</label>
                    <input
                      required
                      value={blogTitle}
                      onChange={(e) => setBlogTitle(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">플랫폼</label>
                      <input
                        value={blogPlatform}
                        onChange={(e) => setBlogPlatform(e.target.value)}
                        placeholder="Velog, Tistory, Medium..."
                        className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">발행일</label>
                      <input
                        type="date"
                        required
                        value={blogDate}
                        onChange={(e) => setBlogDate(e.target.value)}
                        className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">요약</label>
                    <textarea
                      rows={3}
                      value={blogSummary}
                      onChange={(e) => setBlogSummary(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">태그 (쉼표 구분)</label>
                    <input
                      value={blogTags}
                      onChange={(e) => setBlogTags(e.target.value)}
                      placeholder="TensorRT, INT8, Edge AI"
                      className="w-full border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">연결할 프로젝트 (선택)</label>
                    <select
                      value={blogProjectId}
                      onChange={(e) => setBlogProjectId(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-2.5 py-2 bg-white text-sm"
                    >
                      <option value="">연결 안 함</option>
                      {bundle.projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.quarter}] {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 bg-[#0F172A] text-white font-bold cursor-pointer"
                  >
                    블로그 글 저장
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {bundle.blog_posts.map((b) => (
                    <div
                      key={b.id}
                      className="bg-white border border-[#CBD5E1] p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-[#3730A3] font-bold">
                          {b.platform} · {b.published_at}
                        </p>
                        <p className="text-sm font-bold text-[#0F172A] mt-0.5">{b.title}</p>
                        <p className="text-xs text-[#475569] mt-1 line-clamp-2">{b.summary}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditBlog(b)}
                          className="p-1.5 border border-[#CBD5E1] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm('삭제할까요?')) return;
                            await deleteBlogPost(b.id);
                            await loadData();
                          }}
                          className="p-1.5 border border-[#CBD5E1] text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 7: PROFILE */}
            {tab === 'profile' && (
              <form
                onSubmit={handleSaveProfile}
                className="max-w-2xl bg-white border border-[#0F172A] p-6 space-y-4 text-xs"
              >
                <h2 className="text-sm font-bold pb-2 border-b border-[#CBD5E1]">
                  공개 프로필 및 사이드바 링크 설정
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold mb-1">이름 *</label>
                    <input
                      required
                      value={prof.name}
                      onChange={(e) => setProf({ ...prof, name: e.target.value })}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">직무 / 타이틀 *</label>
                    <input
                      required
                      value={prof.role}
                      onChange={(e) => setProf({ ...prof, role: e.target.value })}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold mb-1">한 줄 소개 (Bio)</label>
                  <textarea
                    rows={3}
                    value={prof.bio}
                    onChange={(e) => setProf({ ...prof, bio: e.target.value })}
                    className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold mb-1">이메일</label>
                    <input
                      type="email"
                      value={prof.email}
                      onChange={(e) => setProf({ ...prof, email: e.target.value })}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">거주지 / 위치</label>
                    <input
                      value={prof.location}
                      onChange={(e) => setProf({ ...prof, location: e.target.value })}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold mb-1">GitHub URL</label>
                    <input
                      type="url"
                      value={prof.github_url}
                      onChange={(e) => setProf({ ...prof, github_url: e.target.value })}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">기술 블로그 URL</label>
                    <input
                      type="url"
                      value={prof.blog_url}
                      onChange={(e) => setProf({ ...prof, blog_url: e.target.value })}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 bg-[#0F172A] text-white font-bold cursor-pointer"
                >
                  프로필 저장
                </button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
