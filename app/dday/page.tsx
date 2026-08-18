"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CustomTask,
  DDAY_FILTERS,
  DdayEvent,
  DdayKind,
  Plan,
  Profile,
  URGENT_DAYS,
  applyEdits,
  buildDdayEvents,
  buildPlan,
  groupDdayEvents,
  parseDate,
} from "../lib/planner";
import {
  loadCustomTasks,
  loadHidden,
  loadProfile,
} from "../lib/storage";

type Clock = { days: number; hours: string; minutes: string; seconds: string };

/** 목표일 자정까지 남은 시간을 조각으로 나눈다 */
function remaining(iso: string): Clock {
  const diff = Math.max(0, parseDate(iso).getTime() - new Date().getTime());
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    days: Math.floor(diff / 86_400_000),
    hours: pad(Math.floor(diff / 3_600_000) % 24),
    minutes: pad(Math.floor(diff / 60_000) % 60),
    seconds: pad(Math.floor(diff / 1_000) % 60),
  };
}

export default function DdayPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [customs, setCustoms] = useState<CustomTask[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  const [filter, setFilter] = useState<"전체" | DdayKind>("전체");
  const [closed, setClosed] = useState<string[]>(["later"]);
  const [clock, setClock] = useState<Clock | null>(null);

  useEffect(() => {
    setProfile(loadProfile());
    setCustoms(loadCustomTasks());
    setHidden(loadHidden());
    setMounted(true);
  }, []);

  const plan = useMemo<Plan | null>(() => {
    if (!mounted || !profile) return null;
    const base = buildPlan(profile);
    return base ? applyEdits(base, customs, hidden) : null;
  }, [mounted, profile, customs, hidden]);

  const allEvents: DdayEvent[] = useMemo(
    () => (plan ? buildDdayEvents(plan) : []),
    [plan],
  );

  const events = useMemo(
    () =>
      filter === "전체"
        ? allEvents
        : allEvents.filter((e) => e.kind === filter),
    [allEvents, filter],
  );

  const nearest = events[0];
  const groups = useMemo(() => groupDdayEvents(events), [events]);

  // 히어로 카운트다운을 1초마다 갱신
  useEffect(() => {
    if (!nearest) return;
    setClock(remaining(nearest.date));
    const timer = setInterval(() => setClock(remaining(nearest.date)), 1000);
    return () => clearInterval(timer);
  }, [nearest]);

  if (!mounted) {
    return <p className="page-sub">일정을 불러오는 중…</p>;
  }

  if (!plan || allEvents.length === 0) {
    return (
      <main className="card empty">
        <p className="eyebrow">STEP 4 · D-day</p>
        <p>
          카운트다운할 일정이 없습니다.
          <br />
          목표 기업을 먼저 정하면 채용·시험 일정을 모아 보여드립니다.
        </p>
        <Link href="/" className="btn">
          내 스펙 입력하러 가기 →
        </Link>
      </main>
    );
  }

  const urgent = nearest ? nearest.days <= URGENT_DAYS : false;

  return (
    <main>
      <p className="eyebrow">STEP 4 · D-day</p>
      <h1 className="page-title">놓치면 6개월을 기다립니다</h1>
      <p className="page-sub">
        {plan.company.name} 채용 일정과 내 플래너 과제를 급한 순서로 세웠습니다.
        먼 일정은 접어 두었습니다.
      </p>

      {nearest && clock && (
        <div
          className={urgent ? "hero urgent" : "hero"}
          style={{ marginTop: 30 }}
        >
          <div className="hero-label">가장 급한 일정 · {nearest.kind}</div>
          <div className="hero-title">{nearest.title}</div>
          <div className="hero-dday">
            {nearest.days === 0 ? "D-DAY" : `D-${nearest.days}`}
          </div>
          <div className="hero-clock">
            <span className="clock-nums">
              {clock.days}일 {clock.hours}:{clock.minutes}:
              {/* key가 바뀔 때마다 애니메이션이 다시 재생되어 초가 튕긴다 */}
              <span key={clock.seconds} className="clock-sec">
                {clock.seconds}
              </span>
            </span>
            <span style={{ color: "var(--muted)" }}>남았습니다</span>
          </div>
          {nearest.applyNote && (
            <div className="hero-note">{nearest.applyNote}</div>
          )}
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-head">
          <h2 className="section-title">다가오는 일정</h2>
          <div className="tabs">
            {DDAY_FILTERS.map((f) => {
              const count =
                f.key === "전체"
                  ? allEvents.length
                  : allEvents.filter((e) => e.kind === f.key).length;
              return (
                <button
                  key={f.key}
                  type="button"
                  className={filter === f.key ? "tab on" : "tab"}
                  onClick={() => setFilter(f.key)}
                  disabled={count === 0}
                >
                  {f.label}
                  <span className="tab-count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {groups.length === 0 && (
          <p className="card-note">이 분류에는 남은 일정이 없습니다.</p>
        )}

        {groups.map((group, gi) => {
          const open = !closed.includes(group.key);
          return (
            <div
              key={group.key}
              className="group"
              style={{ animationDelay: `${0.05 * gi}s` }}
            >
              <button
                type="button"
                className="group-head"
                aria-expanded={open}
                onClick={() =>
                  setClosed((prev) =>
                    prev.includes(group.key)
                      ? prev.filter((k) => k !== group.key)
                      : [...prev, group.key],
                  )
                }
              >
                <span className="group-label">{group.label}</span>
                <span className="group-hint">{group.hint}</span>
                <span className="group-right">
                  {group.events.length}건
                  <span className={open ? "chev open" : "chev"}>▾</span>
                </span>
              </button>

              {open &&
                group.events.map((e, i) => (
                  <EventRow
                    key={e.id}
                    event={e}
                    index={i}
                    showApply={group.key !== "later"}
                  />
                ))}
            </div>
          );
        })}
      </div>

      <div className="btn-row" style={{ marginTop: 26 }}>
        <Link href="/planner" className="btn">
          ← 플래너로 돌아가기
        </Link>
        <Link href="/" className="btn btn-ghost">
          스펙 다시 입력
        </Link>
      </div>

      <p className="footnote">
        ※ 일정은 프로토타입용 예시 데이터입니다. 실제 접수일은 각 기업 채용
        페이지와 큐넷 공고로 반드시 확인하세요.
      </p>
    </main>
  );
}

function EventRow({
  event,
  index,
  showApply,
}: {
  event: DdayEvent;
  index: number;
  /** 먼 일정에서는 접수 정보까지 보여주면 오히려 시끄러워진다 */
  showApply: boolean;
}) {
  const soon = event.days <= URGENT_DAYS;
  return (
    <div className="dday-item" style={{ animationDelay: `${0.03 * index}s` }}>
      <div className={soon ? "dday-num soon" : "dday-num"}>
        {event.days === 0 ? "D-DAY" : `D-${event.days}`}
      </div>
      <div className="dday-body">
        <div className="dday-title">
          {event.title}
          <span
            className={
              event.kind === "채용" ? "badge badge-gold" : "badge"
            }
          >
            {event.kind}
          </span>
        </div>
        <div className="dday-meta">{event.meta}</div>
        {showApply && event.applyNote && (
          <div className="dday-apply">{event.applyNote}</div>
        )}
      </div>
    </div>
  );
}
