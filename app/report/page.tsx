"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "../lib/dates";
import {
  AiPlan,
  CONFIDENCE_TEXT,
  StoredPlan,
  daysToGoal,
  projectedScore,
  scoreTone,
  totalScore,
} from "../lib/plan";
import { loadPlan } from "../lib/storage";
import { topicParticle } from "../lib/korean";

/** 준비도 상세 — 점수가 그렇게 나온 근거를 전부 펼쳐 보여줍니다 */
export default function ReportPage() {
  const [stored, setStored] = useState<StoredPlan | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setStored(loadPlan());
    setMounted(true);
  }, []);

  if (!mounted) {
    return <p className="page-sub">분석 결과를 불러오는 중…</p>;
  }

  const plan: AiPlan | null = stored?.plan ?? null;

  if (!plan) {
    return (
      <main className="card empty">
        <p className="eyebrow">준비도 · 상세 근거</p>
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

  const total = totalScore(plan);
  const projected = projectedScore(plan);
  const gain = projected - total;
  const tone = scoreTone(total);
  const goalDays = daysToGoal(plan);
  const metCount = plan.requirements.filter((r) => r.met).length;

  return (
    <main>
      <p className="eyebrow">준비도 · 상세 근거</p>
      <h1 className="page-title">
        {plan.company.name} {plan.company.job}
      </h1>
      <p className="page-sub">
        {plan.company.season}
        {plan.company.applyStart
          ? ` · 접수 시작 ${formatDate(plan.company.applyStart)} 예상`
          : ""}
        {goalDays !== null ? ` · D-${goalDays}` : ""}
      </p>

      <div className="notice estimate-notice">
        <strong>채용 요건과 일정은 AI 추정치입니다.</strong>
        <br />
        {CONFIDENCE_TEXT[plan.confidence]}
        {plan.confidenceNote ? ` — ${plan.confidenceNote}` : ""}
      </div>

      {/* ── 준비도 점수 ── */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">준비도 점수</h2>
          <span className="card-note">요건 충족도 · 합격 확률 아님</span>
        </div>

        <div className="score-hero">
          <div className={`score-big score-${tone}`}>
            {total}
            <span className="score-unit">점</span>
          </div>
          <div className="score-hero-right">
            <p className="score-headline">
              {plan.summary || "아래 항목별 근거를 확인하세요."}
            </p>
            {gain > 0 && (
              <p className="score-projected">
                계획 완주 시 <strong>{projected}점</strong>
                <span className="score-gain">+{gain}</span>
              </p>
            )}
          </div>
        </div>

        <div className="score-track" aria-hidden>
          <div
            className="score-track-projected"
            style={{ width: `${projected}%` }}
          />
          <div
            className={`score-track-fill score-fill-${tone}`}
            style={{ width: `${total}%` }}
          />
        </div>
        <div className="score-legend">
          <span>
            <i className={`dot dot-${tone}`} /> 현재 {total}점
          </span>
          <span>
            <i className="dot dot-ghost" /> 계획 완주 시 {projected}점
          </span>
        </div>
      </div>

      {/* ── 항목별 분해 ── */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">점수가 이렇게 나온 이유</h2>
          <span className="card-note">배점 100점 기준</span>
        </div>

        <ul className="score-items">
          {plan.requirements.map((r, i) => {
            const pct = r.weight > 0 ? (r.earned / r.weight) * 100 : 0;
            const projPct = r.weight > 0 ? (r.projected / r.weight) * 100 : 0;
            return (
              <li key={r.label + i} className="score-item">
                <div className="score-item-head">
                  <span className="score-item-label">
                    {r.label}
                    <span className="score-item-weight">
                      {Math.round(r.weight)}점
                    </span>
                  </span>
                  <span
                    className={`badge ${r.met ? "badge-ok" : "badge-late"}`}
                  >
                    {r.met ? "충족" : "부족"}
                  </span>
                </div>

                <div className="score-bar" aria-hidden>
                  <div
                    className="score-bar-projected"
                    style={{ width: `${projPct}%` }}
                  />
                  <div className="score-bar-fill" style={{ width: `${pct}%` }} />
                </div>

                <div className="score-item-meta">
                  <span>
                    내 값 <strong>{r.mine}</strong>
                  </span>
                  <span className="score-item-target">기준 {r.target}</span>
                  <span className="score-item-num">
                    {r.earned.toFixed(1)} / {Math.round(r.weight)}점
                  </span>
                </div>
                {r.reason && <p className="score-item-reason">{r.reason}</p>}
              </li>
            );
          })}
        </ul>
      </div>

      {/* ── 기업 요약 ── */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">
            {topicParticle(plan.company.name)} 이런 사람을 뽑습니다
          </h2>
          <span className="card-note">
            충족 {metCount} / {plan.requirements.length}개
          </span>
        </div>

        <table className="gap-table">
          <thead>
            <tr>
              <th style={{ width: "30%" }}>항목</th>
              <th style={{ width: "24%" }}>지금 나</th>
              <th style={{ width: "30%" }}>요구 수준</th>
              <th style={{ width: "16%" }}>판정</th>
            </tr>
          </thead>
          <tbody>
            {plan.requirements.map((r, i) => (
              <tr key={r.label + i}>
                <td className="gap-name">{r.label}</td>
                <td>{r.mine}</td>
                <td className="gap-target">{r.target}</td>
                <td>
                  <span className={`badge ${r.met ? "badge-ok" : "badge-late"}`}>
                    {r.met ? "충족" : "부족"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {plan.company.aptitudeTest && (
          <div className="req-block">
            <p className="eyebrow">전형</p>
            <p className="req-text">{plan.company.aptitudeTest}</p>
          </div>
        )}

        {plan.company.note && (
          <div className="req-block">
            <p className="eyebrow">참고</p>
            <p className="req-text">{plan.company.note}</p>
          </div>
        )}

        {plan.risk && (
          <div className="req-block">
            <p className="eyebrow">가장 큰 위험</p>
            <p className="req-text">{plan.risk}</p>
          </div>
        )}

        {plan.resumeAngle && (
          <div className="req-block">
            <p className="eyebrow">자소서 방향</p>
            <p className="req-text">{plan.resumeAngle}</p>
          </div>
        )}
      </div>

      <div className="btn-row" style={{ marginTop: 24 }}>
        <Link href="/planner" className="btn">
          로드맵으로 →
        </Link>
        <Link href="/spec" className="btn btn-ghost">
          스펙 고치기
        </Link>
      </div>

      <p className="footnote">
        이 점수는 합격 확률이 아니라{" "}
        <strong>AI가 추정한 채용 요건을 얼마나 채웠는지</strong>를 나타냅니다.
        요건 자체가 추정치이며, 실제 전형에는 자소서·면접·직무 경험 등 수치화할
        수 없는 요소가 포함됩니다. 참고 지표로만 사용하세요.
      </p>
    </main>
  );
}
