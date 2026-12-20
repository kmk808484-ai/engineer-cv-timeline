# Engineer CV · Split-Pane + Quarterly Linear Timeline

좌측 고정 사이드바(프로필 · 핵심 스펙 요약 · Scroll-Spy 목차)와 우측 리니어 분기 타임라인(예정 목표 로드맵 · 분기별 프로젝트 · 마일스톤 배지 · 하단 정적 아카이브)을 결합한 엔지니어 경력기술서 및 성과 고과 관리 웹 애플리케이션입니다.

## 주요 기능

- **하이브리드 CV 메인 뷰 (`/`)**
  - 좌측 고정 사이드바(`280px`): 프로필, 핵심 스펙 요약(영어 D-day, 핵심 SW Top 5, 논문·특허 카운트), Scroll-Spy 목차, 권한별 하단 바
  - 우측 분기 타임라인: 최상단 점선 예정 목표 로드맵 노드, 분기별 프로젝트 카드 + 동일 분기 취득 자격/논문·특허 마일스톤 배지, URL 쿼리 필터(`?q=2026-Q4&skill=Python`)
  - 소유자 로그인 시 **고과 모드 토글** 활성화 → 각 프로젝트 하단에 비공개 KPI 목표/실적, 기여도 %, 장애대응 메모 즉시 확장
  - 하단 정적 아카이브: SW·기술 매트릭스(활용 프로젝트 수 자동 집계), 논문·특허 테이블, 자격증·영어 성적(만료 자동 숨김 및 D-day 계산), 기술 블로그 아카이브
- **숨김 단일 관리자 로그인 (`/login`)**
  - 공개 내비게이션에 노출하지 않고 직접 URL 또는 단축키(`Cmd+Shift+L` / `Ctrl+Shift+L`)로 진입
  - 지정된 단일 관리자 Google 계정만 허용
- **통합 관리자 대시보드 (`/admin`)**
  - 프로젝트 공개 CV 내용과 비공개 고과 KPI를 단일 화면 탭에서 동시 저장
  - **목표 → 아카이브 원클릭 승격**: 달성 시 `publications_patents`, `credentials`, 또는 `projects`에 초안 자동 생성 및 `promoted_ref_id` 연결
  - **블로그 URL OG 자동 파싱** (`/api/og`, 관리자 ID 토큰 검증 및 SSRF 차단)
  - **영어 성적 만료 90일 미만 경고** 및 만료 성적 공개 CV 자동 숨김
  - **전체 JSON 백업 / 복원** 및 **최근 4분기 샘플 데이터 원클릭 시드**
- **A4 경력기술서 인쇄 뷰 (`/export/cv`)**: `@media print` 최적화 단면 A4 PDF 출력
- **기간별 고과 집계기 (`/export/review`)**: 분기 범위 선택 시 KPI·달성 목표·논문/특허(비공개 포함)·자격을 표 및 마크다운으로 자동 조합해 원클릭 복사

## DB 레벨 보안 분리 (`firestore.rules`)

- `project_reviews` 컬렉션은 **단일 관리자(`email_verified == true`) 전용**으로 잠겨 있어 비로그인/비관리자 요청 시 DB 레벨에서 완전히 차단됩니다.
- `projects`, `publications_patents`, `credentials`, `goals`는 `is_public == true` 문서만 공개 조회를 허용합니다.

## 로컬 실행

```bash
bun install
bun run build
npm start
```
