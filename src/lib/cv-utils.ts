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
import { GOAL_CATEGORY_LABELS, PUB_STATUS_LABELS, ADMIN_EMAIL } from '@/types/cv';

export function parseQuarterValue(quarter: string): number {
  const m = /^(\d{4})-Q([1-4])$/.exec(quarter.trim());
  if (!m) return 0;
  return Number(m[1]) * 10 + Number(m[2]);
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

  const matchedCreds = bundle.credentials
    .filter((c) => isQuarterInRange(dateToQuarter(c.acquired_at), fromQuarter, toQuarter))
    .sort((a, b) => b.acquired_at.localeCompare(a.acquired_at));

  const lines: string[] = [];
  const profileName = bundle.profile?.name || '엔지니어';
  lines.push(`# 성과 고과 요약 리포트 (${fromQuarter} ~ ${toQuarter})`);
  lines.push('');
  lines.push(`- **작성자**: ${profileName}${bundle.profile?.role ? ` (${bundle.profile.role})` : ''}`);
  lines.push(`- **집계 기간**: ${fromQuarter} ~ ${toQuarter}`);
  lines.push(
    `- **요약**: 프로젝트 ${matchedProjects.length}건 · 달성 목표 ${matchedGoals.length}건 · 논문/특허 ${matchedPubs.length}건 · 자격/어학 ${matchedCreds.length}건`
  );
  lines.push('');

  lines.push('## 1. 분기별 핵심 프로젝트 및 KPI 실적');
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
      lines.push(`- **역할**: ${p.role}${skillNames ? ` | **활용 기술**: ${skillNames}` : ''}`);
      lines.push(`- **핵심 요약**: ${p.summary_public}`);
      lines.push(`- **정량/정성 성과**: ${p.impact_public}`);
      if (r) {
        lines.push(`- **KPI 목표 / 실적**: ${r.kpi_target} → **${r.kpi_actual}** (기여도 ${r.contribution_pct}%)`);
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

  lines.push('## 2. 달성 목표 (Roadmap Achievements)');
  lines.push('');
  if (matchedGoals.length === 0) {
    lines.push('_해당 기간에 달성 완료된 목표가 없습니다._');
  } else {
    for (const g of matchedGoals) {
      lines.push(
        `- [${g.target_quarter}] **${GOAL_CATEGORY_LABELS[g.category]}** — ${g.title}`
      );
    }
  }
  lines.push('');

  lines.push('## 3. 논문 · 특허 실적 (사내 비공개 직무발명 포함)');
  lines.push('');
  if (matchedPubs.length === 0) {
    lines.push('_해당 기간에 등록된 논문/특허가 없습니다._');
  } else {
    lines.push('| 구분 | 제목 | 학회 / 출원번호 | 상태 | 저자 역할 | 일자 | 공개 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const pub of matchedPubs) {
      lines.push(
        `| ${pub.type === 'paper' ? '논문' : '특허'} | ${pub.title} | ${pub.venue_or_number} | ${PUB_STATUS_LABELS[pub.status]} | ${pub.author_role} | ${pub.published_at} | ${pub.is_public ? '공개' : '비공개'} |`
      );
    }
  }
  lines.push('');

  lines.push('## 4. 취득 자격증 및 어학 성적');
  lines.push('');
  if (matchedCreds.length === 0) {
    lines.push('_해당 기간에 취득한 자격증/어학 성적이 없습니다._');
  } else {
    lines.push('| 구분 | 명칭 | 발급기관 | 등급/점수 | 취득일 | 만료일 |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const c of matchedCreds) {
      const exp = getEffectiveExpiresAt(c) || '영구';
      lines.push(
        `| ${c.type === 'english' ? '어학' : '자격증'} | ${c.name} | ${c.issuer} | ${c.score_or_grade} | ${c.acquired_at} | ${exp} |`
      );
    }
  }
  lines.push('');

  return lines.join('\n');
}

export function buildSampleCvSeedData(): Omit<FullBackupPayload, 'exported_at' | 'version'> {
  const now = new Date().toISOString();

  const profile: Profile = {
    name: '김민규',
    role: 'Systems & Embedded AI Software Engineer',
    bio: '실시간 데이터 파이프라인, 시뮬레이션 자동화, 엣지 추론 최적화를 중심으로 분기별 성과를 기록하는 엔지니어 CV입니다.',
    email: ADMIN_EMAIL,
    github_url: 'https://github.com/kmk808484-ai',
    blog_url: 'https://velog.io',
    location: 'Seoul, South Korea',
    updated_at: now,
  };

  const skills: Skill[] = [
    { id: 'skill-python', category: '언어', name: 'Python', level: 4, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-cpp', category: '언어', name: 'C++17', level: 3, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-ts', category: '언어', name: 'TypeScript', level: 3, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-matlab', category: 'SW', name: 'MATLAB / Simulink', level: 4, last_used_quarter: '2026-Q3', updated_at: now },
    { id: 'skill-pytorch', category: '프레임워크', name: 'PyTorch', level: 4, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-nextjs', category: '프레임워크', name: 'Next.js', level: 3, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-docker', category: '툴', name: 'Docker / Linux', level: 3, last_used_quarter: '2026-Q4', updated_at: now },
    { id: 'skill-tensorrt', category: 'SW', name: 'TensorRT', level: 3, last_used_quarter: '2026-Q3', updated_at: now },
  ];

  const projects: Project[] = [
    {
      id: 'proj-2026-q4-edge-runtime',
      title: '멀티모달 센서 퓨전 엣지 추론 런타임 경량화',
      quarter: '2026-Q4',
      status: 'active',
      role: '테크 리드 · 추론 엔진 아키텍트',
      summary_public:
        '이기종 카메라·라이다 입력을 단일 비동기 파이프라인으로 통합하고 INT8 양자화 기반 경량 런타임을 설계했습니다.',
      impact_public:
        'P99 추론 지연시간 42ms → 19ms(-54.8%) 단축, GPU 메모리 피크 38% 절감 및 현장 배포 이미지 크기 1.4GB 축소.',
      skill_ids: ['skill-python', 'skill-cpp', 'skill-pytorch', 'skill-tensorrt', 'skill-docker'],
      is_public: true,
      created_at: '2026-10-05T09:00:00.000Z',
      updated_at: now,
    },
    {
      id: 'proj-2026-q3-sim-pipeline',
      title: '분산 HIL 시뮬레이션 자동 검증 플랫폼 구축',
      quarter: '2026-Q3',
      status: 'done',
      role: '메인 개발자 (아키텍처 설계 및 CI 연동)',
      summary_public:
        '야간 배치로 수동 실행하던 제어 로직 회귀 테스트를 컨테이너 기반 병렬 시뮬레이션 워크플로우로 전환했습니다.',
      impact_public:
        '전체 시나리오 검증 시간 9.5시간 → 1.2시간으로 87% 단축, 릴리즈 전 결함 사전 탐지율 2.3배 향상.',
      skill_ids: ['skill-python', 'skill-matlab', 'skill-docker', 'skill-ts'],
      is_public: true,
      created_at: '2026-07-08T09:00:00.000Z',
      updated_at: now,
    },
    {
      id: 'proj-2026-q2-telemetry-ui',
      title: '실시간 장비 텔레메트리 이상탐지 대시보드',
      quarter: '2026-Q2',
      status: 'done',
      role: '풀스택 엔지니어',
      summary_public:
        '고빈도 시계열 로그에서 드리프트와 스파이크를 실시간 시각화하고 엔지니어가 원인 구간을 3클릭 내에 추적할 수 있는 웹 콘솔을 개발했습니다.',
      impact_public:
        '현장 장애 원인 분석 평균 소요시간(MTTR) 4.2시간 → 45분 단축, 유관 3개 팀 월간 활성 사용자 100% 전환.',
      skill_ids: ['skill-ts', 'skill-nextjs', 'skill-python'],
      is_public: true,
      created_at: '2026-04-10T09:00:00.000Z',
      updated_at: now,
    },
    {
      id: 'proj-2026-q1-calibration',
      title: '자동 캘리브레이션 파라미터 최적화 모듈',
      quarter: '2026-Q1',
      status: 'done',
      role: '알고리즘 엔지니어',
      summary_public:
        '베이지안 최적화 기법을 도입해 수작업에 의존하던 제어기 튜닝 파라미터 탐색 프로세스를 자동화했습니다.',
      impact_public:
        '신규 모델 셋업 공수 5인일 → 0.5인일로 절감, 기준 트랙 오차 RMS 14% 개선.',
      skill_ids: ['skill-python', 'skill-matlab', 'skill-cpp'],
      is_public: true,
      created_at: '2026-01-15T09:00:00.000Z',
      updated_at: now,
    },
  ];

  const project_reviews: ProjectReview[] = [
    {
      project_id: 'proj-2026-q4-edge-runtime',
      kpi_target: 'P99 레이턴시 25ms 이하 달성 및 3개 핵심 라인 PoC 완료',
      kpi_actual: 'P99 19ms 달성(목표 대비 +24% 초과), 3개 라인 조기 적용 및 2027 상반기 양산 확정',
      contribution_pct: 75,
      troubleshooting:
        'CUDA 스트림 경합으로 4시간 연속 구동 시 간헐적 메모리 단편화 발생 → 고정 풀 Allocator 도입 및 프로파일러 자동 경보 추가해 해결.',
      manager_note:
        '유관 하드웨어 팀과 스펙 협의를 직접 리드하며 일정 지연 없이 릴리즈 완료. 연말 고과 핵심 어필 항목.',
      updated_at: now,
    },
    {
      project_id: 'proj-2026-q3-sim-pipeline',
      kpi_target: '회귀 테스트 소요시간 3시간 이내 단축',
      kpi_actual: '1.2시간 달성 (목표 대비 2.5배 초과 달성), 주간 릴리즈 주기 정착',
      contribution_pct: 85,
      troubleshooting:
        '라이선스 서버 동시 접속 한도로 병렬 워커 실패 → 지수 백오프 큐 및 스냅샷 캐싱으로 재시도율 0.2% 미만 유지.',
      manager_note:
        '팀 내 테스트 문화 혁신에 기여. 사내 우수 엔지니어링 사례 발표 완료.',
      updated_at: now,
    },
    {
      project_id: 'proj-2026-q2-telemetry-ui',
      kpi_target: '주요 장애 분석 리드타임 50% 이상 단축',
      kpi_actual: 'MTTR 82% 단축 (4.2h → 45m), 3개 부서 공식 진단 툴로 채택',
      contribution_pct: 90,
      troubleshooting:
        '10만 포인트 이상 시계열 렌더링 시 브라우저 프레임 드랍 → LTTB 다운샘플링 + Web Worker 전처리로 60fps 유지.',
      manager_note:
        '현장 엔지니어 피드백을 2주 스프린트로 빠르게 반영해 높은 내부 만족도 획득.',
      updated_at: now,
    },
    {
      project_id: 'proj-2026-q1-calibration',
      kpi_target: '셋업 공수 50% 절감 및 제어 오차 10% 개선',
      kpi_actual: '셋업 공수 90% 절감, RMS 오차 14% 개선',
      contribution_pct: 70,
      troubleshooting:
        '실차 데이터 노이즈로 초기 최적화 수렴 불안정 → 강건 손실 함수(Huber) 적용으로 수렴 분산 60% 감소.',
      manager_note: '신규 입사자 온보딩 문서와 튜닝 가이드까지 함께 정리함.',
      updated_at: now,
    },
  ];

  const publications_patents: PublicationPatent[] = [
    {
      id: 'pub-2026-patent-1',
      type: 'patent',
      title: '이기종 센서 동기화 기반 실시간 양자화 추론 스케줄링 장치 및 방법',
      venue_or_number: 'KR-10-2026-0148291',
      status: 'pending',
      author_role: '주발명자 (기여도 70%)',
      url: '',
      published_at: '2026-10-22',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'pub-2026-paper-1',
      type: 'paper',
      title: 'Adaptive INT8 Calibration under Non-Stationary Sensor Drift',
      venue_or_number: 'IEEE Embedded Systems Letters',
      status: 'registered',
      author_role: '제1저자',
      url: 'https://ieeexplore.ieee.org',
      published_at: '2026-08-14',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'pub-2026-internal-patent',
      type: 'patent',
      title: '[사내 직무발명] 차세대 제어기 이상 징후 사전 격리 프로토콜',
      venue_or_number: 'INTERNAL-IDF-2026-088',
      status: 'submitted',
      author_role: '주발명자',
      url: '',
      published_at: '2026-11-30',
      is_public: false,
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
      acquired_at: '2025-05-18',
      expires_at: '2027-05-18',
      cert_no: 'OP-2025-88412',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'cred-toeic-expiring',
      type: 'english',
      name: 'TOEIC',
      issuer: 'ETS / YBM',
      score_or_grade: '915',
      acquired_at: '2025-02-10',
      expires_at: '2027-02-10',
      cert_no: 'TC-2025-44109',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'cred-cka',
      type: 'cert',
      name: '정보처리기사',
      issuer: '한국산업인력공단',
      score_or_grade: '최종 합격',
      acquired_at: '2026-06-12',
      expires_at: '',
      cert_no: '26201048291A',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'cred-adsp',
      type: 'cert',
      name: 'SQLD (SQL 개발자)',
      issuer: '한국데이터산업진흥원',
      score_or_grade: '자격 취득',
      acquired_at: '2026-03-20',
      expires_at: '',
      cert_no: 'SQLD-0541928',
      is_public: true,
      updated_at: now,
    },
  ];

  const goals: Goal[] = [
    {
      id: 'goal-2027-q1-patent',
      category: 'patent',
      title: '엣지 동적 배치 스케줄링 알고리즘 해외 PCT 특허 출원',
      target_quarter: '2027-Q1',
      status: 'in_progress',
      promoted_ref_id: '',
      promoted_collection: '',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'goal-2027-q1-english',
      category: 'english',
      title: 'OPIc AL 등급 갱신 취득',
      target_quarter: '2027-Q1',
      status: 'planned',
      promoted_ref_id: '',
      promoted_collection: '',
      is_public: true,
      updated_at: now,
    },
    {
      id: 'goal-2027-q2-paper',
      category: 'paper',
      title: '실시간 HIL 병렬 검증 아키텍처 국제 학회(ICRA/IROS) 워크숍 논문 투고',
      target_quarter: '2027-Q2',
      status: 'planned',
      promoted_ref_id: '',
      promoted_collection: '',
      is_public: true,
      updated_at: now,
    },
  ];

  const blog_posts: BlogPost[] = [
    {
      id: 'blog-1',
      title: 'TensorRT INT8 양자화 시 정확도 손실을 1% 미만으로 줄인 실전 캘리브레이션 기록',
      url: 'https://velog.io',
      platform: 'Velog',
      published_at: '2026-11-12',
      tags: ['TensorRT', 'INT8', 'Edge AI'],
      summary: '비정상 분포 센서 입력에서 MinMax 대신 Entropy 캘리브레이터를 튜닝해 정확도와 레이턴시를 동시에 잡은 실험 정리.',
      project_id: 'proj-2026-q4-edge-runtime',
      updated_at: now,
    },
    {
      id: 'blog-2',
      title: 'Docker 기반 HIL 병렬 회귀 테스트 파이프라인을 8배 빠르게 만든 아키텍처 메모',
      url: 'https://velog.io',
      platform: 'Velog',
      published_at: '2026-08-29',
      tags: ['Docker', 'CI/CD', 'Simulation'],
      summary: '라이선스 병목 회피와 시나리오 샤딩으로 야간 9시간 배치를 70분대로 단축한 구현 패턴을 공유합니다.',
      project_id: 'proj-2026-q3-sim-pipeline',
      updated_at: now,
    },
  ];

  return {
    profile,
    projects,
    project_reviews,
    skills,
    publications_patents,
    credentials,
    goals,
    blog_posts,
  };
}
