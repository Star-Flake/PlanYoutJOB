import { daysUntil, isValidDate } from "./dates";

/**
 * 자유 입력 기반 모델.
 *
 * 기업·자격증을 목록에서 고르지 않고 사용자가 직접 적기 때문에, 채용 요건과
 * 시험 일정을 우리가 가진 데이터로는 알 수 없습니다. 그래서 이 둘을 AI 가
 * 추정합니다.
 *
 * ⚠ 여기 들어오는 모든 날짜는 **AI 추정치**입니다. 공식 공고가 아닙니다.
 *   화면에서는 반드시 추정임을 밝히고, 공식 공고 확인을 안내해야 합니다.
 *   (이 선택의 배경은 docs/기획/01_서비스_기획서.md 8장 참고)
 */

// ─────────────────────────────────────────────────────────────
// 사용자 입력
// ─────────────────────────────────────────────────────────────

export const OPIC_ORDER = [
  "없음",
  "IL",
  "IM1",
  "IM2",
  "IM3",
  "IH",
  "AL",
] as const;
export type OpicGrade = (typeof OPIC_ORDER)[number];

export type OwnedCert = {
  /** 화면에서 행을 구분하기 위한 값 */
  key: string;
  name: string;
};

export type Profile = {
  /** 자유 입력 기업명 */
  companyName: string;
  /** 희망 직무 */
  jobTitle: string;
  /** 목표 시기 (예: "2027년 상반기") */
  targetSeason: string;
  nickname: string;
  major: string;
  year: string;
  gpa: number;
  toeic: number;
  opic: OpicGrade;
  /** 직접 추가한 자격증·어학·수상 */
  certs: OwnedCert[];
};

export const EMPTY_PROFILE: Profile = {
  companyName: "",
  jobTitle: "",
  targetSeason: "",
  nickname: "",
  major: "",
  year: "3학년",
  gpa: 0,
  toeic: 0,
  opic: "없음",
  certs: [],
};

export const YEARS = [
  "1학년",
  "2학년",
  "3학년",
  "4학년",
  "졸업예정",
  "졸업",
] as const;

/** 입력 길이 상한 — 서버 검증과 같은 값을 씁니다 */
export const LIMITS = {
  companyName: 40,
  jobTitle: 40,
  targetSeason: 20,
  nickname: 20,
  major: 30,
  certName: 40,
  maxCerts: 15,
} as const;

// ─────────────────────────────────────────────────────────────
// AI 가 돌려주는 계획
// ─────────────────────────────────────────────────────────────

export type MilestoneKind =
  | "어학"
  | "자격증"
  | "서류"
  | "인적성"
  | "경험"
  | "기타";

/** 관문 안에 들어가는 준비 과정 한 줄 */
export type Step = {
  title: string;
  detail: string;
  /** 예: "9~10월", "시험 2주 전" */
  period: string;
};

/**
 * 큰 관문 하나.
 * 로드맵에는 이것만 큼직하게 보이고, 눌러야 안의 일정·준비 과정이 펼쳐집니다.
 */
export type Milestone = {
  id: string;
  /** 예: "토익 900점", "컴활 1급" */
  title: string;
  kind: MilestoneKind;
  priority: "필수" | "권장";
  /** 이 관문을 끝내는 날 (AI 추정) */
  date: string;
  /** 원서 접수 시작일 — 시험이 있는 관문만 (AI 추정) */
  applyDate?: string;
  /** AI 가 제안한 접수처 주소. 코드에 등록된 공식 사이트가 있으면 그쪽이 우선입니다. */
  applyUrl?: string;
  /** 한 줄 요약 */
  detail: string;
  /** 왜 이게 필요한지 */
  tip: string;
  /** 완료 시 오르는 준비도 점수 */
  scoreGain: number;
  /** 이 관문을 통과하기 위한 준비 과정 */
  steps: Step[];
};

export type Requirement = {
  label: string;
  /** 기업이 요구하는 수준 */
  target: string;
  /** 지원자의 현재 값 */
  mine: string;
  met: boolean;
  /** 이 항목의 배점 (합계 100) */
  weight: number;
  /** 획득 점수 */
  earned: number;
  /** 계획 완주 시 획득 가능 점수 */
  projected: number;
  reason: string;
};

/** 웹검색으로 확인한 근거 출처 */
export type Source = {
  title: string;
  uri: string;
};

