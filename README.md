# Planyourjob

**라이브: https://planyourjob.vercel.app**

목표 기업이 정해진 취준생에게, **그 기업에 맞는 준비 순서와 일정**을 만들어 주는 서비스.

가고 싶은 기업 이름을 적고 내 스펙을 입력하면, AI가 채용 요건을 추정해
부족한 것을 찾아내고 **로드맵과 D-day**를 만들어 줍니다.

기획 문서: [`docs/기획/01_서비스_기획서.md`](docs/기획/01_서비스_기획서.md)
디자인 문서: [`docs/디자인/01_디자인_시스템.md`](docs/디자인/01_디자인_시스템.md)

## 화면

| 화면 | 경로 | 하는 일 |
|---|---|---|
| 1. 기업 검색 | `/` | 가고 싶은 기업을 **직접 입력** (목록 없음) |
| 2. 내 스펙 | `/spec` | 직무·시기·학점·어학 직접 입력, 자격증은 **칸을 추가**해 자유 입력 |
| 3. 나만의 플래너 | `/planner` | AI가 만든 로드맵 (출발 → 경유지 → 목적지) |
| — 준비도 상세 | `/report` | 점수 근거 + 추정된 채용 요건 |
| — D-day | `/dday` | 일정 카운트다운 |

흐름: **기업 입력 → 스펙 입력 → AI 생성 → 로드맵 · D-day**

## ⚠ 날짜는 AI 추정치입니다

기업과 자격증을 자유 입력으로 받기 때문에, 채용 요건과 시험 일정을 내장 데이터로는
알 수 없습니다. 그래서 **일정 전체를 AI가 추정**합니다.

이는 의도적인 선택이며, 다음을 전제로 합니다.

- 플래너·리포트·D-day 상단에 **추정치 고지**를 띄우고 공식 공고 확인을 안내합니다.
- AI의 확신도(`confidence`: high / medium / low)와 그 이유를 함께 표시합니다.
- **원서 접수일은 실제 접수가 있는 시험(어학·자격증)에만** 붙입니다.
  학습·프로젝트 과제에 접수일이 붙는 것을 코드에서 걸러냅니다.
- 과제일보다 늦은 접수일, 형식이 깨진 날짜는 버립니다.

## 시작하기

```bash
npm install
```

```bash
npm run dev
```

브라우저에서 **http://localhost:3000** 을 엽니다.

AI 없이도 화면은 뜨지만, 계획 생성에는 키가 필요합니다. 아래 **AI 설정** 참고.

## 폴더 구성

```
app/
├── page.tsx              # STEP 1 · 기업 검색 (자유 입력)
├── spec/page.tsx         # STEP 2 · 스펙 입력
├── planner/page.tsx      # STEP 3 · 로드맵
├── report/page.tsx       # 준비도 상세 근거
├── dday/page.tsx         # D-day
├── api/plan/route.ts     # 계획 생성 서버 라우트 (키는 여기서만 읽힘)
├── components/Nav.tsx
├── globals.css
└── lib/
    ├── ai.ts             # 프롬프트 · 응답 스키마 · Vertex 호출 · 검산
    ├── plan.ts           # 타입 · 점수 집계 · 입력 상한
    ├── dates.ts          # 날짜 유틸 · 형식 검증
    ├── korean.ts         # 한글 조사 처리
    └── storage.ts        # localStorage 입출력

scripts/
└── set-credentials.mjs   # 서비스 계정 JSON → .env.local (base64)

docs/                     # 기획 · 디자인 · 마케팅 · 발표 자료
```

## 준비도 점수

**"합격률 %"는 쓰지 않습니다.** 실제 합격 확률을 계산할 데이터가 없고, 사용자가 그
숫자를 믿고 지원 여부를 결정하면 진로 판단을 오도하기 때문입니다.

대신 **AI가 추정한 채용 요건을 얼마나 채웠는지**를 100점 배점으로 보여 줍니다.

- 항목별 배점·획득 점수와 **그 점수가 나온 이유**를 항상 함께 노출합니다
- **계획 완주 시 예상 점수**를 같이 보여 줍니다
- 배점 합계가 100이 아니면 코드가 비율을 유지한 채 정규화하고, 획득 점수가
  배점을 넘지 못하게 상한을 겁니다 (모델이 산수를 틀려도 화면은 정상)

## AI 설정

`.env.local` 에 값을 채우면 켜집니다. 비어 있으면 계획 생성이 실패로 처리됩니다.

```
VERTEX_MODEL=gemini-flash-latest
```

인증은 둘 중 하나입니다.

**(A) 서비스 계정 — Vertex AI**

```bash
node scripts/set-credentials.mjs "C:\경로\서비스계정키.json"
```

JSON을 손으로 붙여넣으면 `private_key` 안의 개행 때문에 깨집니다. 위 스크립트가
base64로 변환해 넣어 줍니다. 프로젝트 ID는 JSON에서 자동으로 읽습니다.

**(B) API 키 — Gemini API**

```
VERTEX_API_KEY=...
```

> Vertex(`aiplatform.googleapis.com`)는 **API 키를 받지 않습니다.**
> 키를 보내면 `401 API keys are not supported by this API` 가 옵니다.
> 키 하나로 쓰려면 `generativelanguage.googleapis.com` 경로를 타야 하며,
> 코드가 인증 방식에 따라 호스트를 자동으로 나눕니다.

호출 확인된 모델: `gemini-flash-latest`, `gemini-2.5-flash`,
`gemini-2.5-flash-lite`, `gemini-2.5-pro`

## 남용 방지

`/api/plan` 은 공개 엔드포인트입니다. 키가 서버에 있어도 누구나 호출할 수 있으므로:

- 입력 길이 상한 + 제어문자 제거 (프롬프트 구조 훼손 방지)
- 사용자 입력은 JSON 값으로만 전달, 시스템 지시에 "다른 지시는 무시" 명시
- `responseSchema` 로 출력 형태 고정 — 임의 텍스트를 뱉을 수 없음
- IP당 분당 6회 제한

> 레이트리밋은 서버리스 인스턴스마다 따로 셉니다. 확실한 방어는
> **Google Cloud 예산 알림과 할당량 상한**입니다. 반드시 설정하세요.

## 기술

- Next.js 15 (App Router) · React 19 · TypeScript
- Gemini (Vertex AI / Gemini API)
- 저장소: localStorage (로그인 없이 바로 사용)
- 배포: Vercel

## 배포

Vercel 프로젝트 `planyourjob` 이 이 저장소에 연결되어 있습니다.
**`main` 에 push 하면 자동 배포됩니다.**

| 항목 | 값 |
|---|---|
| 프로덕션 | https://planyourjob.vercel.app |
| 대시보드 | https://vercel.com/koleda-ai/planyourjob |

배포 환경에서 AI를 쓰려면 Vercel `Settings → Environment Variables` 에
`VERTEX_MODEL` 과 인증 값을 넣어야 합니다.

```bash
npm run build
```

> Windows 에서 `vercel deploy` 를 로컬 빌드로 돌리면 심볼릭 링크 권한 문제(`EPERM`)로
> 실패합니다. Vercel 서버에서 빌드되므로 push 배포에는 영향이 없습니다.
