import type { Company } from "./data";
import type { Plan, Profile } from "./planner";
import type { Readiness } from "./score";

/**
 * Vertex AI (Gemini) 연동.
 *
 * 설계 원칙 — 기획서 8장:
 *   날짜는 AI 가 만들지 않습니다. 시험일·접수일·D-day 는 전부 data.ts 조회값이고,
 *   AI 에는 "이미 확정된 사실"로 넘겨줍니다. 모델이 날짜를 지어내면 계획표 전체가
 *   거짓이 되고 사용자가 접수 마감을 놓칩니다.
 *
 *   AI 가 맡는 것은 판단입니다 — 무엇부터 할지, 왜 그런지, 자소서를 어떻게 쓸지.
 */

// ─────────────────────────────────────────────────────────────
// 응답 형태
// ─────────────────────────────────────────────────────────────

export type AiPriority = {
  /** 우선순위 항목 이름 (예: "산업안전기사 필기") */
  title: string;
  /** 왜 이게 먼저인지 */
  why: string;
};

export type AiTaskTip = {
  /** plan.tasks 의 id — 로드맵 경유지에 붙여 보여준다 */
  taskId: string;
  tip: string;
};

export type AiInsight = {
  /** 3~4문장 총평 */
  summary: string;
  /** 지금 당장 손대야 하는 순서 (최대 3개) */
  priorities: AiPriority[];
  /** 경유지별 한 줄 조언 */
  taskTips: AiTaskTip[];
  /** 자기소개서에서 밀어야 할 방향 */
  resumeAngle: string;
  /** 이 계획의 가장 큰 위험 요소 */
  risk: string;
};

/** Gemini 에 강제할 JSON 스키마 — 자유 문장으로 받으면 화면이 깨집니다 */
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    priorities: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          why: { type: "STRING" },
        },
        required: ["title", "why"],
      },
    },
    taskTips: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          taskId: { type: "STRING" },
          tip: { type: "STRING" },
        },
        required: ["taskId", "tip"],
      },
    },
    resumeAngle: { type: "STRING" },
    risk: { type: "STRING" },
  },
  required: ["summary", "priorities", "taskTips", "resumeAngle", "risk"],
} as const;

// ─────────────────────────────────────────────────────────────
// 프롬프트
// ─────────────────────────────────────────────────────────────

const SYSTEM = `당신은 한국 대기업 채용을 잘 아는 취업 컨설턴트입니다.
취업준비생 한 명의 스펙과 목표 기업 정보를 받고, 무엇부터 해야 하는지 조언합니다.

반드시 지킬 것:
1. 날짜를 새로 만들지 마세요. 시험일·접수일은 입력에 이미 들어 있습니다.
   입력에 없는 날짜는 언급하지 말고, 있는 날짜만 그대로 인용하세요.
2. 합격 확률이나 합격률을 숫자로 말하지 마세요. 근거가 없습니다.
3. taskTips 의 taskId 는 입력의 확정된_일정 에 있는 id 만 쓰세요. 새로 만들지 마세요.
4. 한국어 존댓말로, 취준생이 바로 실행할 수 있게 구체적으로 씁니다.
5. 일반론("열심히 하세요")을 쓰지 말고 이 사람의 부족한 항목을 짚으세요.`;

/** 모델에 넘길 사실 묶음 — 전부 서버가 계산한 확정값 */
export function buildContext(
  profile: Profile,
  company: Company,
  plan: Plan,
  readiness: Readiness,
) {
  return {
    목표_기업: company.name,
    목표_직무: company.job,
    전형: company.aptitudeTest,
    기업_참고사항: company.note,
    채용_요건: {
      학점: company.avgGpa,
      토익: company.avgToeic,
      오픽: company.minOpic,
      필수_자격증: company.coreCerts,
      우대_자격증: company.plusCerts,
      주요_전공: company.majors,
    },
    지원자: {
      전공: profile.major,
      학년: profile.year,
      학점: profile.gpa || null,
      토익: profile.toeic || null,
      오픽: profile.opic,
      보유_자격증: profile.ownedCerts,
      직접_입력한_경력: profile.customCerts,
    },
    목표_시즌: plan.hiring.season,
    접수_시작일: plan.hiring.applyStart,
    접수_시작까지_남은_일수: plan.daysLeft,
    준비도_점수: {
      현재: readiness.total,
      계획_완주시: readiness.projected,
      항목별: readiness.items.map((i) => ({
        항목: i.label,
        배점: i.weight,
        획득: Number(i.earned.toFixed(1)),
        상태: i.status,
        내값: i.mine,
        기준: i.target,
      })),
    },
    확정된_일정: plan.tasks.map((t) => ({
      id: t.id,
      과제: t.title,
      종류: t.kind,
      중요도: t.priority,
      시험일: t.dueDate ?? null,
      접수_시작: t.applyStart ?? null,
      이번_시즌_안에_불가: t.tooLate,
    })),
    상시_과제: plan.ongoing.map((t) => ({ id: t.id, 과제: t.title })),
  };
}

