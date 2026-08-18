import { CustomTask, EMPTY_PROFILE, Profile } from "./planner";

/**
 * 데이터 저장은 브라우저 localStorage 하나만 씁니다.
 * (5회차에서 서버/DB로 옮길 때 이 파일만 바꾸면 되도록 여기에 모아둡니다.)
 */

const PROFILE_KEY = "ax-planner:profile";
const DONE_KEY = "ax-planner:done";
const CUSTOM_KEY = "ax-planner:custom";
const HIDDEN_KEY = "ax-planner:hidden";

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
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function loadProfile(): Profile | null {
  const parsed = readJson<Partial<Profile> | null>(PROFILE_KEY, null);
  if (!parsed) return null;
  // 저장 포맷이 바뀌어도 화면이 죽지 않도록 기본값과 합칩니다.
  return { ...EMPTY_PROFILE, ...parsed };
}

export function saveProfile(profile: Profile): void {
  writeJson(PROFILE_KEY, profile);
}

export function loadDone(): string[] {
  const v = readJson<string[]>(DONE_KEY, []);
  return Array.isArray(v) ? v : [];
}

export function saveDone(ids: string[]): void {
  writeJson(DONE_KEY, ids);
}

/** 사용자가 직접 추가한 과제 */
export function loadCustomTasks(): CustomTask[] {
  const v = readJson<CustomTask[]>(CUSTOM_KEY, []);
  return Array.isArray(v) ? v : [];
}

export function saveCustomTasks(tasks: CustomTask[]): void {
  writeJson(CUSTOM_KEY, tasks);
}

/** 사용자가 지운 자동 과제 id (원본은 남겨두고 감춥니다) */
export function loadHidden(): string[] {
  const v = readJson<string[]>(HIDDEN_KEY, []);
  return Array.isArray(v) ? v : [];
}

export function saveHidden(ids: string[]): void {
  writeJson(HIDDEN_KEY, ids);
}

export function clearAll(): void {
  if (typeof window === "undefined") return;
  for (const key of [PROFILE_KEY, DONE_KEY, CUSTOM_KEY, HIDDEN_KEY]) {
    window.localStorage.removeItem(key);
  }
}
