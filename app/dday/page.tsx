"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { daysUntil, formatDate, parseDate } from "../lib/dates";
import {
  AiPlan,
  Milestone,
  StoredPlan,
  daysToGoal,
  sortedMilestones,
} from "../lib/plan";
import { loadPlan } from "../lib/storage";

type EventKind = "채용" | "시험" | "과제";

type DdayEvent = {
  id: string;
  title: string;
  kind: EventKind;
  date: string;
  days: number;
  meta: string;
  applyDate?: string;
};

const FILTERS: { key: "전체" | EventKind; label: string }[] = [
  { key: "전체", label: "전체" },
  { key: "채용", label: "채용" },
  { key: "시험", label: "시험" },
  { key: "과제", label: "과제" },
];

function kindOf(m: Milestone): EventKind {
  if (m.kind === "어학" || m.kind === "자격증") return "시험";
  return "과제";
}

/** 남은 일수로 묶습니다 — 급한 것부터 눈에 들어오게 */
function bucketOf(days: number): string {
  if (days <= 30) return "30일 안에 닥칩니다";
  if (days <= 120) return "4개월 안";
  return "그 이후";
}

const BUCKET_HINT: Record<string, string> = {
  "30일 안에 닥칩니다": "지금 손대야 하는 것",
  "4개월 안": "준비를 시작할 시점",
  "그 이후": "머리에만 넣어두면 되는 것",
};

export default function DdayPage() {
  const [stored, setStored] = useState<StoredPlan | null>(null);
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<"전체" | EventKind>("전체");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setStored(loadPlan());
    setMounted(true);
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const plan: AiPlan | null = stored?.plan ?? null;

  const events = useMemo<DdayEvent[]>(() => {
    if (!plan) return [];
    // 관문 자체와, 관문 안의 원서 접수일을 각각 일정으로 펼칩니다.
    const list: DdayEvent[] = sortedMilestones(plan).map((m) => ({
      id: m.id,
      title: m.title,
      kind: kindOf(m),
      date: m.date,
      days: daysUntil(m.date),
      meta: m.detail,
      applyDate: m.applyDate,
    }));

    if (plan.company.applyStart) {
      list.push({
        id: "goal",
        title: `${plan.company.name} ${plan.company.season} 서류 접수`,
        kind: "채용",
        date: plan.company.applyStart,
        days: daysUntil(plan.company.applyStart),
        meta: plan.company.applyEnd
          ? `마감 ${formatDate(plan.company.applyEnd)} 예상`
          : "",
      });
    }

    return list.sort((a, b) => a.days - b.days);
  }, [plan]);

  if (!mounted) {
    return <p className="page-sub">일정을 불러오는 중…</p>;
  }

  if (!plan || events.length === 0) {
    return (
      <main className="card empty">
        <p className="eyebrow">D-DAY · 남은 일정</p>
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

  const nearest = events[0];
  const goalDays = daysToGoal(plan);

  // 가장 급한 일정까지 남은 시:분:초
  let clock = { d: 0, h: "00", m: "00", s: "00" };
  if (now && nearest) {
    const diff = Math.max(0, parseDate(nearest.date).getTime() - now.getTime());
    const total = Math.floor(diff / 1000);
    clock = {
      d: Math.floor(total / 86400),
      h: String(Math.floor((total % 86400) / 3600)).padStart(2, "0"),
      m: String(Math.floor((total % 3600) / 60)).padStart(2, "0"),
      s: String(total % 60).padStart(2, "0"),
    };
  }

  const shown = events.filter((e) => filter === "전체" || e.kind === filter);
  const buckets = new Map<string, DdayEvent[]>();
  for (const e of shown) {
    const b = bucketOf(e.days);
    if (!buckets.has(b)) buckets.set(b, []);
    buckets.get(b)!.push(e);
  }

  return (
    <main>
      <p className="eyebrow">D-DAY · 남은 일정</p>
      <h1 className="page-title">놓치면 반년을 기다립니다</h1>
      <p className="page-sub">
        {plan.company.name} 채용 일정과 내 로드맵 과제를 급한 순서로 세웠습니다.
      </p>

      <div className="notice estimate-notice">
        <strong>모든 날짜는 AI 추정치입니다.</strong> 공식 공고로 반드시
        확인하세요.
      </div>

      <div className="hero">
        <div className="hero-label">가장 급한 일정 · {nearest.kind}</div>
        <div className="hero-title">{nearest.title}</div>
        <div className="hero-dday">D-{nearest.days}</div>
        <div className="hero-clock">
          <span className="clock-nums">
            {clock.d}일 {clock.h}:{clock.m}:
            <span className="clock-sec">{clock.s}</span>
          </span>{" "}
          남았습니다
        </div>
        <div className="hero-note">
          {formatDate(nearest.date)} 예상
          {nearest.meta ? ` · ${nearest.meta}` : ""}
          {goalDays !== null && nearest.id !== "goal" && (
            <>
              <br />
              최종 목적지({plan.company.name} 접수)까지 D-{goalDays}
            </>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2 className="section-title">다가오는 일정</h2>
        </div>

        <div className="tabs">
          {FILTERS.map((f) => {
            const count =
              f.key === "전체"
                ? events.length
                : events.filter((e) => e.kind === f.key).length;
            return (
              <button
                key={f.key}
                type="button"
                className={filter === f.key ? "tab on" : "tab"}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
                <span className="tab-count">{count}</span>
              </button>
            );
          })}
        </div>

        {[...buckets.entries()].map(([bucket, list]) => {
          const isOpen = !collapsed[bucket];
          return (
            <div key={bucket} className="group">
              <button
                type="button"
                className="group-head"
                onClick={() =>
                  setCollapsed((p) => ({ ...p, [bucket]: !p[bucket] }))
                }
              >
                <span>
                  <span className="group-label">{bucket}</span>
                  <span className="group-hint">{BUCKET_HINT[bucket]}</span>
                </span>
                <span className="group-right">
                  {list.length}건
                  <span className={isOpen ? "chev on" : "chev"}>▾</span>
                </span>
              </button>

              {isOpen &&
                list.map((e) => (
                  <div key={e.id} className="dday-item">
                    <div className="dday-num">D-{e.days}</div>
                    <div className="dday-body">
                      <div className="dday-title">
                        {e.title}
                        <span
                          className={
                            e.kind === "채용" ? "badge badge-gold" : "badge"
                          }
                        >
                          {e.kind}
                        </span>
                      </div>
                      <div className="dday-meta">
                        {formatDate(e.date)} 예상
                        {e.meta ? ` · ${e.meta}` : ""}
                      </div>
                      {e.applyDate && (
                        <div className="dday-apply">
                          접수 시작 {formatDate(e.applyDate)} 예상 (D-
                          {daysUntil(e.applyDate)})
                        </div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          );
        })}
      </div>

      <div className="btn-row" style={{ marginTop: 24 }}>
        <Link href="/planner" className="btn">
          ← 로드맵으로
        </Link>
        <Link href="/spec" className="btn btn-ghost">
          스펙 고치기
        </Link>
      </div>

      <p className="footnote">
        ※ 일정은 AI 추정치입니다. 실제 접수일은 각 기업 채용 페이지와 시험
        시행처 공고로 반드시 확인하세요.
      </p>
    </main>
  );
}
