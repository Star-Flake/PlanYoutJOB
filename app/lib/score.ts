import { OPIC_ORDER, getCert } from "./data";
import type { Company } from "./data";
import type { Plan, Profile } from "./planner";

/**
 * 준비도 점수 (기획서 5.4)
 *
 * "합격률 87%" 같은 확률 표기는 쓰지 않습니다.
 * 실제 합격 확률을 계산할 수 있는 데이터가 없고, 사용자가 그 숫자를 믿고
 * 지원 여부를 결정하면 진로 판단을 오도하기 때문입니다.
 *
 * 대신 "채용 공고에 명시된 요건을 얼마나 채웠는지"를 가중 합산한
 * 준비도 점수를 쓰고, 항목별 근거를 항상 함께 노출합니다.
 */

export type ScoreStatus = "충족" | "근접" | "부족" | "미입력";

export type ScoreItem = {
  key: string;
  label: string;
  /** 총점 100 중 이 항목이 차지하는 배점 */
  weight: number;
  /** 실제로 얻은 점수 (0 ~ weight) */
  earned: number;
  /** 계획을 완주했을 때 얻을 수 있는 점수 */
  projected: number;
  status: ScoreStatus;
  mine: string;
  target: string;
  /** 점수를 그렇게 준 이유 — 화면에 그대로 노출합니다 */
  reason: string;
};

export type Readiness = {
  /** 현재 점수 (0~100) */
  total: number;
  /** 계획 완주 시 예상 점수 (0~100) */
  projected: number;
  items: ScoreItem[];
  /** 점수 대비 가장 손해가 큰 항목 — 다음에 할 일 추천에 씀 */
  weakest: ScoreItem | null;
  headline: string;
};

export const WEIGHTS = {
  gpa: 20,
  toeic: 20,
  opic: 10,
  coreCerts: 40,
  plusCerts: 10,
} as const;

/**
 * 부분 점수.
 * target 이상이면 1, (target - span) 이하면 0, 그 사이는 선형.
 * 커트라인을 아깝게 못 넘긴 경우와 아예 준비가 안 된 경우를 구분하기 위한 것.
 */
function band(mine: number, target: number, span: number): number {
  if (mine <= 0) return 0;
  if (mine >= target) return 1;
  const floor = target - span;
  if (mine <= floor) return 0;
  return (mine - floor) / span;
}

function statusOf(ratio: number, entered: boolean): ScoreStatus {
  if (!entered) return "미입력";
  if (ratio >= 1) return "충족";
  if (ratio >= 0.5) return "근접";
  return "부족";
}

/** 계획에 이 자격증 과제가 있고, 목표 시즌 안에 끝낼 수 있는지 */
function coveredByPlan(plan: Plan | null, certId: string): boolean {
  if (!plan) return false;
  const related = plan.tasks.filter((t) => t.id.startsWith(`cert:${certId}:`));
  if (related.length === 0) return false;
  // 한 단계라도 목표 시즌을 넘기면 이번 시즌에는 반영할 수 없습니다.
  return related.every((t) => !t.tooLate);
}

