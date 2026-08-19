"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { daysUntil, formatDate } from "../lib/dates";
import {
  AiPlan,
  CONFIDENCE_TEXT,
  Milestone,
  Profile,
  StoredPlan,
  daysToGoal,
  isTooLate,
  liveScore,
  projectedScore,
  scoreTone,
  signatureOf,
  sortedMilestones,
  totalScore,
} from "../lib/plan";
import { loadDone, loadPlan, loadProfile, saveDone } from "../lib/storage";
import { LINK_HINT, resolveApplyLink } from "../lib/examSites";

/**
 * STEP 3 — 로드맵.
 *
 * 큰 관문만 크게 걸고, 안의 일정·준비 과정은 눌렀을 때 펼칩니다.
 * 한 화면에 12개를 늘어놓으면 아무것도 읽히지 않기 때문입니다.
 */
export default function PlannerPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stored, setStored] = useState<StoredPlan | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  /** 펼쳐진 관문 id */
  const [open, setOpen] = useState<string | null>(null);
  /** 방금 완료해서 이펙트를 보여줄 관문 id */
  const [celebrate, setCelebrate] = useState<string | null>(null);

  useEffect(() => {
    setProfile(loadProfile());
    setStored(loadPlan());
    setDone(loadDone());
    setMounted(true);
  }, []);

  const plan: AiPlan | null = stored?.plan ?? null;
  const stops = useMemo(() => (plan ? sortedMilestones(plan) : []), [plan]);

  const stale =
    mounted && profile && stored
      ? signatureOf(profile) !== stored.signature
      : false;

  // 저장은 상태가 확정된 뒤에 한 번만. (마운트 직후의 초기 로드는 건너뜁니다)
  useEffect(() => {
    if (mounted) saveDone(done);
  }, [done, mounted]);

  function toggle(m: Milestone) {
    /*
     * 반드시 함수형 갱신을 써야 합니다.
     * done 을 클로저에서 읽어 쓰면, 리렌더 전에 여러 번 누를 때 전부 같은 옛 값을
     * 기준으로 계산해서 마지막 클릭만 반영됩니다(점수가 어긋납니다).
     */
    setDone((prev) =>
      prev.includes(m.id)
        ? prev.filter((x) => x !== m.id)
        : [...prev, m.id],
    );

    // 이펙트는 화면 효과일 뿐이라 이 시점의 값으로 판단해도 무방합니다.
    if (!done.includes(m.id)) {
      setCelebrate(m.id);
      window.setTimeout(() => setCelebrate(null), 1400);
    }
  }

  if (!mounted) {
    return <p className="page-sub">플래너를 불러오는 중…</p>;
  }

  if (!plan) {
    return (
      <main className="card empty">
        <p className="eyebrow">STEP 3 · 나만의 플래너</p>
        <p>
          아직 만들어진 계획이 없습니다.
          <br />
          목표 기업과 스펙을 먼저 알려주세요.
        </p>
        <Link href="/" className="btn">
          시작하기 →
        </Link>
      </main>
    );
  }

  const doneCount = stops.filter((s) => done.includes(s.id)).length;
  const goalDays = daysToGoal(plan);
  const base = totalScore(plan);
  const score = liveScore(plan, done);
  const projected = projectedScore(plan);
  const lateCount = stops.filter((s) => isTooLate(plan, s)).length;

  return (
    <main>
      <div className="steps" aria-hidden>
        <span className="step-dot on" />
        <span className="step-dot on" />
        <span className="step-dot on" />
      </div>

      <p className="eyebrow">STEP 3 · 나만의 플래너</p>
      <h1 className="page-title">
        {profile?.nickname ? `${profile.nickname}님의 ` : ""}
        {plan.company.name} 로드맵
      </h1>
      <p className="page-sub">
        {plan.company.job}
        {plan.company.season ? ` · ${plan.company.season}` : ""} · 관문{" "}
        {stops.length}개
      </p>

      <ScoreCard
        score={score}
        base={base}
        projected={projected}
        doneCount={doneCount}
        total={stops.length}
        goalDays={goalDays}
      />

      {/* 지원 자격 자체가 안 되면 계획보다 이걸 먼저 봐야 합니다 */}
      {!plan.eligibility.eligible && (
        <div className="notice notice-block">
          <p className="block-title">지원 자격을 먼저 확인하세요</p>
          <p>{plan.eligibility.reason}</p>
          <p className="block-sub">
            아래 계획은 참고용입니다. 같은 기관의 다른 직급·전형을 알아보거나,
            자격 조건을 다시 확인해 보세요.
          </p>
        </div>
      )}

      <div className="notice estimate-notice">
        <strong>날짜와 채용 요건은 AI 추정치입니다.</strong>{" "}
        {CONFIDENCE_TEXT[plan.confidence]} 지원 전에 공식 공고로 확인하세요.
      </div>

      {(plan.sources.length > 0 || plan.checked.length > 0) && (
        <details className="verify">
          <summary className="verify-head">
            검색 근거 {plan.sources.length}건
            {plan.checked.length > 0 && ` · 검증에서 제외 ${plan.checked.length}건`}
          </summary>
          <div className="verify-body">
            {plan.checked.length > 0 && (
              <div className="verify-section">
                <p className="verify-label">규칙에 어긋나 제외한 항목</p>
                <ul className="verify-list">
                  {plan.checked.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            {plan.sources.length > 0 && (
              <div className="verify-section">
                <p className="verify-label">참고한 검색 결과</p>
                <ul className="verify-list">
                  {plan.sources.map((s, i) => (
                    <li key={i}>
                      <a href={s.uri} target="_blank" rel="noopener noreferrer">
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}

      {stale && (
        <div className="notice notice-warn">
          <strong>입력을 바꾸셨네요.</strong> 지금 계획은 이전 입력으로 만든
          것입니다.
          <div style={{ marginTop: 12 }}>
            <Link href="/spec" className="btn btn-ghost btn-sm">
              새로 만들기 →
            </Link>
          </div>
        </div>
      )}

      {lateCount > 0 && (
        <div className="notice notice-warn">
          <strong>접수일 이후로 잡힌 관문이 {lateCount}개 있습니다.</strong>{" "}
          이번 지원서에는 넣을 수 없습니다.
        </div>
      )}

      {/* ── 큰 관문만 ─────────────────────────── */}
      <div className="route">
        <div className="route-node route-start">
          <div className="route-mark" aria-hidden>
            ●
          </div>
          <div className="route-label">시작</div>
          <div className="route-sub">
            {[
              profile?.major,
              profile?.gpa ? `학점 ${profile.gpa.toFixed(2)}` : null,
              profile?.toeic ? `TOEIC ${profile.toeic}` : null,
              profile?.opic !== "없음" ? `OPIc ${profile?.opic}` : null,
            ]
              .filter(Boolean)
              .join(" · ") || "입력한 스펙 없음"}
          </div>
        </div>

        {stops.map((m, i) => (
          <Gate
            key={m.id}
            index={i + 1}
            milestone={m}
            done={done.includes(m.id)}
            late={isTooLate(plan, m)}
            open={open === m.id}
            celebrating={celebrate === m.id}
            onToggleOpen={() => setOpen(open === m.id ? null : m.id)}
            onToggleDone={() => toggle(m)}
          />
        ))}

        <div className="route-node route-goal">
          <div className="route-mark" aria-hidden>
            ★
          </div>
          <div className="route-label">{plan.company.name} 입사</div>
          <div className="route-sub">
            {plan.company.applyStart
              ? `${formatDate(plan.company.applyStart)} 접수 시작 예상`
              : "접수일 추정 불가"}
            {goalDays !== null ? ` · D-${goalDays}` : ""}
          </div>
          <div className="apply-link-row">
            <a
              className="apply-link"
              href={
                plan.company.careerUrl ??
                `https://www.google.com/search?q=${encodeURIComponent(
                  `${plan.company.name} 채용`,
                )}`
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              채용 공고 보러 가기 →
            </a>
            <span className="apply-link-note">
              {plan.company.careerUrl
                ? "AI가 찾은 주소 — 열기 전에 확인하세요"
                : "채용 페이지를 검색합니다"}
            </span>
          </div>
        </div>
      </div>

      {plan.summary && (
        <div className="card ai-card">
          <div className="card-head">
            <h2 className="section-title">AI 코치</h2>
            <span className="card-note">Gemini</span>
          </div>
          <p className="ai-summary">{plan.summary}</p>
          {(plan.risk || plan.resumeAngle) && (
            <div className="ai-notes">
              {plan.risk && (
                <div className="ai-note">
                  <span className="ai-note-label">가장 큰 위험</span>
                  <p>{plan.risk}</p>
                </div>
              )}
              {plan.resumeAngle && (
                <div className="ai-note">
                  <span className="ai-note-label">자소서 방향</span>
                  <p>{plan.resumeAngle}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="btn-row" style={{ marginTop: 24 }}>
        <Link href="/dday" className="btn">
          D-day로 보기 →
        </Link>
        <Link href="/report" className="btn btn-ghost">
          점수 근거 보기
        </Link>
      </div>

      <p className="footnote">
        ※ 이 계획은 AI가 만든 <strong>추정</strong>입니다. 접수일과 시험일은
        각 기업·시행처 공고로 확인하세요.
      </p>
    </main>
  );
}

/* ═══════════════════════════════════════════
   점수 카드 — 채워지는 막대 + 숫자 카운트업
   ═══════════════════════════════════════════ */

function ScoreCard({
  score,
  base,
  projected,
  doneCount,
  total,
  goalDays,
}: {
  score: number;
  base: number;
  projected: number;
  doneCount: number;
  total: number;
  goalDays: number | null;
}) {
  const shown = useCountUp(score);
  const [armed, setArmed] = useState(false);

  // 처음 그릴 때 0 에서 시작해야 막대가 차오르는 게 보입니다.
  useEffect(() => {
    const t = window.setTimeout(() => setArmed(true), 60);
    return () => window.clearTimeout(t);
  }, []);

  const tone = scoreTone(score);
  const gain = score - base;

  return (
    <div className="card score-card">
      <div className="score-card-top">
        <div>
          <div className="score-card-label">준비도</div>
          <div className={`score-card-num score-${tone}`}>
            {shown}
            <span className="score-unit">점</span>
            {gain > 0 && <span className="score-delta">+{gain}</span>}
          </div>
        </div>
        <div className="score-card-side">
          <div>
            <strong>{doneCount}</strong> / {total} 관문 통과
          </div>
          <div>
            {goalDays === null ? "접수일 미정" : `입사 지원까지 D-${goalDays}`}
          </div>
        </div>
      </div>

      <div className="score-rail" aria-hidden>
        <div
          className="score-rail-projected"
          style={{ width: armed ? `${projected}%` : "0%" }}
        />
        <div
          className={`score-rail-fill score-fill-${tone}`}
          style={{ width: armed ? `${score}%` : "0%" }}
        />
      </div>

      <div className="score-legend">
        <span>
          <i className={`dot dot-${tone}`} /> 지금 {score}점
        </span>
        <span>
          <i className="dot dot-ghost" /> 전부 통과하면 {projected}점
        </span>
      </div>
    </div>
  );
}

/** 점수가 바뀔 때 숫자가 굴러가게 */
function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const from = value;
    const diff = target - from;
    if (diff === 0) return;

    const started = performance.now();
    const duration = 700;

    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      // ease-out — 처음 빠르고 끝에서 느리게
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + diff * eased));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };

    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
    // value 를 넣으면 매 프레임 재실행됩니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return value;
}

/* ═══════════════════════════════════════════
   관문 박스
   ═══════════════════════════════════════════ */

function Gate({
  index,
  milestone,
  done,
  late,
  open,
  celebrating,
  onToggleOpen,
  onToggleDone,
}: {
  index: number;
  milestone: Milestone;
  done: boolean;
  late: boolean;
  open: boolean;
  celebrating: boolean;
  onToggleOpen: () => void;
  onToggleDone: () => void;
}) {
  const m = milestone;
  const days = daysUntil(m.date);
  const isExam = m.kind === "어학" || m.kind === "자격증";
  // 코드에 등록된 공식 접수처 > 검증 통과한 AI 주소 > 검색 링크
  const link = isExam ? resolveApplyLink(m.title, m.applyUrl) : null;

  return (
    <div
      className={[
        "route-node",
        "gate",
        done ? "done" : "",
        open ? "open" : "",
        celebrating ? "celebrate" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        className={done ? "gate-check on" : "gate-check"}
        aria-pressed={done}
        aria-label={`${m.title} 완료 표시`}
        onClick={onToggleDone}
      >
        {done ? "✓" : index}
      </button>

      <button
        type="button"
        className="gate-body"
        aria-expanded={open}
        onClick={onToggleOpen}
      >
        <div className="gate-head">
          <span className="gate-title">{m.title}</span>
          <span className="gate-badges">
            {m.priority === "필수" && (
              <span className="badge badge-gold">필수</span>
            )}
            {late && <span className="badge badge-late">시즌 초과</span>}
            {m.scoreGain >= 0.5 && (
              <span className="gate-gain">+{Math.round(m.scoreGain)}점</span>
            )}
          </span>
        </div>

        <div className="gate-meta">
          <span className="gate-dday">D-{days}</span>
          {formatDate(m.date)} 예상 · {m.kind}
        </div>

        <span className={open ? "gate-chev on" : "gate-chev"} aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <div className="gate-panel">
          {m.detail && <p className="gate-detail">{m.detail}</p>}

          {(m.applyDate || m.date) && (
            <div className="gate-section">
              <p className="gate-section-label">시험 · 마감 일정</p>
              <ul className="gate-dates">
                {m.applyDate && (
                  <li>
                    <span>원서 접수 시작</span>
                    <strong>
                      {formatDate(m.applyDate)} (D-{daysUntil(m.applyDate)})
                    </strong>
                  </li>
                )}
                <li>
                  <span>{isExam ? "시험일" : "완료 목표"}</span>
                  <strong>
                    {formatDate(m.date)} (D-{days})
                  </strong>
                </li>
              </ul>

              {/* 시험 관문에만 접수처 링크를 답니다 */}
              {isExam && link && (
                <div className="apply-link-row">
                  <a
                    className="apply-link"
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {link.kind === "검색" ? "접수처 찾기" : "원서 접수하러 가기"} →
                  </a>
                  <span className="apply-link-note">
                    {link.label} · {LINK_HINT[link.kind]}
                  </span>
                </div>
              )}
            </div>
          )}

          {m.steps.length > 0 && (
            <div className="gate-section">
              <p className="gate-section-label">추천 준비 과정</p>
              <ol className="gate-steps">
                {m.steps.map((s, i) => (
                  <li key={s.title + i} className="gate-step">
                    <span className="gate-step-num">{i + 1}</span>
                    <div>
                      <div className="gate-step-title">
                        {s.title}
                        {s.period && (
                          <span className="gate-step-period">{s.period}</span>
                        )}
                      </div>
                      {s.detail && (
                        <p className="gate-step-detail">{s.detail}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {m.tip && <p className="gate-tip">{m.tip}</p>}
        </div>
      )}

      {celebrating && (
        <span className="gate-pop" aria-hidden>
          +{Math.round(m.scoreGain)}
        </span>
      )}
    </div>
  );
}
