import type {
  Credential,
  CvBundle,
  FullBackupPayload,
  Goal,
  Project,
  ProjectReview,
  PublicationPatent,
  Skill,
  BlogPost,
  Profile,
} from '@/types/cv';
import {
  ADMIN_EMAIL,
  DEFAULT_THEME_CONFIG,
  GOAL_CATEGORY_LABELS,
  PUB_STATUS_LABELS,
} from '@/types/cv';

export type PubCategory = 'patent' | 'paper' | 'conference';

const CONFERENCE_PREFIX = '[학술대회]';
const CONFERENCE_KEYWORD_RE =
  /학술대회|학술발표대회|학술발표|컨퍼런스|심포지엄|conference|symposium|proceedings|workshop|congress|colloquium/i;
const JOURNAL_KEYWORD_RE = /논문집|journal|scie|ssci|kci|transactions/i;

export function isConferencePub(pub: Pick<PublicationPatent, 'type' | 'venue_or_number'>): boolean {
  if (pub.type !== 'paper') return false;
  const venue = (pub.venue_or_number || '').trim();
  if (venue.startsWith(CONFERENCE_PREFIX)) return true;
  if (JOURNAL_KEYWORD_RE.test(venue)) return false;
  return CONFERENCE_KEYWORD_RE.test(venue);
}

export function getPubCategory(pub: Pick<PublicationPatent, 'type' | 'venue_or_number'>): PubCategory {
  if (pub.type === 'patent') return 'patent';
  return isConferencePub(pub) ? 'conference' : 'paper';
}

export function getPubCategoryLabel(category: PubCategory): string {
  if (category === 'patent') return '특허';
  if (category === 'conference') return '학술대회';
  return '논문';
}

export function formatPubVenue(venueOrNumber: string): string {
  return (venueOrNumber || '').replace(/^\[학술대회\]\s*/, '').trim() || '-';
}

export function encodePubVenue(category: PubCategory, venueOrNumber: string): string {
  const cleaned = formatPubVenue(venueOrNumber);
  if (category === 'conference') {
    return `${CONFERENCE_PREFIX} ${cleaned === '-' ? '학술발표' : cleaned}`;
  }
  return cleaned;
}

export function parseQuarterValue(quarter: string): number {
  const normalized = quarter.trim().replace(/\s+/, '-');
  const m = /^(\d{4})-Q([1-4])$/.exec(normalized);
  if (!m) return 0;
  return Number(m[1]) * 10 + Number(m[2]);
}

export function normalizeQuarter(quarter: string): string {
  const normalized = quarter.trim().replace(/\s+/, '-').toUpperCase();
  return /^\d{4}-Q[1-4]$/.test(normalized) ? normalized : quarter.trim();
}

export function formatQuarterDisplay(quarter: string): string {
  return quarter.replace('-', ' ');
}

export function compareQuartersDesc(a: string, b: string): number {
  return parseQuarterValue(b) - parseQuarterValue(a);
}

export function dateToQuarter(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return '';
  const year = m[1];
  const month = Number(m[2]);
  const q = Math.ceil(month / 3);
  return `${year}-Q${Math.min(4, Math.max(1, q))}`;
}