/**
 * 지원 자격 자체가 되는지.
 * 예: LH 6급은 고졸 전형이라 대학 재학생은 지원할 수 없습니다.
 * 이런 경우 계획을 짜기 전에 먼저 알려야 합니다.
 */
export type Eligibility = {
  eligible: boolean;
  /** 자격이 안 되는 이유, 또는 확인이 필요한 조건 */
  reason: string;
};

export type AiPlan = {
  /** 웹검색 단계에서 정리한 채용 사실 (화면에 그대로 보여줍니다) */
  research: string;
  sources: Source[];
  /** 검증 단계에서 걸러낸 항목 설명 */
  checked: string[];
  eligibility: Eligibility;
  company: {
    name: string;
    job: string;
    season: string;
    /** AI 추정 접수 시작 · 마감 */
    applyStart: string;
    applyEnd: string;
    aptitudeTest: string;
    note: string;
    /** 채용 공고 페이지 (AI 제안, 검증 후 사용) */
    careerUrl?: string;
  };
  requirements: Requirement[];
  milestones: Milestone[];
  summary: string;
  risk: string;
  resumeAngle: string;
  /** 이 기업에 대해 AI 가 얼마나 확신하는지 */
  confidence: "high" | "medium" | "low";
  /** 확신이 낮은 이유 등 단서 */
  confidenceNote: string;
};

/** 저장된 계획 — 어떤 입력으로 만들었는지 함께 남깁니다 */
export type StoredPlan = {
  plan: AiPlan;
  /** 만든 시각 (ISO) */
  createdAt: string;
  /** 입력이 바뀌었는지 판단할 지문 */
  signature: string;
};

// ─────────────────────────────────────────────────────────────
// 파생 계산 — 전부 코드가 합니다
// ─────────────────────────────────────────────────────────────

/** 입력이 바뀌면 계획을 다시 받아야 하므로 지문을 만듭니다 */
export function signatureOf(p: Profile): string {
  return [
    p.companyName,
    p.jobTitle,
    p.targetSeason,
    p.major,
    p.year,
    p.gpa,
    p.toeic,
    p.opic,
    p.certs
      .map((c) => c.name.trim())
      .filter(Boolean)
      .sort()
      .join("|"),
  ].join("::");
}

/** 아무것도 완료하지 않은 지금 점수 */
export function totalScore(plan: AiPlan): number {
  return Math.round(plan.requirements.reduce((s, r) => s + r.earned, 0));
}

export function projectedScore(plan: AiPlan): number {
  return Math.round(plan.requirements.reduce((s, r) => s + r.projected, 0));
}

/**
 * 통과한 관문을 반영한 실시간 점수.
 * 체크할 때마다 그 관문의 scoreGain 만큼 올라갑니다.
 */
export function liveScore(plan: AiPlan, doneIds: string[]): number {
  const base = plan.requirements.reduce((s, r) => s + r.earned, 0);
  const gained = plan.milestones
    .filter((m) => doneIds.includes(m.id))
    .reduce((s, m) => s + m.scoreGain, 0);
  return Math.round(Math.min(100, base + gained));
}

export function scoreTone(score: number): "low" | "mid" | "high" {
  if (score >= 75) return "high";
  if (score >= 45) return "mid";
  return "low";
}

/** 날짜순으로 정렬된 경유지 (유효한 날짜만) */
export function sortedMilestones(plan: AiPlan): Milestone[] {
  return [...plan.milestones]
    .filter((m) => isValidDate(m.date))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** 목표 접수일까지 남은 일수 */
export function daysToGoal(plan: AiPlan): number | null {
  return isValidDate(plan.company.applyStart)
    ? daysUntil(plan.company.applyStart)
    : null;
}

/** 접수 시작일보다 늦어 이번 시즌에 못 넣는 일정 */
export function isTooLate(plan: AiPlan, m: Milestone): boolean {
  if (!isValidDate(plan.company.applyStart)) return false;
  return m.date > plan.company.applyStart;
}

export const CONFIDENCE_TEXT: Record<AiPlan["confidence"], string> = {
  high: "공개 채용 정보가 비교적 뚜렷한 기업입니다",
  medium: "공개 정보가 제한적이라 일부는 업계 관행 기준입니다",
  low: "공개 정보가 거의 없어 일반적인 기준으로 채웠습니다",
};