function buildPrompt(context: ReturnType<typeof buildContext>): string {
  return `${SYSTEM}

아래는 확정된 사실입니다. 날짜와 점수는 이미 계산된 값이니 그대로 쓰세요.

${JSON.stringify(context, null, 2)}

이 사람이 ${context.목표_기업} ${context.목표_직무}에 지원하기까지,
확정된_일정을 어떤 순서와 밀도로 소화해야 하는지 조언하세요.
priorities 는 최대 3개, taskTips 는 확정된_일정 중 조언이 필요한 것만 고르세요.`;
}

// ─────────────────────────────────────────────────────────────
// 인증 · 호출
// ─────────────────────────────────────────────────────────────

export type AiConfig = {
  project: string;
  location: string;
  model: string;
  apiKey?: string;
  serviceAccountJson?: string;
};

/** 환경변수가 채워져 있는지 — 없으면 규칙 기반으로만 동작합니다 */
export function readConfig(): AiConfig | null {
  const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
  const model = process.env.VERTEX_MODEL?.trim();
  const apiKey = process.env.VERTEX_API_KEY?.trim();
  const serviceAccountJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  const location = process.env.GOOGLE_CLOUD_LOCATION?.trim() || "global";

  if (!model) return null;
  if (!apiKey && !serviceAccountJson) return null;

  // 프로젝트 ID 는 서비스 계정 JSON 안에 이미 있습니다.
  // GOOGLE_CLOUD_PROJECT 를 비워둬도 거기서 읽어옵니다.
  let resolvedProject = project ?? "";
  if (serviceAccountJson && !resolvedProject) {
    try {
      const creds = parseCredentials(serviceAccountJson);
      const id = creds.project_id;
      if (typeof id === "string") resolvedProject = id;
    } catch {
      // 자격증명이 깨졌으면 호출 시점에 제대로 된 오류가 납니다.
    }
  }
  if (serviceAccountJson && !resolvedProject) return null;

  return {
    project: resolvedProject,
    location,
    model,
    apiKey,
    serviceAccountJson,
  };
}

/**
 * 서비스 계정 자격증명을 읽습니다.
 *
 * .env 값은 한 줄이어야 하는데 서비스 계정 JSON 은 여러 줄이고 private_key 안에
 * `\n` 이 들어 있습니다. 따옴표 처리에 따라 그 `\n` 이 실제 줄바꿈으로 펼쳐지면
 * JSON 이 깨지므로, base64 로 넣는 것을 권장합니다.
 * 편의를 위해 날것의 JSON 도 그대로 받습니다.
 */
function parseCredentials(raw: string): Record<string, unknown> {
  const text = raw.trim().startsWith("{")
    ? raw
    : Buffer.from(raw, "base64").toString("utf8");
  return JSON.parse(text);
}