export function getCurrentQuarter(): string {
  const now = new Date();
  const q = Math.floor(now.getMonth() / 3) + 1;
  return `${now.getFullYear()}-Q${q}`;
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isQuarterInRange(quarter: string, fromQ: string, toQ: string): boolean {
  const val = parseQuarterValue(quarter);
  if (val === 0) return false;
  const fromVal = fromQ ? parseQuarterValue(fromQ) : 0;
  const toVal = toQ ? parseQuarterValue(toQ) : 99999;
  return val >= fromVal && val <= toVal;
}

export function addTwoYears(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return '';
  const y = Number(m[1]) + 2;
  return `${y}-${m[2]}-${m[3]}`;
}

export function getEffectiveExpiresAt(cred: Credential): string {
  if (cred.expires_at && cred.expires_at.trim()) {
    return cred.expires_at.trim();
  }
  if (cred.type === 'english' && cred.acquired_at) {
    return addTwoYears(cred.acquired_at);
  }
  return '';
}

export function getDaysUntilExpiry(cred: Credential): number | null {
  const exp = getEffectiveExpiresAt(cred);
  if (!exp) return null;
  const expTime = new Date(`${exp}T23:59:59`).getTime();
  if (Number.isNaN(expTime)) return null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.ceil((expTime - todayStart) / (1000 * 60 * 60 * 24));
}

export function isCredentialExpired(cred: Credential): boolean {
  const days = getDaysUntilExpiry(cred);
  return days !== null && days < 0;
}

export function isCredentialExpiringSoon(cred: Credential): boolean {
  const days = getDaysUntilExpiry(cred);
  return days !== null && days >= 0 && days < 90;
}

export function formatDday(days: number | null): string {
  if (days === null) return '영구';
  if (days < 0) return `만료 (D+${Math.abs(days)})`;
  if (days === 0) return 'D-Day';
  return `D-${days}`;
}

export function computeSkillUsageMap(projects: Project[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of projects) {
    for (const sid of p.skill_ids || []) {
      counts[sid] = (counts[sid] || 0) + 1;
    }
  }
  return counts;
}

export function getAllQuarters(bundle: CvBundle): string[] {
  const set = new Set<string>();
  for (const p of bundle.projects) {
    if (p.quarter) set.add(p.quarter);
  }
  for (const g of bundle.goals) {
    if (g.target_quarter) set.add(g.target_quarter);
  }
  for (const pub of bundle.publications_patents) {
    const q = dateToQuarter(pub.published_at);
    if (q) set.add(q);
  }
  for (const cred of bundle.credentials) {
    const q = dateToQuarter(cred.acquired_at);
    if (q) set.add(q);
  }
  return Array.from(set).sort(compareQuartersDesc);
}

export function generateReviewMarkdown(
  bundle: CvBundle,
  fromQuarter: string,
  toQuarter: string
): string {
  const skillMap = new Map<string, Skill>(bundle.skills.map((s) => [s.id, s]));

  const matchedProjects = bundle.projects
    .filter((p) => isQuarterInRange(p.quarter, fromQuarter, toQuarter))
    .sort((a, b) => compareQuartersDesc(a.quarter, b.quarter));

  const matchedGoals = bundle.goals
    .filter(
      (g) => g.status === 'achieved' && isQuarterInRange(g.target_quarter, fromQuarter, toQuarter)
    )
    .sort((a, b) => compareQuartersDesc(a.target_quarter, b.target_quarter));

  const matchedPubs = bundle.publications_patents
    .filter((pub) => isQuarterInRange(dateToQuarter(pub.published_at), fromQuarter, toQuarter))
    .sort((a, b) => b.published_at.localeCompare(a.published_at));

  const matchedPatents = matchedPubs.filter((pub) => getPubCategory(pub) === 'patent');
  const matchedPapers = matchedPubs.filter((pub) => getPubCategory(pub) === 'paper');
  const matchedConfs = matchedPubs.filter((pub) => getPubCategory(pub) === 'conference');

  const matchedCreds = bundle.credentials
    .filter((c) => isQuarterInRange(dateToQuarter(c.acquired_at), fromQuarter, toQuarter))
    .sort((a, b) => b.acquired_at.localeCompare(a.acquired_at));

  const matchedCerts = matchedCreds.filter((c) => c.type === 'cert');
  const matchedLangs = matchedCreds.filter((c) => c.type === 'english');

  const lines: string[] = [];
  const profileName = bundle.profile?.name || '김엔지니어';
  lines.push(`# 성과 고과 요약 리포트 (${fromQuarter} ~ ${toQuarter})`);
  lines.push('');
  lines.push(
    `- **작성자**: ${profileName}${bundle.profile?.role ? ` (${bundle.profile.role})` : ''}`
  );
  lines.push(`- **집계 기간**: ${fromQuarter} ~ ${toQuarter}`);
  lines.push(
    `- **요약**: 목표 ${matchedGoals.length}건 · 프로젝트 ${matchedProjects.length}건 · 특허 ${matchedPatents.length}건 · 자격증 ${matchedCerts.length}건 · 논문 ${matchedPapers.length}건 · 학술대회 ${matchedConfs.length}건 · 어학 ${matchedLangs.length}건`
  );
  lines.push('');

  lines.push('## 1. 달성 목표 (Roadmap Achievements)');
  lines.push('');
  if (matchedGoals.length === 0) {
    lines.push('_해당 기간에 달성 완료된 목표가 없습니다._');
  } else {
    for (const g of matchedGoals) {
      lines.push(`- [${g.target_quarter}] **${GOAL_CATEGORY_LABELS[g.category]}** — ${g.title}`);
    }
  }
  lines.push('');

  lines.push('## 2. 분기별 핵심 프로젝트 및 KPI 실적');
  lines.push('');
  if (matchedProjects.length === 0) {
    lines.push('_해당 기간에 등록된 프로젝트가 없습니다._');
    lines.push('');
  } else {
    lines.push('| 분기 | 프로젝트명 | 역할 | 기여도 | KPI 목표 | KPI 실적 | 공개 여부 |');
    lines.push('| :--- | :--- | :--- | ---: | :--- | :--- | :--- |');
    for (const p of matchedProjects) {
      const r = bundle.reviews[p.id];
      const contrib = r ? `${r.contribution_pct}%` : '-';
      const kpiTarget = r?.kpi_target ? r.kpi_target.replace(/\n/g, ' ') : '-';
      const kpiActual = r?.kpi_actual ? r.kpi_actual.replace(/\n/g, ' ') : '-';
      lines.push(
        `| ${p.quarter} | ${p.title} | ${p.role} | ${contrib} | ${kpiTarget} | ${kpiActual} | ${p.is_public ? '공개' : '비공개'} |`
      );
    }
    lines.push('');

    lines.push('### 프로젝트별 상세 성과 및 트러블슈팅');
    lines.push('');
    for (const p of matchedProjects) {
      const r = bundle.reviews[p.id];
      const skillNames = (p.skill_ids || [])
        .map((id) => skillMap.get(id)?.name)
        .filter(Boolean)
        .join(', ');
      lines.push(`#### [${p.quarter}] ${p.title}`);
      lines.push(`- **역할**: ${p.role}${skillNames ? ` | **활용 SW/기술**: ${skillNames}` : ''}`);
      lines.push(`- **핵심 요약**: ${p.summary_public}`);
      if (p.impact_public) {
        lines.push(`- **주요 성과**: ${p.impact_public}`);
      }
      if (r) {
        lines.push(
          `- **KPI 목표 / 실적**: ${r.kpi_target} → **${r.kpi_actual}** (기여도 ${r.contribution_pct}%)`
        );
        if (r.troubleshooting) {
          lines.push(`- **장애 대응 / 기술적 난제 해결**: ${r.troubleshooting}`);
        }
        if (r.manager_note) {
          lines.push(`- **고과 / 협업 메모**: ${r.manager_note}`);
        }
      }
      lines.push('');
    }
  }

  lines.push('## 3. 특허 실적 (사내 비공개 직무발명 포함)');
  lines.push('');
  if (matchedPatents.length === 0) {
    lines.push('_해당 기간에 등록된 특허가 없습니다._');
  } else {
    lines.push('| 제목 | 출원 · 등록번호 | 상태 | 발명자 역할 | 일자 | 공개 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const pub of matchedPatents) {
      lines.push(
        `| ${pub.title} | ${formatPubVenue(pub.venue_or_number)} | ${PUB_STATUS_LABELS[pub.status]} | ${pub.author_role} | ${pub.published_at} | ${pub.is_public ? '공개' : '비공개'} |`
      );
    }
  }
  lines.push('');

  lines.push('## 4. 취득 자격증');
  lines.push('');
  if (matchedCerts.length === 0) {
    lines.push('_해당 기간에 취득한 자격증이 없습니다._');
  } else {
    lines.push('| 명칭 | 발급기관 | 등급/결과 | 취득일 |');
    lines.push('| :--- | :--- | :--- | :--- |');
    for (const c of matchedCerts) {
      lines.push(`| ${c.name} | ${c.issuer} | ${c.score_or_grade} | ${c.acquired_at} |`);
    }
  }
  lines.push('');

  lines.push('## 5. 논문 실적');
  lines.push('');
  if (matchedPapers.length === 0) {
    lines.push('_해당 기간에 등록된 논문이 없습니다._');
  } else {
    lines.push('| 제목 | 저널 · DOI | 상태 | 저자 역할 | 일자 | 공개 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const pub of matchedPapers) {
      lines.push(
        `| ${pub.title} | ${formatPubVenue(pub.venue_or_number)} | ${PUB_STATUS_LABELS[pub.status]} | ${pub.author_role} | ${pub.published_at} | ${pub.is_public ? '공개' : '비공개'} |`
      );
    }
  }
  lines.push('');

  lines.push('## 6. 학술대회 발표 실적');
  lines.push('');
  if (matchedConfs.length === 0) {
    lines.push('_해당 기간에 등록된 학술대회 발표가 없습니다._');
  } else {
    lines.push('| 제목 | 학술대회명 | 상태 | 저자 역할 | 일자 | 공개 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const pub of matchedConfs) {
      lines.push(
        `| ${pub.title} | ${formatPubVenue(pub.venue_or_number)} | ${PUB_STATUS_LABELS[pub.status]} | ${pub.author_role} | ${pub.published_at} | ${pub.is_public ? '공개' : '비공개'} |`
      );
    }
  }
  lines.push('');

  lines.push('## 7. 어학 성적');
  lines.push('');
  if (matchedLangs.length === 0) {
    lines.push('_해당 기간에 취득한 어학 성적이 없습니다._');
  } else {
    lines.push('| 명칭 | 발급기관 | 점수/등급 | 취득일 | 만료일 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- |');
    for (const c of matchedLangs) {
      const exp = getEffectiveExpiresAt(c) || '영구';
      lines.push(`| ${c.name} | ${c.issuer} | ${c.score_or_grade} | ${c.acquired_at} | ${exp} |`);
    }
  }
  lines.push('');

  return lines.join('\n');
}

export function buildSampleCvSeedData(): Omit<FullBackupPayload, 'exported_at' | 'version'> {
  const now = new Date().toISOString();

  const profile: Profile = {
    name: '김엔지니어',
    role: 'Senior HVAC & Thermal Systems Engineer',
    headline: '고효율 HVAC 공조 시스템 설계와 열유체·에너지 최적화에 집중하는 엔지니어',
    bio: '데이터센터 냉각·클린룸 공조·저GWP 히트펌프 프로젝트와 CFD 열유동 해석, 논문·특허, 국가기술자격 기록을 분기별로 아카이빙합니다.',
    years_exp: '7년+',
    email: ADMIN_EMAIL,
    github_url: 'https://github.com/kmk808484-ai',
    blog_url: 'https://velog.io',
    location: 'Seoul, South Korea',
    avatar_url: '',
    theme_config: DEFAULT_THEME_CONFIG,
    updated_at: now,
  };

  const skills: Skill[] = [
    { id: 'skill-fluent', category: '열유체 · 에너지 해석 SW', name: 'ANSYS Fluent', level: 4, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-energyplus', category: '열유체 · 에너지 해석 SW', name: 'EnergyPlus', level: 4, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-ees', category: '열유체 · 에너지 해석 SW', name: 'EES', level: 3, last_used_quarter: '2026-Q3', updated_at: now },
    { id: 'skill-hap', category: '열유체 · 에너지 해석 SW', name: 'HAP', level: 3, last_used_quarter: '2026-Q2', updated_at: now },
    { id: 'skill-autocad', category: '설계 · BIM · CAD', name: 'AutoCAD', level: 4, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-revit', category: '설계 · BIM · CAD', name: 'Revit MEP', level: 4, last_used_quarter: '2026-Q3', updated_at: now },
    { id: 'skill-solidworks', category: '설계 · BIM · CAD', name: 'SolidWorks', level: 3, last_used_quarter: '2026-Q2', updated_at: now },
    { id: 'skill-bacnet', category: '제어 · 데이터 · 계측', name: 'BACnet/BMS', level: 4, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-matlab', category: '제어 · 데이터 · 계측', name: 'MATLAB', level: 3, last_used_quarter: '2026-Q3', updated_at: now },
    { id: 'skill-python', category: '제어 · 데이터 · 계측', name: 'Python', level: 3, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-labview', category: '제어 · 데이터 · 계측', name: 'LabVIEW', level: 2, last_used_quarter: '2026-Q1', updated_at: now },
  ];

  const projects: Project[] = [
    {
      id: 'proj-2026-q4-dc-hybrid',
      title: '고밀도 AI 데이터센터 하이브리드 공랭·수랭(CDU) 열관리 최적화',
      quarter: '2026-Q4',
      status: 'active',
      role: '리드 열유체 · 공조 시스템 엔지니어',
      summary_public:
        '랙당 40kW급 고발열 서버존을 대상으로 ANSYS Fluent 3D CFD 열유동 해석과 EnergyPlus 연간 에너지 시뮬레이션을 수행해 공랭+액랭 하이브리드 배관·디퓨저 아키텍처를 설계했습니다.',
      impact_public:
        '핫스팟 피크 온도 6.4℃ 저감, 연간 냉각 PUE 1.38 → 1.24 개선 및 펌프·팬 소비전력 18.5% 절감.',
      skill_ids: ['skill-fluent', 'skill-energyplus', 'skill-autocad', 'skill-bacnet', 'skill-python'],
      is_public: true,
      created_at: '2026-10-05T09:00:00.000Z',
      updated_at: now,
    },
    {
      id: 'proj-2026-q3-cleanroom-oac',
      title: '반도체 클린룸 외조기(OAC) 외기 엔탈피 연동 가변풍량·차압 제어 구축',
      quarter: '2026-Q3',
      status: 'done',
      role: '공조 설계 및 BMS 제어 로직 총괄',
      summary_public:
        'ISO Class 5 클린룸의 재열·가습 에너지 손실을 줄이기 위해 외기 엔탈피 기반 다단 냉각코일 제어 및 실내 정압 연동 VFD 풍량 알고리즘을 개발·시운전했습니다.',
      impact_public:
        '하절기 제습·재열 에너지 21.3% 절감, 실간 차압 편차 ±0.8Pa 이내 안정화 및 특허 1건 출원.',
      skill_ids: ['skill-revit', 'skill-bacnet', 'skill-matlab', 'skill-ees'],
      is_public: true,
      created_at: '2026-07-08T09:00:00.000Z',
      updated_at: now,
    },
    {
      id: 'proj-2026-q2-lowgwp-hp',
      title: '저GWP 냉매(R-454B) 적용 인버터 히트펌프 칠러 부분부하 성능 최적화',
      quarter: '2026-Q2',
      status: 'done',
      role: '열역학 사이클 해석 및 실증 담당',
      summary_public:
        '친환경 냉매 전환 규제에 대응해 EES 사이클 모델링 및 열교환기 분배기 형상 개선(SolidWorks)을 수행하고 25~100% 부하 구간의 IPLV 성능을 실증했습니다.',
      impact_public:
        '부분부하 통합효율(IPLV) 기존 대비 +11.2% 향상, 저외기(-10℃) 제상 주기 35% 연장.',
      skill_ids: ['skill-ees', 'skill-hap', 'skill-solidworks', 'skill-fluent'],
      is_public: true,
      created_at: '2026-04-10T09:00:00.000Z',
      updated_at: now,
    },
    {
      id: 'proj-2026-q1-fdd-bms',
      title: '대형 복합시설 냉동기·공조기(AHU) 자동 이상진단(FDD) 계측 파이프라인',
      quarter: '2026-Q1',
      status: 'done',
      role: '데이터 계측 · 진단 알고리즘 개발',
      summary_public:
        '현장 BMS(BACnet) 1분 주기 센서 데이터에서 밸브 누설, 코일 파울링, 센서 드리프트를 자동 탐지하는 Python/LabVIEW 기반 FDD 리포팅 체계를 구축했습니다.',
      impact_public:
        '설비 고장 사전 탐지 리드타임 2주 확보, 연간 유지보수 점검 공수 40% 단축.',
      skill_ids: ['skill-bacnet', 'skill-python', 'skill-labview', 'skill-energyplus'],
      is_public: true,
      created_at: '2026-01-15T09:00:00.000Z',
      updated_at: now,
    },
  ];

  const project_reviews: ProjectReview[] = [
    {
      project_id: 'proj-2026-q4-dc-hybrid',
      kpi_target: 'AI 서버존 냉각 PUE 1.28 이하 달성 및 고객사 기본설계 승인',
      kpi_actual: 'PUE 1.24 달성(목표 대비 0.04 초과 개선), 발주처 기술평가 1위 선정 및 본설계 수주',
      contribution_pct: 80,
      troubleshooting:
        '고발열 랙 상단 재순환(Hot Aisle Recirculation)으로 상부 3U 온도 급상승 → CFD 파라미터 스터디로 블랭킹 패널 + 천장 리턴 덕트 배플 각도 최적화해 6.4℃ 저감.',
      manager_note:
        '발주처 기술 미팅에서 CFD 해석 근거를 직접 발표해 신뢰 확보. 연말 고과 최우수 핵심 성과.',
      updated_at: now,
    },
    {
      project_id: 'proj-2026-q3-cleanroom-oac',
      kpi_target: '클린룸 공조 에너지 15% 절감 및 차압 이탈 알람 월 2건 이하',
      kpi_actual: '에너지 21.3% 절감, 시운전 이후 3개월 연속 차압 이탈 0건 달성 + 직무발명 출원 완료',
      contribution_pct: 85,
      troubleshooting:
        '환절기 외기 습도 급변 구간에서 PID 댐퍼 헌팅 발생 → 엔탈피 데드밴드 및 피드포워드 보정항 적용으로 안정화.',
      manager_note: '현장 시운전 야간 대응 주도 및 표준 제어 시퀀스 사내 가이드 문서화 완료.',
      updated_at: now,
    },
    {
      project_id: 'proj-2026-q2-lowgwp-hp',
      kpi_target: '신규 저GWP 모델 IPLV +8% 이상 확보 및 인증 시험 통과',
      kpi_actual: 'IPLV +11.2% 확보, 공인 시험소 1차 합격으로 출시 일정 3주 단축',
      contribution_pct: 75,
      troubleshooting:
        '저부하 구간 증발기 냉매 편류로 과열도 진동 → 분배기 오리피스 직경 재설계 및 EEV 개도 맵 재튜닝.',
      manager_note: '유관 연구소 및 시험팀과 협업해 설계 변경 횟수 최소화.',
      updated_at: now,
    },
    {
      project_id: 'proj-2026-q1-fdd-bms',
      kpi_target: '주요 공조기 12대 이상진단 자동화 및 오경보율 10% 이하',
      kpi_actual: 'AHU 18대·냉동기 4대 확대 적용, 오경보율 3.8% 달성',
      contribution_pct: 90,
      troubleshooting:
        '현장 외기온도 센서 결측으로 규칙 기반 오탐 발생 → 이동 중앙값 필터 및 인접 센서 교차 검증 로직 도입.',
      manager_note: '운영팀 월간 에너지 리포트 자동 생성까지 확장해 높은 만족도 획득.',
      updated_at: now,
    },
  ];

  const publications_patents: PublicationPatent[] = [
    {
      id: 'pub-2026-oac-patent',
      type: 'patent',
      title: '외기 엔탈피 연동 클린룸 외조기(OAC) 가변풍량 및 차압 제어 장치',
      venue_or_number: '대한민국 특허청 · 10-2026-0098412',
      status: 'pending',
      author_role: '주발명자 (70%)',
      url: '',
      published_at: '2026-08-18',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'pub-2025-scie-paper',
      type: 'paper',
      title: 'CFD-Based Thermal Management Optimization of Hybrid Air-Liquid Cooling Systems for Data Centers',
      venue_or_number: 'Applied Thermal Engineering (SCIE) · DOI: 10.1016/j.applthermaleng.2025.124',
      status: 'registered',
      author_role: '제1저자',
      url: 'https://www.sciencedirect.com',
      published_at: '2025-11-12',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'pub-2024-kci-paper',
      type: 'paper',
      title: '저GWP 냉매(R-454B) 적용 히트펌프 칠러의 부분부하 COP 향상 특성 연구',
      venue_or_number: '대한설비공학회 논문집 (KCI) · Vol. 36, No. 6',
      status: 'registered',
      author_role: '공저자',
      url: '',
      published_at: '2024-06-20',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'pub-2026-internal-idf',
      type: 'patent',
      title: '[사내 직무발명] 2-Phase 액침냉각 모듈 응축 코일 압력 균형 구조',
      venue_or_number: 'INTERNAL-IDF-2026-042',
      status: 'submitted',
      author_role: '주발명자',
      url: '',
      published_at: '2026-11-28',
      is_public: false,
      updated_at: now,
    },
    {
      id: 'pub-2026-sarek-conf',
      type: 'paper',
      title: '고밀도 AI 서버존 공랭·수랭 하이브리드 배관 및 디퓨저 배치에 따른 CFD 열성능 평가',
      venue_or_number: '[학술대회] 대한설비공학회 2026 하계학술발표대회',
      status: 'registered',
      author_role: '발표자 / 제1저자',
      url: '',
      published_at: '2026-06-19',
      is_public: true,
      updated_at: now,
    },
  ];

  const credentials: Credential[] = [
    {
      id: 'cred-opic',
      type: 'english',
      name: 'OPIc (English)',
      issuer: 'ACTFL',
      score_or_grade: 'IH',
      acquired_at: '2026-02-05',
      expires_at: '2028-02-05',
      cert_no: 'OP-2026-88412',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'cred-toeic',
      type: 'english',
      name: 'TOEIC',
      issuer: 'ETS',
      score_or_grade: '915',
      acquired_at: '2025-05-18',
      expires_at: '2027-05-18',
      cert_no: 'TC-2025-44109',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'cred-hvac-eng',
      type: 'cert',
      name: '공조냉동기계기사',
      issuer: '한국산업인력공단',
      score_or_grade: '취득',
      acquired_at: '2020-11-15',
      expires_at: '',
      cert_no: '20201115482A',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'cred-energy-eng',
      type: 'cert',
      name: '에너지관리기사',
      issuer: '한국산업인력공단',
      score_or_grade: '취득',
      acquired_at: '2022-06-10',
      expires_at: '',
      cert_no: '22200610193B',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'cred-mech-eng',
      type: 'cert',
      name: '일반기계기사',
      issuer: '한국산업인력공단',
      score_or_grade: '취득',
      acquired_at: '2019-08-20',
      expires_at: '',
      cert_no: '19200820771C',
      is_public: true,
      updated_at: now,
    },
  ];

  const goals: Goal[] = [
    {
      id: 'goal-2027-q1-immersion',
      category: 'patent',
      title: '데이터센터 2-Phase 액침냉각 열교환 모듈 구조 특허 출원',
      target_quarter: '2027-Q1',
      status: 'in_progress',
      note: 'CFD 열해석 검증 완료 · 직무발명 명세서 작성 중',
      promoted_ref_id: '',
      promoted_collection: '',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'goal-2027-q2-pe',
      category: 'cert',
      title: '건축기계설비기술사 최종 취득',
      target_quarter: '2027-Q2',
      status: 'planned',
      note: '1차 필기 합격 완료 · 2차 구술 면접 대비',
      promoted_ref_id: '',
      promoted_collection: '',
      is_public: true,
      updated_at: now,
    },
  ];

  const blog_posts: BlogPost[] = [
    {
      id: 'blog-cfd-dc',
      title: 'ANSYS Fluent로 40kW AI 데이터센터 서버룸 열재순환(Hot Spot) 잡기',
      url: 'https://velog.io',
      platform: 'Tech Blog',
      published_at: '2026-11-08',
      tags: ['ANSYS Fluent', 'CFD', 'Data Center', 'HVAC'],
      summary:
        '다공성 매질(Porous Jump) 모델로 서버 랙 압력손실을 근사하고 블랭킹 패널 유무에 따른 상부 온도장 변화를 비교 정리했습니다.',
      project_id: 'proj-2026-q4-dc-hybrid',
      updated_at: now,
    },
    {
      id: 'blog-oac-enthalpy',
      title: '클린룸 외조기(OAC) 외기 엔탈피 제어로 하절기 재열 에너지 20% 줄인 실무 기록',
      url: 'https://velog.io',
      platform: 'Tech Blog',
      published_at: '2026-08-25',
      tags: ['OAC', 'Cleanroom', 'BACnet', 'Energy'],
      summary:
        '습공기선도 기반 노점 제어 포인트 선정과 환절기 댐퍼 헌팅을 줄인 피드포워드 시퀀스 설계 경험을 공유합니다.',
      project_id: 'proj-2026-q3-cleanroom-oac',
      updated_at: now,
    },
  ];

  return {
    profile,
    projects,
    project_photos: [],
    project_reviews,
    skills,
    publications_patents,
    credentials,
    goals,
    blog_posts,
  };
}
