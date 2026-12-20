export const ADMIN_EMAIL = 'kmk3467@gmail.com';

export type ProjectStatus = 'active' | 'done';
export type SkillCategory =
  | '열유체 · 에너지 해석 SW'
  | '설계 · BIM · CAD'
  | '제어 · 데이터 · 계측'
  | 'SW'
  | '언어'
  | '프레임워크'
  | '툴';
export type PubPatentType = 'paper' | 'patent';
export type PubPatentStatus = 'submitted' | 'pending' | 'registered';
export type CredentialType = 'cert' | 'english';
export type GoalCategory = 'paper' | 'patent' | 'cert' | 'english' | 'project';
export type GoalStatus = 'planned' | 'in_progress' | 'achieved';

export type HeadingFontKey =
  | 'noto'
  | 'ibm'
  | 'noto_serif'
  | 'gowun'
  | 'nanum'
  | 'jetbrains';
export type BodyFontKey = 'noto' | 'ibm' | 'nanum' | 'gowun';
export type MonoFontKey = 'jetbrains' | 'ibm_mono' | 'space' | 'inherit';

export interface ThemeRgb {
  r: number;
  g: number;
  b: number;
}

export interface ThemeConfig {
  rgb: ThemeRgb;
  headingFont: HeadingFontKey;
  headingScale: number; // 0.85 .. 1.20
  bodyFont: BodyFontKey;
  bodySize: number; // 13 .. 18
  monoFont: MonoFontKey;
  monoSize: number; // 11 .. 15
}

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  rgb: { r: 27, g: 52, b: 89 }, // #1B3459 Classic Navy
  headingFont: 'noto_serif',
  headingScale: 1,
  bodyFont: 'noto',
  bodySize: 13,
  monoFont: 'jetbrains',
  monoSize: 12,
};

export interface Profile {
  name: string;
  role: string;
  headline: string;
  bio: string;
  years_exp: string;
  email: string;
  github_url: string;
  blog_url: string;
  location: string;
  avatar_url: string;
  theme_config: ThemeConfig;
  updated_at: string;
}

export interface Project {
  id: string;
  title: string;
  quarter: string; // YYYY-Q1..Q4
  status: ProjectStatus;
  summary_public: string;
  impact_public: string;
  role: string;
  skill_ids: string[];
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectPhoto {
  id: string;
  project_id: string;
  data_url: string;
  caption: string;
  is_public: boolean;
  created_at: string;
}

export interface ProjectReview {
  project_id: string;
  kpi_target: string;
  kpi_actual: string;
  contribution_pct: number;
  troubleshooting: string;
  manager_note: string;
  updated_at: string;
}

export interface Skill {
  id: string;
  category: SkillCategory;
  name: string;
  level: number; // 1..4
  last_used_quarter: string;
  updated_at: string;
}

export interface PublicationPatent {
  id: string;
  type: PubPatentType;
  title: string;
  venue_or_number: string;
  status: PubPatentStatus;
  author_role: string;
  url: string;
  published_at: string; // YYYY-MM-DD
  is_public: boolean;
  updated_at: string;
}

export interface Credential {
  id: string;
  type: CredentialType;
  name: string;
  issuer: string;
  score_or_grade: string;
  acquired_at: string; // YYYY-MM-DD
  expires_at: string; // YYYY-MM-DD or ''
  cert_no: string;
  is_public: boolean;
  updated_at: string;
}

export interface Goal {
  id: string;
  category: GoalCategory;
  title: string;
  target_quarter: string; // YYYY-Q1..Q4
  status: GoalStatus;
  note: string;
  promoted_ref_id: string;
  promoted_collection: string;
  is_public: boolean;
  updated_at: string;
}

export interface BlogPost {
  id: string;
  title: string;
  url: string;
  platform: string;
  published_at: string; // YYYY-MM-DD
  tags: string[];
  summary: string;
  project_id: string;
  updated_at: string;
}

export interface CvBundle {
  profile: Profile | null;
  projects: Project[];
  project_photos: ProjectPhoto[];
  reviews: Record<string, ProjectReview>;
  skills: Skill[];
  publications_patents: PublicationPatent[];
  credentials: Credential[];
  goals: Goal[];
  blog_posts: BlogPost[];
}

export interface FullBackupPayload {
  exported_at: string;
  version: string;
  profile: Profile | null;
  projects: Project[];
  project_photos?: ProjectPhoto[];
  project_reviews: ProjectReview[];
  skills: Skill[];
  publications_patents: PublicationPatent[];
  credentials: Credential[];
  goals: Goal[];
  blog_posts: BlogPost[];
}

export const HVAC_SKILL_CATEGORIES: SkillCategory[] = [
  '열유체 · 에너지 해석 SW',
  '설계 · BIM · CAD',
  '제어 · 데이터 · 계측',
];

export const ALL_SKILL_CATEGORIES: SkillCategory[] = [
  '열유체 · 에너지 해석 SW',
  '설계 · BIM · CAD',
  '제어 · 데이터 · 계측',
  'SW',
  '언어',
  '프레임워크',
  '툴',
];

// Kept for backward compatibility
export const SKILL_CATEGORIES: SkillCategory[] = ALL_SKILL_CATEGORIES;

export const SKILL_LEVEL_LABELS: Record<number, string> = {
  1: '기초',
  2: '프로젝트 활용',
  3: '독립 수행',
  4: '실무 주도',
};

export const PUB_STATUS_LABELS: Record<PubPatentStatus, string> = {
  submitted: '투고 / 심사 중',
  pending: '출원 완료',
  registered: '게재 / 등록',
};

export const GOAL_CATEGORY_LABELS: Record<GoalCategory, string> = {
  paper: '논문',
  patent: '특허',
  cert: '자격증',
  english: '영어',
  project: '프로젝트',
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  planned: '예정',
  in_progress: '진행 중',
  achieved: '달성',
};

export const DEFAULT_PROFILE: Profile = {
  name: '김엔지니어',
  role: 'Senior HVAC & Thermal Systems Engineer',
  headline: '고효율 HVAC 공조 시스템 설계와 열유체·에너지 최적화에 집중하는 엔지니어',
  bio: '데이터센터 냉각·클린룸 공조·저GWP 히트펌프 프로젝트와 CFD 열유동 해석, 논문·특허, 국가기술자격 기록을 분기별로 아카이빙합니다.',
  years_exp: '7년+',
  email: ADMIN_EMAIL,
  github_url: 'https://github.com/kmk808484-ai',
  blog_url: '',
  location: 'Seoul, South Korea',
  avatar_url: '',
  theme_config: DEFAULT_THEME_CONFIG,
  updated_at: '',
};