/** 서비스 계정 → 액세스 토큰 */
async function getAccessToken(serviceAccountJson: string): Promise<string> {
  // 무거운 의존성이라 실제로 서비스 계정을 쓸 때만 불러옵니다.
  const { GoogleAuth } = await import("google-auth-library");
  const auth = new GoogleAuth({
    credentials: parseCredentials(serviceAccountJson),
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const client = await auth.getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error("액세스 토큰을 받지 못했습니다");
  return token.token;
}

/**
 * 인증 방식에 따라 호스트가 갈립니다. 실제로 호출해서 확인한 내용입니다.
 *
 *  · Vertex (`aiplatform.googleapis.com`) 는 **API 키를 전혀 받지 않습니다.**
 *    키를 보내면 경로 형태와 무관하게 401 이 돌아옵니다:
 *      "API keys are not supported by this API.
 *       Expected OAuth2 access token or other authentication credentials"
 *    → 이 경로는 서비스 계정(JSON 키)으로만 씁니다.
 *
 *  · API 키 문자열 하나로 쓰려면 Gemini API 호스트
 *    (`generativelanguage.googleapis.com`) 를 써야 합니다.
 */
function endpointFor(cfg: AiConfig): string {
  if (cfg.serviceAccountJson) {
    const host =
      cfg.location === "global"
        ? "aiplatform.googleapis.com"
        : `${cfg.location}-aiplatform.googleapis.com`;
    return (
      `https://${host}/v1/projects/${cfg.project}` +
      `/locations/${cfg.location}/publishers/google/models/${cfg.model}:generateContent`
    );
  }

  return (
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${cfg.model}:generateContent`
  );
}

export class AiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

/**
 * Gemini 호출. 실패하면 던지고, 호출부는 규칙 기반 결과로 폴백합니다.
 * 발표 도중 API 가 죽어도 화면은 살아 있어야 합니다.
 */
export async function generateInsight(
  cfg: AiConfig,
  context: ReturnType<typeof buildContext>,
  signal?: AbortSignal,
): Promise<AiInsight> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  let url = endpointFor(cfg);
  if (cfg.serviceAccountJson) {
    headers.Authorization = `Bearer ${await getAccessToken(cfg.serviceAccountJson)}`;
  } else if (cfg.apiKey) {
    headers["x-goog-api-key"] = cfg.apiKey;
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: buildPrompt(context) }] }],
      generationConfig: {
        // 같은 입력에 매번 다른 조언이 나오면 신뢰를 잃습니다.
        temperature: 0.2,
        // 이 모델들은 사고(thinking)에도 출력 토큰을 씁니다. 실제 호출에서
        // 입력이 큰 경우 사고에만 900토큰 넘게 쓰는 것을 확인했습니다.
        // 넉넉히 잡지 않으면 JSON 이 중간에서 잘려 파싱이 실패합니다.
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new AiError(
      `Vertex 응답 ${res.status}: ${body.slice(0, 300)}`,
      res.status,
    );
  }

  const json = await res.json();
  const candidate = json?.candidates?.[0];
  const finishReason: string | undefined = candidate?.finishReason;

  // 사고 과정 part 가 섞여 올 수 있으므로 thought 가 아닌 것만 이어붙입니다.
  const parts: { text?: string; thought?: boolean }[] =
    candidate?.content?.parts ?? [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");

  if (!text) {
    throw new AiError(
      `응답에 본문이 없습니다 (finishReason=${finishReason ?? "?"})`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    // 토큰 한도에서 잘리면 JSON 이 미완성으로 옵니다 — 원인을 남깁니다.
    throw new AiError(
      `JSON 파싱 실패 (finishReason=${finishReason ?? "?"}, ` +
        `길이=${text.length}, 끝=${JSON.stringify(text.slice(-60))})`,
    );
  }

  return normalize(parsed);
}

/** 모델이 스키마를 어겨도 화면이 깨지지 않도록 다듬습니다 */
function normalize(raw: unknown): AiInsight {
  const o = (raw ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);

  return {
    summary: str(o.summary),
    priorities: arr(o.priorities)
      .map((p) => {
        const x = (p ?? {}) as Record<string, unknown>;
        return { title: str(x.title), why: str(x.why) };
      })
      .filter((p) => p.title !== "")
      .slice(0, 3),
    taskTips: arr(o.taskTips)
      .map((t) => {
        const x = (t ?? {}) as Record<string, unknown>;
        return { taskId: str(x.taskId), tip: str(x.tip) };
      })
      .filter((t) => t.taskId !== "" && t.tip !== ""),
    resumeAngle: str(o.resumeAngle),
    risk: str(o.risk),
  };
}
