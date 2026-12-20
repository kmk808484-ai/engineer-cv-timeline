export const ADMIN_EMAIL = 'kmk3467@gmail.com';

export type ProjectStatus = 'active' | 'done';
export type SkillCategory = 'SW' | '언어' | '프레임워크' | '툴';
export type PubPatentType = 'paper' | 'patent';
export type PubPatentStatus = 'submitted' | 'pending' | 'registered';
export type CredentialType = 'cert' | 'english';
export type GoalCategory = 'paper' | 'patent' | 'cert' | 'english' | 'project';
export type GoalStatus = 'planned' | 'in_progress' | 'achieved';

export interface Profile {
  name: string;
  role: string;
  bio: string;
  email: string;
  github_url: string;
  blog_url: string;
  location: string;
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
  project_reviews: ProjectReview[];
  skills: Skill[];
  publications_patents: PublicationPatent[];
  credentials: Credential[];
  goals: Goal[];
  blog_posts: BlogPost[];
}

export const SKILL_CATEGORIES: SkillCategory[] = ['SW', '언어', '프레임워크', '툴'];

export const SKILL_LEVEL_LABELS: Record<number, string> = {
  1: '기초 활용',
  2: '실무 적용',
  3: '주도 설계',
  4: '전문가 / 아키텍트',
};

export const PUB_STATUS_LABELS: Record<PubPatentStatus, string> = {
  submitted: '투고 / 심사 중',
  pending: '출원 중',
  registered: '게재 / 등록',
};

export const GOAL_CATEGORY_LABELS: Record<GoalCategory, string> = {
  paper: '논문',
  patent: '특허',
  cert: '자격증',
  english: '영어 성적',
  project: '프로젝트',
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  planned: '예정 (Planned)',
  in_progress: '진행 중 (In Progress)',
  achieved: '달성 완료',
};

export const DEFAULT_PROFILE: Profile = {
  name: '김엔지니어',
  role: 'Senior Systems & Software Engineer',
  bio: '분기별 핵심 프로젝트 성과, 기술 아키텍처, 논문·특허 및 자격 기록을 체계적으로 아카이빙하는 엔지니어 CV입니다.',
  email: ADMIN_EMAIL,
  github_url: 'https://github.com',
  blog_url: '',
  location: 'Seoul, South Korea',
  updated_at: '',
};
