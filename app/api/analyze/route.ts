import { NextRequest, NextResponse } from "next/server";
import { COMPANIES, OPIC_ORDER, OpicGrade, CERTS } from "../../lib/data";
import { EMPTY_PROFILE, Profile, buildPlan } from "../../lib/planner";
import { scoreReadiness } from "../../lib/score";
import { buildContext, generateInsight, readConfig } from "../../lib/ai";

export const runtime = "nodejs";
// 날짜 기준 계산이 들어가므로 캐시하지 않습니다.
export const dynamic = "force-dynamic";

/**
 * AI 분석 창구.
 *
 * 이 라우트는 인터넷에 공개되어 있습니다. 키가 서버에 있어도, 아무나 호출해
 * 남의 결제로 모델을 쓸 수 있다는 게 실질적인 위험입니다. 그래서:
 *
 *  1) 자유 텍스트를 받지 않습니다. 기업은 우리 목록의 id 만, 스펙은 숫자 범위로
 *     자릅니다. 프롬프트에 들어가는 문자열은 전부 서버가 고른 값입니다.
 *     → 프롬프트 인젝션도, 범용 LLM 프록시로 악용되는 것도 함께 막힙니다.
 *  2) IP 당 호출 횟수를 제한합니다.
 *  3) 실패하면 규칙 기반 결과로 폴백합니다. 화면은 죽지 않습니다.
 */

const RATE_LIMIT = 8; // 분당 허용 횟수
const WINDOW_MS = 60_000;
const TIMEOUT_MS = 20_000;

/**
 * 서버리스라 인스턴스마다 따로 셉니다. 완벽한 방어는 아니지만
 * 단순 반복 호출은 막아줍니다. 본격적으로 막으려면 Redis 등이 필요합니다.
 */
const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now > rec.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  rec.count += 1;
  return rec.count > RATE_LIMIT;
}

function clamp(v: unknown, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(min, n));
}

/** 우리가 아는 자격증 id 만 통과 */
function knownCerts(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const valid = new Set(CERTS.map((c) => c.id));
  return v.filter((x): x is string => typeof x === "string" && valid.has(x));
}

export async function POST(req: NextRequest) {
  const cfg = readConfig();
  if (!cfg) {
    // 키가 없으면 AI 없이 동작 — 오류가 아니라 정상적인 기본 상태입니다.
    return NextResponse.json(
      { ok: false, reason: "not-configured", insight: null },
      { status: 200 },
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  if (rateLimited(ip)) {
    return NextResponse.json(
      { ok: false, reason: "rate-limited", insight: null },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, reason: "bad-json", insight: null },
      { status: 400 },
    );
  }

  // ── 입력 검증: 화이트리스트 + 범위 제한 ──────────────────
  const company = COMPANIES.find((c) => c.id === body.companyId);
  if (!company) {
    return NextResponse.json(
      { ok: false, reason: "unknown-company", insight: null },
      { status: 400 },
    );
  }

  const hiring =
    company.hiring.find((h) => h.id === body.hiringId) ?? company.hiring[0];

  const opic = OPIC_ORDER.includes(body.opic as OpicGrade)
    ? (body.opic as OpicGrade)
    : "없음";

  // 사용자가 보낸 문자열 중 프롬프트에 들어가는 것은 없습니다.
  // (닉네임·직접 입력 자격증은 분석에 쓰지 않으므로 통째로 버립니다.)
  const profile: Profile = {
    ...EMPTY_PROFILE,
    companyId: company.id,
    hiringId: hiring.id,
    major: company.majors.includes(body.major as string)
      ? (body.major as string)
      : typeof body.major === "string" && body.major.length <= 20
        ? body.major
        : "",
    year: typeof body.year === "string" && body.year.length <= 10 ? body.year : "",
    gpa: clamp(body.gpa, 0, 4.5),
    toeic: clamp(body.toeic, 0, 990),
    opic,
    ownedCerts: knownCerts(body.ownedCerts),
    customCerts: [],
  };

  const plan = buildPlan(profile);
  if (!plan) {
    return NextResponse.json(
      { ok: false, reason: "no-plan", insight: null },
      { status: 400 },
    );
  }

  const readiness = scoreReadiness(profile, company, plan);
  const context = buildContext(profile, company, plan, readiness);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const insight = await generateInsight(cfg, context, controller.signal);
    return NextResponse.json({ ok: true, insight });
  } catch (err) {
    // 키·모델명·권한 문제는 서버 로그에만 남기고, 사용자에게는 폴백을 돌려줍니다.
    console.error("[analyze] Vertex 호출 실패:", err);
    return NextResponse.json(
      {
        ok: false,
        reason: "ai-failed",
        insight: null,
        // 개발 중 원인 파악용. 운영에서는 내려가지 않습니다.
        detail:
          process.env.NODE_ENV === "development"
            ? String(err).slice(0, 400)
            : undefined,
      },
      { status: 200 },
    );
  } finally {
    clearTimeout(timer);
  }
}
