"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { daysUntil, formatDate, monthKey, monthLabel } from "../lib/dates";
import {
  AiPlan,
  CONFIDENCE_TEXT,
  Profile,
  StoredPlan,
  daysToGoal,
  isTooLate,
  signatureOf,
  sortedMilestones,
  totalScore,
} from "../lib/plan";
import { loadDone, loadPlan, loadProfile, saveDone } from "../lib/storage";

/**
 * STEP 3 — 로드맵.
 * 목적지(채용 접수)를 끝에 두고, AI 가 추정한 일정을 경유지로 세웁니다.
 */
export default function PlannerPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stored, setStored] = useState<StoredPlan | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setProfile(loadProfile());
    setStored(loadPlan());
    setDone(loadDone());
    setMounted(true);
  }, []);

  const plan: AiPlan | null = stored?.plan ?? null;

  const stops = useMemo(() => (plan ? sortedMilestones(plan) : []), [plan]);

  /** 입력을 바꾼 뒤 다시 만들지 않았다면 알려줍니다 */
  const stale =
    mounted && profile && stored
      ? signatureOf(profile) !== stored.signature
      : false;

  function toggle(id: string) {
    setDone((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      saveDone(next);
      return next;
    });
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
  const progress =
    stops.length === 0 ? 0 : Math.round((doneCount / stops.length) * 100);
  const goalDays = daysToGoal(plan);
  const score = totalScore(plan);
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
        {plan.company.season ? ` · ${plan.company.season}` : ""} · 목적지까지
        경유지 {stops.length}곳
      </p>

      {/* 추정치 고지 — 화면을 여는 순간 보이게 */}
      <div className="notice estimate-notice">
        <strong>이 계획의 날짜와 채용 요건은 AI 추정치입니다.</strong>
        <br />
        {CONFIDENCE_TEXT[plan.confidence]}
        {plan.confidenceNote ? ` — ${plan.confidenceNote}` : ""}
        <br />
        지원 전에 <strong>{plan.company.name} 채용 페이지와 각 시험 시행처
        공고</strong>로 실제 일정을 확인하세요.
      </div>

      {stale && (
        <div className="notice notice-warn">
          <strong>입력을 바꾸셨네요.</strong> 지금 보이는 계획은 이전 입력으로
          만든 것입니다.
          <div style={{ marginTop: 12 }}>
            <Link href="/spec" className="btn btn-ghost btn-sm">
              새로 만들기 →
            </Link>
          </div>
        </div>
      )}

      <div className="card">
        <div className="stat-row">
          <div className="stat">
            <div className="stat-num stat-num-gold">
              {goalDays === null ? "—" : `D-${goalDays}`}
            </div>
            <div className="stat-label">접수 시작까지 (추정)</div>
          </div>
          <div className="stat">
            <div className="stat-num">{score}점</div>
            <div className="stat-label">
              준비도 ·{" "}
              <Link href="/report" className="stat-link">
                근거 보기
              </Link>
            </div>
          </div>
          <div className="stat">
            <div className="stat-num">
              {doneCount}
              <span className="stat-sub">/{stops.length}</span>
            </div>
            <div className="stat-label">지나온 경유지</div>
          </div>
        </div>

        <div style={{ marginTop: 24 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
              marginBottom: 8,
              color: "var(--muted)",
            }}
          >
            <strong style={{ fontWeight: 600, color: "var(--ink)" }}>
              여정 진행률
            </strong>
            <span>{progress}%</span>
          </div>
          <div className="gauge">
            <div className="gauge-fill" style={{ width: `${progress}%` }} />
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

      {lateCount > 0 && (
        <div className="notice notice-warn">
          <strong>접수일 이후로 잡힌 일정이 {lateCount}곳 있습니다.</strong>
          <br />
          아래 &lsquo;시즌 초과&rsquo; 표시된 항목은 이번 지원서에 넣을 수
          없습니다. 목표 시기를 한 텀 뒤로 잡는 것도 검토하세요.
        </div>
      )}

      {/* ── 로드맵 ─────────────────────────────── */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">목적지까지 가는 길</h2>
          <span className="card-note">경유지를 누르면 통과 처리됩니다</span>
        </div>

        <div className="road">
          <div className="road-stop road-start">
            <span className="road-dot" aria-hidden>
              ●
            </span>
            <div className="road-when">지금</div>
            <div className="road-title">여기서 출발합니다</div>
            <div className="road-meta">
              {[
                profile?.major,
                profile?.year,
                profile?.gpa ? `학점 ${profile.gpa.toFixed(2)}` : null,
                profile?.toeic ? `TOEIC ${profile.toeic}` : null,
                profile?.opic !== "없음" ? `OPIc ${profile?.opic}` : null,
              ]
                .filter(Boolean)
                .join(" · ") || "입력한 스펙 없음"}
            </div>
          </div>

          {stops.map((m, i) => {
            const isDone = done.includes(m.id);
            const prev = stops[i - 1];
            const showMonth =
              !prev || monthKey(prev.date) !== monthKey(m.date);
            const late = isTooLate(plan, m);

            return (
              <div key={m.id}>
                {showMonth && (
                  <div className="road-gap">{monthLabel(monthKey(m.date))}</div>
                )}

                <div className={isDone ? "road-stop done" : "road-stop"}>
                  <button
                    type="button"
                    className={isDone ? "road-dot on" : "road-dot"}
                    aria-pressed={isDone}
                    aria-label={`${m.title} 통과 표시`}
                    onClick={() => toggle(m.id)}
                  >
                    {isDone ? "✓" : i + 1}
                  </button>

                  <div className="road-when">D-{daysUntil(m.date)}</div>

                  <div className="road-title">
                    {m.title}
                    <span className="badge">{m.kind}</span>
                    {m.priority === "필수" && (
                      <span className="badge badge-gold">필수</span>
                    )}
                    {late && <span className="badge badge-late">시즌 초과</span>}
                  </div>

                  <div className="road-meta">
                    {formatDate(m.date)} 예상
                    {m.detail ? ` · ${m.detail}` : ""}
                  </div>

                  {m.applyDate && (
                    <div className="road-apply">
                      접수 시작 {formatDate(m.applyDate)} 예상 (D-
                      {daysUntil(m.applyDate)})
                    </div>
                  )}

                  {m.tip && <p className="road-tip">{m.tip}</p>}
                </div>
              </div>
            );
          })}

          <div className="road-goal">
            <span className="road-goal-flag">목적지 · 채용</span>
            <div className="road-goal-title">
              {plan.company.name}
              {plan.company.season ? ` ${plan.company.season}` : ""} 서류 접수
            </div>
            <div className="road-goal-dday">
              {goalDays === null ? "날짜 미정" : `D-${goalDays}`}
            </div>
            <div className="road-goal-meta">
              {plan.company.applyStart
                ? `${formatDate(plan.company.applyStart)} 접수 시작 예상`
                : "접수일 추정 불가"}
              {plan.company.applyEnd
                ? ` · ${formatDate(plan.company.applyEnd)} 마감 예상`
                : ""}
              {plan.company.aptitudeTest && (
                <>
                  <br />
                  전형 {plan.company.aptitudeTest}
                </>
              )}
              {plan.company.note && (
                <>
                  <br />
                  {plan.company.note}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="btn-row" style={{ marginTop: 24 }}>
        <Link href="/dday" className="btn">
          D-day로 보기 →
        </Link>
        <Link href="/spec" className="btn btn-ghost">
          스펙 고쳐서 다시 만들기
        </Link>
      </div>

      <p className="footnote">
        ※ 이 계획은 AI가 만든 <strong>추정</strong>입니다. 공식 채용 공고가
        아닙니다. 접수일과 시험일은 반드시 각 기업·시행처 공고로 확인하세요.
      </p>
    </main>
  );
}
