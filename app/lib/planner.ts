import {
  Cert,
  CertSchedule,
  Company,
  HiringWindow,
  OPIC_ORDER,
  OpicGrade,
  getCert,
  getCompany,
} from "./data";

// ─────────────────────────────────────────────────────────────
// 날짜 유틸
// ─────────────────────────────────────────────────────────────

/** "2027-03-06" → Date (로컬 자정 기준) */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** from → to 까지 남은 일수 (지났으면 음수) */
export function daysUntil(iso: string, from: Date = startOfToday()): number {
  const diff = parseDate(iso).getTime() - from.getTime();
  return Math.round(diff / 86_400_000);
}

/** "2027-03-06" → "2027. 3. 6. (토)" */
export function formatDate(iso: string): string {
  const d = parseDate(iso);
  const weekday = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. (${weekday})`;
}

/** "2027-03-06" → "2027-03" */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** "2027-03" → "2027년 3월" */
export function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `${y}년 ${Number(m)}월`;
}

/** 기준일에서 n일 뺀 날짜를 ISO로 */
function minusDays(iso: string, n: number): string {
  const d = parseDate(iso);
  d.setDate(d.getDate() - n);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// ─────────────────────────────────────────────────────────────
// 입력 프로필
// ─────────────────────────────────────────────────────────────

export type Profile = {
  nickname: string;
  companyId: string;
  /** 목표 채용 시즌 (HiringWindow.id) */
  hiringId: string;
  major: string;
  /** 학년 (예: "3학년") */
  year: string;
  gpa: number;
  toeic: number;
  opic: OpicGrade;
  /** 이미 보유한 자격증 id 목록 (목록에 있는 것) */
  ownedCerts: string[];
  /** 목록에 없어서 직접 적은 자격증 이름들 */
  customCerts: string[];
};

export const EMPTY_PROFILE: Profile = {
  nickname: "",
  companyId: "",
  hiringId: "",
  major: "",
  year: "3학년",
  gpa: 0,
  toeic: 0,
  opic: "없음",
  ownedCerts: [],
  customCerts: [],
};

/**
 * 기사 자격증은 필기→실기 사이클에 약 10개월이 걸립니다.
 * 그래서 "추천 목표 시즌"은 그만큼의 준비 기간이 남은 가장 이른 시즌으로 잡습니다.
 */
export const RECOMMENDED_RUNWAY_DAYS = 300;

export function recommendHiringWindow(company: Company): HiringWindow {
  const enough = company.hiring.find(
    (h) => daysUntil(h.applyStart) >= RECOMMENDED_RUNWAY_DAYS,
  );
  return enough ?? company.hiring[company.hiring.length - 1];
}

// ─────────────────────────────────────────────────────────────
// 갭 분석
// ─────────────────────────────────────────────────────────────

export type Gap = {
  label: string;
  /** 내 현재 값 */
  mine: string;
  /** 합격자 기준값 */
  target: string;
  met: boolean;
};

export function analyzeGaps(profile: Profile, company: Company): Gap[] {
  const gaps: Gap[] = [
    {
      label: "학점",
      mine: profile.gpa > 0 ? `${profile.gpa.toFixed(2)} / 4.5` : "미입력",
      target: `${company.avgGpa.toFixed(2)} 이상`,
      met: profile.gpa >= company.avgGpa,
    },
    {
      label: "TOEIC",
      mine: profile.toeic > 0 ? `${profile.toeic}점` : "미보유",
      target: `${company.avgToeic}점 이상`,
      met: profile.toeic >= company.avgToeic,
    },
    {
      label: "OPIc",
      mine: profile.opic,
      target: `${company.minOpic} 이상`,
      met:
        OPIC_ORDER.indexOf(profile.opic) >= OPIC_ORDER.indexOf(company.minOpic),
    },
  ];

  for (const id of company.coreCerts) {
    const cert = getCert(id);
    if (!cert) continue;
    gaps.push({
      label: cert.name,
      mine: profile.ownedCerts.includes(id) ? "보유" : "미보유",
      target: "합격자 다수 보유",
      met: profile.ownedCerts.includes(id),
    });
  }

  for (const id of company.plusCerts) {
    const cert = getCert(id);
    if (!cert) continue;
    gaps.push({
      label: cert.name,
      mine: profile.ownedCerts.includes(id) ? "보유" : "미보유",
      target: "있으면 유리",
      met: profile.ownedCerts.includes(id),
    });
  }

  return gaps;
}

// ─────────────────────────────────────────────────────────────
// 과제(Task) 생성
// ─────────────────────────────────────────────────────────────

export type TaskKind =
  | "어학"
  | "자격증"
  | "학점"
  | "서류"
  | "인적성"
  | "직접추가";
export type TaskPriority = "필수" | "권장";

export type Task = {
  id: string;
  title: string;
  detail: string;
  kind: TaskKind;
  priority: TaskPriority;
  /** 마감일(시험일 또는 제출 목표일). 없으면 상시 과제 */
  dueDate?: string;
  /** 접수 시작일 — 있으면 "접수 시작 D-n" 알림에 씀 */
  applyStart?: string;
  /** 회차 이름 */
  round?: string;
  /** 목표 채용 접수 시작일보다 늦어서 이번 시즌에 반영 불가한 일정 */
  tooLate: boolean;
  /** 사용자가 직접 추가한 과제인지 (삭제 방식이 다름) */
  custom?: boolean;
};

/**
 * 지금부터 응시 가능한 회차 중 "권장 준비 기간을 확보할 수 있는" 첫 회차.
 *
 * 접수만 열려 있으면 되는 게 아니라 공부할 시간이 남아 있어야 계획입니다.
 * 준비 기간을 확보할 수 있는 회차가 없으면 가장 이른 회차라도 돌려줍니다.
 * (roundFilter: 필기/실기처럼 특정 회차만 고를 때 씀)
 */
function nextSchedule(
  cert: Cert,
  after: Date,
  roundFilter?: (s: CertSchedule) => boolean,
): CertSchedule | undefined {
  const open = cert.schedules.filter(
    (s) =>
      daysUntil(s.applyStart, after) >= 0 && (!roundFilter || roundFilter(s)),
  );
  if (open.length === 0) return undefined;

  const prepDays = cert.prepMonths * 30;
  return open.find((s) => daysUntil(s.examDate, after) >= prepDays) ?? open[0];
}

/**
 * 자격증 취득 과제를 만든다.
 * 필기+실기 2단계 자격증이면 필기 회차와 그 뒤의 실기 회차를 각각 과제로 쪼갠다.
 */
function certTasks(
  cert: Cert,
  priority: TaskPriority,
  today: Date,
  deadline: string,
): Task[] {
  const tasks: Task[] = [];

  if (!cert.twoStage) {
    const s = nextSchedule(cert, today);
    if (!s) return tasks;
    tasks.push({
      id: `cert:${cert.id}:single`,
      title: `${cert.name} 응시`,
      detail: `${s.round} · 권장 준비 기간 ${cert.prepMonths}개월을 확보할 수 있는 첫 회차`,
      kind: cert.category === "어학" ? "어학" : "자격증",
      priority,
      dueDate: s.examDate,
      applyStart: s.applyStart,
      round: s.round,
      tooLate: daysUntil(s.examDate, today) > daysUntil(deadline, today),
    });
    return tasks;
  }

  // 2단계 자격증: 필기 회차 → 그 이후 첫 실기 회차
  const written = nextSchedule(cert, today, (s) => s.round.includes("필기"));
  if (!written) return tasks;

  const practical = cert.schedules.find(
    (s) =>
      s.round.includes("실기") &&
      parseDate(s.examDate).getTime() > parseDate(written.examDate).getTime(),
  );

  tasks.push({
    id: `cert:${cert.id}:written`,
    title: `${cert.name} 필기 합격`,
    detail: `${written.round} · 이론 학습 ${cert.prepMonths}개월 역산 → ${monthLabel(
      monthKey(minusDays(written.examDate, cert.prepMonths * 30)),
    )}부터 시작`,
    kind: "자격증",
    priority,
    dueDate: written.examDate,
    applyStart: written.applyStart,
    round: written.round,
    tooLate: daysUntil(written.examDate, today) > daysUntil(deadline, today),
  });

  if (practical) {
    tasks.push({
      id: `cert:${cert.id}:practical`,
      title: `${cert.name} 실기 합격`,
      detail: `${practical.round} · 필기 합격 후 바로 이어서 준비`,
      kind: "자격증",
      priority,
      dueDate: practical.examDate,
      applyStart: practical.applyStart,
      round: practical.round,
      tooLate: daysUntil(practical.examDate, today) > daysUntil(deadline, today),
    });
  }

  return tasks;
}

export type Plan = {
  company: Company;
  hiring: HiringWindow;
  gaps: Gap[];
  /** 마감일이 있는 과제 (월별 계획표에 배치됨) */
  tasks: Task[];
  /** 상시 과제 (학점 관리 등) */
  ongoing: Task[];
  /** 월별로 묶은 계획표 — 과제가 있는 달만 */
  months: { key: string; label: string; tasks: Task[] }[];
  /** 이번 목표 시즌 접수까지 남은 일수 */
  daysLeft: number;
  /** 목표 시즌 접수일 안에 못 끝나는 과제 수 */
  lateCount: number;
};

export function buildPlan(profile: Profile): Plan | null {
  const company = getCompany(profile.companyId);
  if (!company) return null;

  const hiring =
    company.hiring.find((h) => h.id === profile.hiringId) ??
    recommendHiringWindow(company);

  const today = startOfToday();
  const deadline = hiring.applyStart;
  const gaps = analyzeGaps(profile, company);

  const tasks: Task[] = [];
  const ongoing: Task[] = [];

  // 1) 어학 — 기준 미달일 때만 과제로 만든다
  const toeicCert = getCert("toeic");
  if (toeicCert && profile.toeic < company.avgToeic) {
    const t = certTasks(toeicCert, "필수", today, deadline)[0];
    if (t) {
      t.title = `TOEIC ${company.avgToeic}점 달성`;
      t.detail = `현재 ${profile.toeic || 0}점 → 목표 ${company.avgToeic}점 · ${t.round} (준비 기간 ${toeicCert.prepMonths}개월 확보)`;
      tasks.push(t);
    }
  }

  const opicCert = getCert("opic");
  const opicMet =
    OPIC_ORDER.indexOf(profile.opic) >= OPIC_ORDER.indexOf(company.minOpic);
  if (opicCert && !opicMet) {
    const t = certTasks(opicCert, "필수", today, deadline)[0];
    if (t) {
      t.title = `OPIc ${company.minOpic} 취득`;
      t.detail = `현재 ${profile.opic} → 목표 ${company.minOpic} · ${t.round} (준비 기간 ${opicCert.prepMonths}개월 확보)`;
      tasks.push(t);
    }
  }

  // 2) 자격증 — 미보유한 것만
  for (const id of company.coreCerts) {
    if (profile.ownedCerts.includes(id)) continue;
    const cert = getCert(id);
    if (cert) tasks.push(...certTasks(cert, "필수", today, deadline));
  }
  for (const id of company.plusCerts) {
    if (profile.ownedCerts.includes(id)) continue;
    const cert = getCert(id);
    if (cert) tasks.push(...certTasks(cert, "권장", today, deadline));
  }

  // 3) 서류 / 인적성 — 접수일에서 역산
  tasks.push({
    id: "doc:portfolio",
    title: "전공 프로젝트 1건 성과 정리",
    detail: "숫자로 말할 수 있는 결과 1개 (수율 %, 오차 감소량 등) 확보",
    kind: "서류",
    priority: "필수",
    dueDate: minusDays(deadline, 60),
    tooLate: false,
  });
  tasks.push({
    id: "doc:resume",
    title: "자기소개서 초안 완성",
    detail: `${company.name} ${company.job} 기준 4문항 초안 → 첨삭 1회`,
    kind: "서류",
    priority: "필수",
    dueDate: minusDays(deadline, 21),
    tooLate: false,
  });
  tasks.push({
    id: "apt:test",
    title: `${company.aptitudeTest} 기출 2회분 풀이`,
    detail: company.note,
    kind: "인적성",
    priority: "필수",
    dueDate: minusDays(deadline, 7),
    tooLate: false,
  });

  // 4) 상시 과제
  if (profile.gpa < company.avgGpa) {
    ongoing.push({
      id: "gpa:manage",
      title: `학점 ${company.avgGpa.toFixed(2)} 이상으로 끌어올리기`,
      detail: `현재 ${profile.gpa.toFixed(2)} → 남은 학기 전공 과목 A 이상 유지 필요`,
      kind: "학점",
      priority: "필수",
      tooLate: false,
    });
  } else {
    ongoing.push({
      id: "gpa:keep",
      title: `학점 ${profile.gpa.toFixed(2)} 유지`,
      detail: `합격자 평균(${company.avgGpa.toFixed(2)})을 이미 넘었습니다. 방어만 하세요.`,
      kind: "학점",
      priority: "권장",
      tooLate: false,
    });
  }

  return finalize({
    company,
    hiring,
    gaps,
    tasks,
    ongoing,
    months: [],
    daysLeft: daysUntil(hiring.applyStart, today),
    lateCount: 0,
  });
}

/** 과제 목록이 바뀔 때마다 정렬 · 월별 묶기 · 집계를 다시 한다 */
function finalize(plan: Plan): Plan {
  const tasks = [...plan.tasks].sort((a, b) =>
    (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
  );

  const buckets = new Map<string, Task[]>();
  for (const t of tasks) {
    if (!t.dueDate) continue;
    const key = monthKey(t.dueDate);
    const list = buckets.get(key) ?? [];
    list.push(t);
    buckets.set(key, list);
  }
  const months = [...buckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, list]) => ({ key, label: monthLabel(key), tasks: list }));

  return {
    ...plan,
    tasks,
    months,
    lateCount: tasks.filter((t) => t.tooLate).length,
  };
}

// ─────────────────────────────────────────────────────────────
// 사용자가 직접 손본 계획 (추가 / 삭제)
// ─────────────────────────────────────────────────────────────

export type CustomTask = {
  id: string;
  title: string;
  detail: string;
  /** 비어 있으면 "학기 내내 관리"로 들어간다 */
  dueDate?: string;
};

/**
 * 자동 생성된 계획에 사용자의 수정을 얹는다.
 * - hidden: 사용자가 지운 자동 과제 id (원본을 지우지 않고 감춘다 → 나중에 복구 가능)
 * - customs: 사용자가 직접 추가한 과제
 */
export function applyEdits(
  plan: Plan,
  customs: CustomTask[],
  hidden: string[],
): Plan {
  const deadline = plan.hiring.applyStart;
  const alive = (t: Task) => !hidden.includes(t.id);

  const added: Task[] = customs.map((c) => ({
    id: c.id,
    title: c.title,
    detail: c.detail || "직접 추가한 과제",
    kind: "직접추가",
    priority: "필수",
    dueDate: c.dueDate || undefined,
    tooLate: c.dueDate ? c.dueDate > deadline : false,
    custom: true,
  }));

  return finalize({
    ...plan,
    tasks: [...plan.tasks.filter(alive), ...added.filter((t) => t.dueDate)],
    ongoing: [...plan.ongoing.filter(alive), ...added.filter((t) => !t.dueDate)],
  });
}

// ─────────────────────────────────────────────────────────────
// D-day 이벤트
// ─────────────────────────────────────────────────────────────

export type DdayKind = "채용" | "시험" | "과제";

export type DdayEvent = {
  id: string;
  title: string;
  /** 회차·직무 같은 부가 정보 한 줄 */
  meta: string;
  /** 원서 접수처럼 이 일정에 딸린 앞선 마감 */
  applyNote?: string;
  date: string;
  days: number;
  kind: DdayKind;
};

export const DDAY_FILTERS: { key: "전체" | DdayKind; label: string }[] = [
  { key: "전체", label: "전체" },
  { key: "채용", label: "채용" },
  { key: "시험", label: "시험" },
  { key: "과제", label: "과제" },
];

/**
 * 채용 일정 + 플래너 과제를 하나의 타임라인으로 합친다.
 *
 * 한 과제에서 "접수 시작"과 "시험일"을 각각 행으로 만들면 목록이 두 배로 불어나서
 * 한눈에 안 들어옵니다. 그래서 기준일(시험일/접수 시작일) 하나만 행으로 만들고
 * 딸린 마감은 applyNote 한 줄로 붙입니다.
 */
export function buildDdayEvents(plan: Plan): DdayEvent[] {
  const events: DdayEvent[] = [];

  for (const h of plan.company.hiring) {
    const d = daysUntil(h.applyStart);
    if (d < 0) continue;
    events.push({
      id: `hiring:${h.id}`,
      title: `${plan.company.name} ${h.season} 서류 접수`,
      meta: `${plan.company.job} · ${formatDate(h.applyStart)} 시작`,
      applyNote: `마감 ${formatDate(h.applyEnd)} (D-${daysUntil(h.applyEnd)}) · 놓치면 다음 시즌까지 약 6개월`,
      date: h.applyStart,
      days: d,
      kind: "채용",
    });
  }

  for (const t of plan.tasks) {
    if (!t.dueDate) continue;
    const days = daysUntil(t.dueDate);
    if (days < 0) continue;

    const isExam = t.kind === "자격증" || t.kind === "어학";
    events.push({
      id: `task:${t.id}`,
      title: t.title,
      meta: `${t.round ? `${t.round} · ` : ""}${formatDate(t.dueDate)}`,
      applyNote: t.applyStart
        ? `원서 접수 ${formatDate(t.applyStart)} 시작 (D-${daysUntil(t.applyStart)})`
        : undefined,
      date: t.dueDate,
      days,
      kind: isExam ? "시험" : "과제",
    });
  }

  events.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title));
  return events;
}

/** 이 안에 들어온 일정은 "임박"으로 보고 강조·진동 처리한다 */
export const URGENT_DAYS = 30;

/**
 * 기간별로 묶어서 먼 일정은 접어둘 수 있게 한다.
 * 경계를 30 / 120일로 잡은 이유: 원서 접수는 보통 시험 1~2개월 전에 시작하고,
 * 기사 필기 준비는 4개월쯤 걸려서 그 앞은 "지금 시작할 것"으로 묶이는 게 맞습니다.
 */
export function groupDdayEvents(events: DdayEvent[]) {
  return [
    {
      key: "soon",
      label: "30일 안에 닥칩니다",
      hint: "지금 손대야 하는 것",
      events: events.filter((e) => e.days <= URGENT_DAYS),
    },
    {
      key: "quarter",
      label: "4개월 안",
      hint: "준비를 시작할 시점",
      events: events.filter((e) => e.days > URGENT_DAYS && e.days <= 120),
    },
    {
      key: "later",
      label: "그 이후",
      hint: "머리에만 넣어두면 되는 것",
      events: events.filter((e) => e.days > 120),
    },
  ].filter((g) => g.events.length > 0);
}
