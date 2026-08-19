import { EMPTY_PROFILE, Profile, StoredPlan } from "./plan";

/**
 * 저장은 브라우저 localStorage 하나만 씁니다.
 * (서버/DB 로 옮길 때 이 파일만 바꾸면 되도록 여기에 모아둡니다.)
 */

const PROFILE_KEY = "pyj:profile";
const PLAN_KEY = "pyj:plan";
const DONE_KEY = "pyj:done";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 용량 초과 등 — 저장 실패해도 화면은 계속 동작해야 합니다.
  }
}

export function loadProfile(): Profile | null {
  const parsed = readJson<Partial<Profile> | null>(PROFILE_KEY, null);
  if (!parsed) return null;
  // 저장 포맷이 바뀌어도 화면이 죽지 않도록 기본값과 합칩니다.
  return {
    ...EMPTY_PROFILE,
    ...parsed,
    certs: Array.isArray(parsed.certs) ? parsed.certs : [],
  };
}

export function saveProfile(profile: Profile): void {
  writeJson(PROFILE_KEY, profile);
}

/** AI 가 만든 계획 — 화면 세 개가 같은 결과를 보도록 캐시합니다 */
export function loadPlan(): StoredPlan | null {
  const v = readJson<StoredPlan | null>(PLAN_KEY, null);
  if (!v?.plan?.company) return null;
  return v;
}

export function savePlan(stored: StoredPlan): void {
  writeJson(PLAN_KEY, stored);
}

export function clearPlan(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PLAN_KEY);
  window.localStorage.removeItem(DONE_KEY);
}

/** 통과 처리한 경유지 id */
export function loadDone(): string[] {
  const v = readJson<string[]>(DONE_KEY, []);
  return Array.isArray(v) ? v : [];
}

export function saveDone(ids: string[]): void {
  writeJson(DONE_KEY, ids);
}

export function clearAll(): void {
  if (typeof window === "undefined") return;
  for (const key of [PROFILE_KEY, PLAN_KEY, DONE_KEY]) {
    window.localStorage.removeItem(key);
  }
}
