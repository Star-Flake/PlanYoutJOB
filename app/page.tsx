"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EMPTY_PROFILE, LIMITS } from "./lib/plan";
import { clearPlan, loadProfile, saveProfile } from "./lib/storage";

/**
 * STEP 1 — 빈 화면에 검색창 하나.
 * 목록에서 고르는 게 아니라 가고 싶은 기업을 직접 적습니다.
 */
export default function LandingPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = loadProfile();
    if (saved?.companyName) setQuery(saved.companyName);
    setMounted(true);
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = query.trim();
    if (!name) return;

    const saved = loadProfile() ?? EMPTY_PROFILE;
    // 기업이 바뀌면 이전 계획은 의미가 없습니다.
    if (saved.companyName !== name) clearPlan();
    saveProfile({ ...saved, companyName: name });
    router.push("/spec");
  }

  return (
    <main className="land">
      <h1 className="land-title">어디에 가고 싶으신가요?</h1>
      <p className="land-sub">
        기업 이름을 적으면 거기까지 가는 계획을 만들어 드립니다.
      </p>

      <form className="search-wrap" onSubmit={submit}>
        <div className="search-field">
          <svg className="search-icon" viewBox="0 0 16 16" fill="none" aria-hidden>
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M11 11l4 4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>

          <input
            ref={inputRef}
            className="search-input"
            type="text"
            value={query}
            maxLength={LIMITS.companyName}
            placeholder="예: 현대자동차, 카카오, 국민은행"
            aria-label="목표 기업 이름"
            autoComplete="off"
            onChange={(e) => setQuery(e.target.value)}
          />

          {query && (
            <button
              type="button"
              className="search-clear"
              aria-label="지우기"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              ×
            </button>
          )}
        </div>

        <button
          type="submit"
          className="btn land-cta"
          disabled={!mounted || query.trim() === ""}
        >
          다음 →
        </button>

        <p className="search-hint">
          대기업·중견·공기업 어디든 적을 수 있습니다. 다음 화면에서 내 스펙을
          입력합니다.
        </p>
      </form>

      <p className="land-foot">
        채용 요건과 시험 일정은 AI가 공개 정보와 업계 관행을 근거로{" "}
        <strong>추정</strong>합니다. 실제 접수일은 각 기업 채용 페이지와 시행처
        공고로 반드시 확인하세요.
      </p>
    </main>
  );
}