export function scoreReadiness(
  profile: Profile,
  company: Company,
  plan: Plan | null,
): Readiness {
  const items: ScoreItem[] = [];

  // ── 학점 ────────────────────────────────────────────────
  const gpaRatio = band(profile.gpa, company.avgGpa, 0.6);
  items.push({
    key: "gpa",
    label: "학점",
    weight: WEIGHTS.gpa,
    earned: gpaRatio * WEIGHTS.gpa,
    // 학점은 남은 학기 성적에 달려 있어 계획 완주만으로 보장할 수 없습니다.
    // 예상 점수에서도 현재 값을 그대로 씁니다.
    projected: gpaRatio * WEIGHTS.gpa,
    status: statusOf(gpaRatio, profile.gpa > 0),
    mine: profile.gpa > 0 ? `${profile.gpa.toFixed(2)} / 4.5` : "미입력",
    target: `${company.avgGpa.toFixed(2)} 이상`,
    reason:
      profile.gpa <= 0
        ? "학점을 입력하면 점수에 반영됩니다."
        : profile.gpa >= company.avgGpa
          ? "기준을 넘었습니다. 방어만 하면 됩니다."
          : `기준까지 ${(company.avgGpa - profile.gpa).toFixed(2)} 부족합니다. 남은 학기 성적으로만 올릴 수 있어 예상 점수에는 반영하지 않습니다.`,
  });

  // ── TOEIC ───────────────────────────────────────────────
  const toeicRatio = band(profile.toeic, company.avgToeic, 200);
  const toeicPlanned = coveredByPlan(plan, "toeic");
  items.push({
    key: "toeic",
    label: "TOEIC",
    weight: WEIGHTS.toeic,
    earned: toeicRatio * WEIGHTS.toeic,
    projected: toeicPlanned ? WEIGHTS.toeic : toeicRatio * WEIGHTS.toeic,
    status: statusOf(toeicRatio, profile.toeic > 0),
    mine: profile.toeic > 0 ? `${profile.toeic}점` : "미보유",
    target: `${company.avgToeic}점 이상`,
    reason:
      profile.toeic >= company.avgToeic
        ? "기준을 넘었습니다."
        : toeicPlanned
          ? `계획표의 응시 일정을 지키면 ${WEIGHTS.toeic}점을 모두 채웁니다.`
          : "목표 시즌 안에 응시할 수 있는 회차가 없습니다.",
  });

  // ── OPIc ────────────────────────────────────────────────
  const mineIdx = OPIC_ORDER.indexOf(profile.opic);
  const targetIdx = OPIC_ORDER.indexOf(company.minOpic);
  const opicRatio = targetIdx <= 0 ? 1 : Math.min(1, mineIdx / targetIdx);
  const opicPlanned = coveredByPlan(plan, "opic");
  items.push({
    key: "opic",
    label: "OPIc",
    weight: WEIGHTS.opic,
    earned: opicRatio * WEIGHTS.opic,
    projected: opicPlanned ? WEIGHTS.opic : opicRatio * WEIGHTS.opic,
    status: statusOf(opicRatio, mineIdx > 0),
    mine: profile.opic,
    target: `${company.minOpic} 이상`,
    reason:
      opicRatio >= 1
        ? "기준을 넘었습니다."
        : opicPlanned
          ? "계획표의 응시 일정을 지키면 배점을 모두 채웁니다."
          : "목표 시즌 안에 응시할 수 있는 회차가 없습니다.",
  });

  // ── 핵심 자격증 ─────────────────────────────────────────
  const core = company.coreCerts;
  const coreOwned = core.filter((id) => profile.ownedCerts.includes(id));
  const corePlanned = core.filter(
    (id) => profile.ownedCerts.includes(id) || coveredByPlan(plan, id),
  );
  const coreRatio = core.length === 0 ? 1 : coreOwned.length / core.length;
  const coreProjRatio =
    core.length === 0 ? 1 : corePlanned.length / core.length;
  items.push({
    key: "coreCerts",
    label: "핵심 자격증",
    weight: WEIGHTS.coreCerts,
    earned: coreRatio * WEIGHTS.coreCerts,
    projected: coreProjRatio * WEIGHTS.coreCerts,
    status: statusOf(coreRatio, true),
    mine: `${coreOwned.length} / ${core.length}개 보유`,
    target: core.map((id) => getCert(id)?.name ?? id).join(", ") || "없음",
    reason:
      coreRatio >= 1
        ? "필요한 자격증을 모두 갖췄습니다."
        : `배점이 가장 큰 항목입니다. 미보유 ${core.length - coreOwned.length}개 중 ${corePlanned.length - coreOwned.length}개는 목표 시즌 안에 취득 가능합니다.`,
  });

  // ── 가점 자격증 ─────────────────────────────────────────
  const plus = company.plusCerts;
  const plusOwned = plus.filter((id) => profile.ownedCerts.includes(id));
  const plusPlanned = plus.filter(
    (id) => profile.ownedCerts.includes(id) || coveredByPlan(plan, id),
  );
  const plusRatio = plus.length === 0 ? 1 : plusOwned.length / plus.length;
  const plusProjRatio = plus.length === 0 ? 1 : plusPlanned.length / plus.length;
  items.push({
    key: "plusCerts",
    label: "가점 자격증",
    weight: WEIGHTS.plusCerts,
    earned: plusRatio * WEIGHTS.plusCerts,
    projected: plusProjRatio * WEIGHTS.plusCerts,
    status: statusOf(plusRatio, true),
    mine: `${plusOwned.length} / ${plus.length}개 보유`,
    target: plus.map((id) => getCert(id)?.name ?? id).join(", ") || "없음",
    reason:
      plusRatio >= 1
        ? "가점 항목까지 채웠습니다."
        : "없어도 지원은 가능하지만, 동점 상황에서 갈립니다.",
  });

  const total = Math.round(items.reduce((s, i) => s + i.earned, 0));
  const projected = Math.round(items.reduce((s, i) => s + i.projected, 0));

  // 가장 많이 잃고 있는 배점을 찾습니다 (남은 점수가 큰 순).
  const weakest =
    items
      .filter((i) => i.earned < i.weight)
      .sort((a, b) => b.weight - a.weight - (b.earned - a.earned))[0] ?? null;

  return {
    total,
    projected,
    items,
    weakest,
    headline: headlineFor(total, projected),
  };
}

function headlineFor(total: number, projected: number): string {
  const gain = projected - total;
  if (total >= 90) return "지원 요건을 대부분 갖췄습니다. 서류·면접에 집중하세요.";
  if (total >= 70)
    return gain > 0
      ? `기본기는 갖췄습니다. 계획을 완주하면 ${gain}점을 더 채웁니다.`
      : "기본기는 갖췄습니다. 남은 항목은 이번 시즌 안에 해결이 어렵습니다.";
  if (total >= 40)
    return gain > 0
      ? `아직 빈칸이 많지만 시간은 있습니다. 계획 완주 시 ${projected}점.`
      : "이번 시즌은 빠듯합니다. 다음 시즌 목표를 함께 검토하세요.";
  return gain >= 30
    ? `지금은 낮지만 계획을 완주하면 ${projected}점까지 올라갑니다.`
    : "목표 시즌을 한 텀 뒤로 잡는 편이 현실적입니다.";
}

/** 0~100 점수를 색 토큰으로 (그래프·배지 공용) */
export function scoreTone(score: number): "low" | "mid" | "high" {
  if (score >= 75) return "high";
  if (score >= 45) return "mid";
  return "low";
}
