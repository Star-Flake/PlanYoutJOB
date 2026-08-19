"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getCert } from "../lib/data";
import { Plan, Profile, buildPlan, formatDate } from "../lib/planner";
import { loadProfile } from "../lib/storage";
import { Readiness, scoreReadiness, scoreTone } from "../lib/score";
import { topicParticle } from "../lib/korean";
import { useInsight } from "../lib/useInsight";

export default function ReportPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setProfile(loadProfile());
    setMounted(true);
  }, []);

  // 날짜 기준 계산이 들어가므로 마운트 이후에만 만든다 (SSR 불일치 방지).
  const plan = useMemo<Plan | null>(
    () => (mounted && profile ? buildPlan(profile) : null),
    [mounted, profile],
  );

  const readiness = useMemo<Readiness | null>(
    () => (plan && profile ? scoreReadiness(profile, plan.company, plan) : null),
    [plan, profile],
  );

  const insight = useInsight(profile);

  if (!mounted) {
    return <p className="page-sub">분석 결과를 불러오는 중…</p>;
  }

  if (!plan || !readiness) {
    return (
      <main className="card empty">
        <p className="eyebrow">준비도 · 상세 근거</p>
        <p>
          아직 입력한 스펙이 없습니다.
          <br />
          목표 기업과 현재 스펙을 먼저 알려주세요.
        </p>
        <Link href="/" className="btn">
          기업 고르러 가기 →
        </Link>
      </main>
    );
  }

  const { company } = plan;
  const gain = readiness.projected - readiness.total;
  const tone = scoreTone(readiness.total);

  return (
    <main>
      <p className="eyebrow">준비도 · 상세 근거</p>
      <h1 className="page-title">
        {company.name} {company.job}
      </h1>
      <p className="page-sub">
        {plan.hiring.season} 기준 · 접수 시작{" "}
        {formatDate(plan.hiring.applyStart)} · D-{plan.daysLeft}
      </p>

      {/* 준비도 점수 */}
      <div className="card" style={{ marginTop: 30 }}>
        <div className="card-head">
          <h2 className="section-title">준비도 점수</h2>
          <span className="card-note">채용 공고 요건 기준 · 합격 확률 아님</span>
        </div>

        <div className="score-hero">
          <div className={`score-big score-${tone}`}>
            {readiness.total}
            <span className="score-unit">점</span>
          </div>
          <div className="score-hero-right">
            <p className="score-headline">{readiness.headline}</p>
            {gain > 0 && (
              <p className="score-projected">
                계획 완주 시 <strong>{readiness.projected}점</strong>
                <span className="score-gain">+{gain}</span>
              </p>
            )}
          </div>
        </div>

        {/* 현재 점수 위에 계획으로 채울 수 있는 구간을 겹쳐 보여준다 */}
        <div className="score-track" aria-hidden>
          <div
            className="score-track-projected"
            style={{ width: `${readiness.projected}%` }}
          />
          <div
            className={`score-track-fill score-fill-${tone}`}
            style={{ width: `${readiness.total}%` }}
          />
        </div>
        <div className="score-legend">
          <span>
            <i className={`dot dot-${tone}`} /> 현재 {readiness.total}점
          </span>
          <span>
            <i className="dot dot-ghost" /> 계획 완주 시 {readiness.projected}점
          </span>
        </div>
      </div>

      {insight.status === "ready" && insight.insight.summary && (
        <div className="card ai-card">
          <div className="card-head">
            <h2 className="section-title">AI 코치의 총평</h2>
            <span className="card-note">Gemini · 점수와 날짜는 계산값</span>
          </div>
          <p className="ai-summary">{insight.insight.summary}</p>
          {insight.insight.risk && (
            <div className="ai-notes" style={{ gridTemplateColumns: "1fr" }}>
              <div className="ai-note">
                <span className="ai-note-label">가장 큰 위험</span>
                <p>{insight.insight.risk}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 항목별 분해 */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">점수가 이렇게 나온 이유</h2>
          <span className="card-note">배점 100점 기준</span>
        </div>

        <ul className="score-items">
          {readiness.items.map((item) => {
            const pct = (item.earned / item.weight) * 100;
            const projPct = (item.projected / item.weight) * 100;
            return (
              <li key={item.key} className="score-item">
                <div className="score-item-head">
                  <span className="score-item-label">
                    {item.label}
                    <span className="score-item-weight">{item.weight}점</span>
                  </span>
                  <span className={`badge badge-${statusClass(item.status)}`}>
                    {item.status}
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
                    내 값 <strong>{item.mine}</strong>
                  </span>
                  <span className="score-item-target">기준 {item.target}</span>
                  <span className="score-item-num">
                    {item.earned.toFixed(1)} / {item.weight}점
                  </span>
                </div>
                <p className="score-item-reason">{item.reason}</p>
              </li>
            );
          })}
        </ul>

        {readiness.weakest && (
          <p className="notice">
            지금 가장 크게 손해 보는 항목은{" "}
            <strong>{readiness.weakest.label}</strong>입니다. 여기부터 채우면
            점수가 가장 많이 오릅니다.
          </p>
        )}
      </div>

      {/* 채용 조건 요약 */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">
            {topicParticle(company.name)} 이런 사람을 뽑았습니다
          </h2>
          <span className="card-note">최근 채용 공고 기준</span>
        </div>

        <div className="grid-3">
          <div className="stat">
            <div className="stat-num">{company.avgGpa.toFixed(2)}</div>
            <div className="stat-label">학점 기준 (4.5 만점)</div>
          </div>
          <div className="stat">
            <div className="stat-num">{company.avgToeic}</div>
            <div className="stat-label">TOEIC 기준</div>
          </div>
          <div className="stat">
            <div className="stat-num">{company.minOpic}</div>
            <div className="stat-label">OPIc 최소 등급</div>
          </div>
        </div>

        <div className="req-block">
          <p className="eyebrow">필수 · 우대 자격증</p>
          <div className="chips">
            {company.coreCerts.map((id) => (
              <span key={id} className="chip">
                {getCert(id)?.name ?? id}
                <span className="chip-mark">필수</span>
              </span>
            ))}
            {company.plusCerts.map((id) => (
              <span key={id} className="chip">
                {getCert(id)?.name ?? id}
                <span className="chip-mark">가점</span>
              </span>
            ))}
          </div>
        </div>

        <div className="req-block">
          <p className="eyebrow">전형</p>
          <p className="req-text">
            {company.aptitudeTest} · {company.note}
          </p>
        </div>

        <div className="req-block">
          <p className="eyebrow">채용 일정</p>
          <ul className="req-list">
            {company.hiring.map((h) => (
              <li key={h.id}>
                <strong>{h.season}</strong> 접수 {formatDate(h.applyStart)} ~{" "}
                {formatDate(h.applyEnd)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 내 스펙 대조 */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">항목별 대조</h2>
          <span className="card-note">
            충족 {plan.gaps.filter((g) => g.met).length} / {plan.gaps.length}개
          </span>
        </div>
        <table className="gap-table">
          <tbody>
            {plan.gaps.map((g) => (
              <tr key={g.label}>
                <td className="gap-name">{g.label}</td>
                <td>{g.mine}</td>
                <td className="gap-target">{g.target}</td>
                <td>
                  <span className={`badge ${g.met ? "badge-ok" : "badge-late"}`}>
                    {g.met ? "충족" : "부족"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="btn-row" style={{ marginTop: 24 }}>
        <Link href="/planner" className="btn">
          이 결과로 계획표 만들기 →
        </Link>
        <Link href="/spec" className="btn btn-ghost">
          스펙 다시 입력
        </Link>
      </div>

      <p className="footnote">
        이 점수는 합격 확률이 아니라{" "}
        <strong>공개된 채용 공고 요건을 얼마나 채웠는지</strong>를 나타냅니다.
        실제 전형에는 자소서·면접·직무 경험 등 수치화할 수 없는 요소가 포함되며,
        기업이 공고에 명시하지 않은 기준도 있습니다. 참고 지표로만 사용하세요.
      </p>
    </main>
  );
}

function statusClass(status: string): string {
  if (status === "충족") return "ok";
  if (status === "근접") return "gold";
  return "late";
}
