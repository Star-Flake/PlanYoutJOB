"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { COMPANIES, getCert } from "./lib/data";
import { EMPTY_PROFILE, recommendHiringWindow } from "./lib/planner";
import { loadProfile, saveProfile } from "./lib/storage";

/**
 * STEP 1 — 빈 화면에 검색창 하나.
 *
 * 첫 화면에서 목록을 늘어놓으면 고르기 전에 지칩니다.
 * 검색창을 누르면 그때 목록이 열리고, 타이핑하면 좁혀집니다.
 */
export default function LandingPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMPANIES;
    // 기업명 · 직무 · 관련 전공까지 걸리게 한다 ("기계" 로도 현대차가 나오도록)
    return COMPANIES.filter((c) =>
      [c.name, c.job, ...c.majors].join(" ").toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  function choose(id: string) {
    const company = COMPANIES.find((c) => c.id === id);
    if (!company) return;
    const saved = loadProfile() ?? EMPTY_PROFILE;
    saveProfile({
      ...saved,
      companyId: id,
      hiringId: recommendHiringWindow(company).id,
    });
    router.push("/spec");
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setCursor((c) => Math.min(c + 1, results.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const target = results[cursor];
      if (target) choose(target.id);
      return;
    }
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return (
    <main className="land">
      <h1 className="land-title">어디에 가고 싶으신가요?</h1>
      <p className="land-sub">기업 하나만 정하면 나머지는 저희가 계산합니다.</p>

      <div className="search-wrap">
        <div className="search-field">
          <svg
            className="search-icon"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden
          >
            <circle
              cx="7"
              cy="7"
              r="5"
              stroke="currentColor"
              strokeWidth="1.6"
            />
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
            placeholder="기업 · 직무 · 전공으로 찾기"
            aria-label="목표 기업 검색"
            aria-expanded={open}
            onFocus={() => setOpen(true)}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />

          {query && (
            <button
              type="button"
              className="search-clear"
              aria-label="검색어 지우기"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              ×
            </button>
          )}
        </div>

        {open && (
          <div className="search-panel">
            <div className="search-panel-head">
              {query.trim()
                ? `${results.length}개 기업`
                : "지금 데이터가 준비된 기업"}
            </div>

            {results.length === 0 ? (
              <p className="search-empty">
                찾는 기업이 아직 없습니다.
                <br />
                프로토타입에는 7곳의 데이터만 들어 있습니다.
              </p>
            ) : (
              <ul className="search-list">
                {results.map((company, i) => (
                  <li key={company.id}>
                    <button
                      type="button"
                      className={i === cursor ? "search-item on" : "search-item"}
                      onMouseEnter={() => setCursor(i)}
                      onClick={() => choose(company.id)}
                    >
                      <div className="search-name">{company.name}</div>
                      <div className="search-job">{company.job}</div>
                      <div className="search-tags">
                        <span className="search-tag">
                          학점 <strong>{company.avgGpa.toFixed(2)}</strong>
                        </span>
                        <span className="search-tag">
                          TOEIC <strong>{company.avgToeic}</strong>
                        </span>
                        {company.coreCerts.map((id) => (
                          <span
                            key={id}
                            className="search-tag search-tag-gold"
                          >
                            <strong>{getCert(id)?.name ?? id}</strong> 필수
                          </span>
                        ))}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {!open && (
          <p className="search-hint">
            <kbd>↑</kbd> <kbd>↓</kbd> 로 이동, <kbd>Enter</kbd> 로 선택
          </p>
        )}
      </div>

      <p className="land-foot">
        프로토타입 단계라 기업·자격증 일정은 내장된 예시 데이터를 사용합니다.
        실제 서비스에서는 채용 공고와 큐넷 시험 일정을 연동합니다.
      </p>
    </main>
  );
}
