"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getCert } from "../lib/data";
import {
  CustomTask,
  Plan,
  Profile,
  Task,
  applyEdits,
  buildPlan,
  daysUntil,
  formatDate,
  monthKey,
  monthLabel,
} from "../lib/planner";
import {
  loadCustomTasks,
  loadDone,
  loadHidden,
  loadProfile,
  saveCustomTasks,
  saveDone,
  saveHidden,
  saveProfile,
} from "../lib/storage";
import { scoreReadiness } from "../lib/score";
import { reasonText, useInsight } from "../lib/useInsight";

/**
 * STEP 3 — 로드맵.
 *
 * 시험 일정을 표로 나열하면 "언제 뭘 해야 하는지"가 눈에 안 들어옵니다.
 * 목적지(채용 접수일)를 끝에 두고, 자격증·어학 시험을 그리로 가는
 * 경유지로 세워서 경로 하나로 읽히게 합니다.
 */
export default function PlannerPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [customs, setCustoms] = useState<CustomTask[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  const [adding, setAdding] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDate, setDraftDate] = useState("");

  useEffect(() => {
    setProfile(loadProfile());
    setDone(loadDone());
    setCustoms(loadCustomTasks());
    setHidden(loadHidden());
    setMounted(true);
  }, []);

  // 날짜 계산이 들어가므로 브라우저에서 마운트된 뒤에만 만든다.
  const plan = useMemo<Plan | null>(() => {
    if (!mounted || !profile) return null;
    const base = buildPlan(profile);
    return base ? applyEdits(base, customs, hidden) : null;
  }, [mounted, profile, customs, hidden]);

  // AI 조언. 실패해도 아래 로드맵은 그대로 동작합니다.
  const insight = useInsight(profile);

  function toggle(id: string) {
    setDone((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      saveDone(next);
      return next;
    });
  }

  function switchSeason(hiringId: string) {
    if (!profile) return;
    const next = { ...profile, hiringId };
    setProfile(next);
    saveProfile(next);
  }

  function addTask() {
    const title = draftTitle.trim();
    if (!title) return;
    const task: CustomTask = {
      id: `custom:${Date.now()}`,
      title,
      detail: "직접 추가한 경유지",
      dueDate: draftDate || undefined,
    };
    const next = [...customs, task];
    setCustoms(next);
    saveCustomTasks(next);
    setDraftTitle("");
    setDraftDate("");
    setAdding(false);
  }

  /** 직접 추가한 과제는 완전히 지우고, 자동 생성 과제는 감춘다 */
  function removeTask(task: Task) {
    if (task.custom) {
      const next = customs.filter((c) => c.id !== task.id);
      setCustoms(next);
      saveCustomTasks(next);
      return;
    }
    const next = [...hidden, task.id];
    setHidden(next);
    saveHidden(next);
  }

  function restoreHidden() {
    setHidden([]);
    saveHidden([]);
  }

  if (!mounted) {
    return <p className="page-sub">플래너를 불러오는 중…</p>;
  }

  if (!plan) {
    return (
      <main className="card empty">
        <p className="eyebrow">STEP 3 · 나만의 플래너</p>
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

  const stops = [...plan.tasks].sort((a, b) =>
    (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
  );
  const allTasks = [...plan.ongoing, ...stops];
  const doneCount = allTasks.filter((t) => done.includes(t.id)).length;
  const progress =
    allTasks.length === 0 ? 0 : Math.round((doneCount / allTasks.length) * 100);

  // 리포트 화면과 같은 산식을 씁니다 (app/lib/score.ts).
  const readiness = profile
    ? scoreReadiness(profile, plan.company, plan)
    : null;

  const laterSeason = plan.company.hiring.find(
    (h) => daysUntil(h.applyStart) > plan.daysLeft,
  );

  // 경유지 id → AI 한 줄 조언
  const tips =
    insight.status === "ready"
      ? new Map(insight.insight.taskTips.map((t) => [t.taskId, t.tip]))
      : null;
  const tipFor = (id: string) => tips?.get(id) ?? "";

  const ownedNames = [
    ...(profile?.ownedCerts ?? [])
      .map((id) => getCert(id)?.name)
      .filter((n): n is string => Boolean(n)),
    ...(profile?.customCerts ?? []),
  ];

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
        {plan.company.name} {plan.hiring.season} 로드맵
      </h1>
      <p className="page-sub">
        {plan.company.job} · {profile?.major} {profile?.year} 기준 · 목적지까지
        경유지 {stops.length}곳
      </p>

      {ownedNames.length > 0 && (
        <div className="owned-strip">
          <span className="owned-label">보유</span>
          {ownedNames.map((name) => (
            <span key={name} className="badge badge-gold">
              {name}
            </span>
          ))}
        </div>
      )}

      <div className="card">
        <div className="stat-row">
          <div className="stat">
            <div className="stat-num stat-num-gold">D-{plan.daysLeft}</div>
            <div className="stat-label">서류 접수 시작까지</div>
          </div>
          <div className="stat">
            <div className="stat-num">{readiness?.total ?? 0}점</div>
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
              <span className="stat-sub">/{allTasks.length}</span>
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

      {/* ── AI 조언 ────────────────────────────── */}
      {insight.status === "loading" && (
        <div className="card ai-card">
          <p className="ai-loading">AI가 이 로드맵을 읽는 중…</p>
        </div>
      )}

      {insight.status === "ready" && (
        <div className="card ai-card">
          <div className="card-head">
            <h2 className="section-title">AI 코치</h2>
            <span className="card-note">Gemini · 날짜는 계산값 그대로</span>
          </div>

          {insight.insight.summary && (
            <p className="ai-summary">{insight.insight.summary}</p>
          )}

          {insight.insight.priorities.length > 0 && (
            <ol className="ai-priorities">
              {insight.insight.priorities.map((p, i) => (
                <li key={p.title + i} className="ai-priority">
                  <span className="ai-priority-num">{i + 1}</span>
                  <div>
                    <div className="ai-priority-title">{p.title}</div>
                    <p className="ai-priority-why">{p.why}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}

          {(insight.insight.risk || insight.insight.resumeAngle) && (
            <div className="ai-notes">
              {insight.insight.risk && (
                <div className="ai-note">
                  <span className="ai-note-label">가장 큰 위험</span>
                  <p>{insight.insight.risk}</p>
                </div>
              )}
              {insight.insight.resumeAngle && (
                <div className="ai-note">
                  <span className="ai-note-label">자소서 방향</span>
                  <p>{insight.insight.resumeAngle}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {insight.status === "off" && insight.reason !== "not-configured" && (
        <p className="ai-off">{reasonText(insight.reason)} · 아래 계획은 그대로 사용할 수 있습니다</p>
      )}

      {plan.lateCount > 0 && (
        <div className="notice notice-warn">
          <strong>
            이번 시즌 안에 못 닿는 경유지가 {plan.lateCount}곳 있습니다.
          </strong>
          <br />
          아래 &lsquo;시즌 초과&rsquo; 표시된 일정은 시험일이{" "}
          {plan.hiring.season} 접수 시작({formatDate(plan.hiring.applyStart)})
          이후라서 이번 지원서에는 넣을 수 없습니다.
          {laterSeason && (
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => switchSeason(laterSeason.id)}
              >
                {laterSeason.season} 목표로 다시 계산하기
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── 로드맵 ─────────────────────────────── */}
      <div className="card">
        <div className="card-head">
          <h2 className="section-title">목적지까지 가는 길</h2>
          <span className="card-note">경유지를 누르면 통과 처리됩니다</span>
        </div>

        <div className="road">
          {/* 출발점 */}
          <div className="road-stop road-start">
            <span className="road-dot" aria-hidden>
              ●
            </span>
            <div className="road-when">지금</div>
            <div className="road-title">여기서 출발합니다</div>
            <div className="road-meta">
              {profile?.major} {profile?.year} · 학점{" "}
              {profile?.gpa ? profile.gpa.toFixed(2) : "미입력"} · TOEIC{" "}
              {profile?.toeic || "미보유"}
            </div>
          </div>

          {/* 경유지 */}
          {stops.map((task, i) => {
            const isDone = done.includes(task.id);
            const prev = stops[i - 1];
            const showMonth =
              task.dueDate &&
              (!prev?.dueDate ||
                monthKey(prev.dueDate) !== monthKey(task.dueDate));

            return (
              <div key={task.id}>
                {showMonth && task.dueDate && (
                  <div className="road-gap">
                    {monthLabel(monthKey(task.dueDate))}
                  </div>
                )}

                <div className={isDone ? "road-stop done" : "road-stop"}>
                  <button
                    type="button"
                    className={isDone ? "road-dot on" : "road-dot"}
                    aria-pressed={isDone}
                    aria-label={`${task.title} 통과 표시`}
                    onClick={() => toggle(task.id)}
                  >
                    {isDone ? "✓" : i + 1}
                  </button>

                  <div className="road-when">
                    {task.dueDate ? `D-${daysUntil(task.dueDate)}` : "상시"}
                  </div>

                  <div className="road-title">
                    {task.title}
                    <span className="badge">{task.kind}</span>
                    {task.priority === "필수" && (
                      <span className="badge badge-gold">필수</span>
                    )}
                    {task.tooLate && (
                      <span className="badge badge-late">시즌 초과</span>
                    )}
                  </div>

                  <div className="road-meta">
                    {task.dueDate && `${formatDate(task.dueDate)} · `}
                    {task.detail}
                  </div>

                  {task.applyStart && (
                    <div className="road-apply">
                      원서 접수 {formatDate(task.applyStart)} 시작 (D-
                      {daysUntil(task.applyStart)})
                    </div>
                  )}

                  {tipFor(task.id) && (
                    <p className="road-tip">{tipFor(task.id)}</p>
                  )}

                  <div className="road-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`${task.title} 경로에서 빼기`}
                      onClick={() => removeTask(task)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* 목적지 */}
          <div className="road-goal">
            <span className="road-goal-flag">목적지 · 채용</span>
            <div className="road-goal-title">
              {plan.company.name} {plan.hiring.season} 서류 접수
            </div>
            <div className="road-goal-dday">D-{plan.daysLeft}</div>
            <div className="road-goal-meta">
              {formatDate(plan.hiring.applyStart)} 접수 시작 ·{" "}
              {formatDate(plan.hiring.applyEnd)} 마감
              <br />
              전형 {plan.company.aptitudeTest} · {plan.company.job}
            </div>
          </div>
        </div>

        <div className="btn-row" style={{ marginTop: 24 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setAdding((v) => !v)}
          >
            {adding ? "닫기" : "경유지 직접 추가"}
          </button>
          {hidden.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={restoreHidden}
            >
              뺀 경유지 {hidden.length}곳 되돌리기
            </button>
          )}
        </div>

        {adding && (
          <div className="add-panel">
            <div className="add-grid">
              <label className="field" style={{ marginBottom: 0 }}>
                <span className="field-label">경유지 이름</span>
                <input
                  type="text"
                  value={draftTitle}
                  placeholder="예: 자소서 첨삭 받기"
                  maxLength={40}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTask();
                    }
                  }}
                />
              </label>
              <label className="field" style={{ marginBottom: 0 }}>
                <span className="field-label">
                  날짜<span className="field-hint">비우면 상시</span>
                </span>
                <input
                  type="date"
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                />
              </label>
            </div>
            <div className="btn-row" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={addTask}
                disabled={draftTitle.trim() === ""}
              >
                추가
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── 상시 과제 ──────────────────────────── */}
      {plan.ongoing.length > 0 && (
        <div className="card">
          <div className="card-head">
            <h2 className="section-title">경로와 상관없이 계속</h2>
            <span className="card-note">날짜가 없는 과제</span>
          </div>

          {plan.ongoing.map((task) => {
            const isDone = done.includes(task.id);
            return (
              <div
                key={task.id}
                className={isDone ? "always-item done" : "always-item"}
              >
                <button
                  type="button"
                  className={isDone ? "check-box on" : "check-box"}
                  aria-pressed={isDone}
                  aria-label={`${task.title} 완료 표시`}
                  onClick={() => toggle(task.id)}
                >
                  ✓
                </button>
                <div className="check-body">
                  <div className="check-title">
                    {task.title}
                    <span className="badge">{task.kind}</span>
                  </div>
                  <p className="check-detail">{task.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="btn-row" style={{ marginTop: 24 }}>
        <Link href="/dday" className="btn">
          D-day로 보기 →
        </Link>
        <Link href="/spec" className="btn btn-ghost">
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
