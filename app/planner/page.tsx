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
      detail: "직접 추가한 과제",
      dueDate: draftDate || undefined,
    };
    const next = [...customs, task];
    setCustoms(next);
    saveCustomTasks(next);
    setDraftTitle("");
    setDraftDate("");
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
          내 스펙 입력하러 가기 →
        </Link>
      </main>
    );
  }

  const allTasks = [...plan.ongoing, ...plan.tasks];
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

  const ownedNames = [
    ...(profile?.ownedCerts ?? [])
      .map((id) => getCert(id)?.name)
      .filter((n): n is string => Boolean(n)),
    ...(profile?.customCerts ?? []),
  ];

  return (
    <main>
      <p className="eyebrow">STEP 3 · 나만의 플래너</p>
      <h1 className="page-title">
        {profile?.nickname ? `${profile.nickname}님의 ` : ""}
        {plan.company.name} {plan.hiring.season} 플래너
      </h1>
      <p className="page-sub">
        {plan.company.job} · {profile?.major} {profile?.year} 기준 ·{" "}
        {formatDate(plan.hiring.applyStart)} 서류 접수 시작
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

      <div className="card" style={{ marginTop: 30 }}>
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
            <div className="stat-label">완료한 과제</div>
          </div>
        </div>

        <div style={{ marginTop: 26 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12.5,
              marginBottom: 9,
            }}
          >
            <strong style={{ letterSpacing: "0.02em" }}>플래너 진행률</strong>
            <span style={{ color: "var(--muted)" }}>{progress}%</span>
          </div>
          <div className="gauge">
            <div className="gauge-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {plan.lateCount > 0 && (
        <div className="notice notice-warn">
          <strong>일정이 안 맞는 과제가 {plan.lateCount}개 있습니다.</strong>
          <br />
          아래 &lsquo;시즌 초과&rsquo; 표시된 과제는 시험일이 {plan.hiring.season}{" "}
          접수 시작({formatDate(plan.hiring.applyStart)}) 이후라서 이번 지원서에는
          넣을 수 없습니다.
          {laterSeason && (
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => switchSeason(laterSeason.id)}
              >
                {laterSeason.season} 목표로 다시 계산하기
              </button>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h2 className="section-title">내 스펙 vs 합격자 스펙</h2>
          <span className="card-note">
            {plan.company.name} 공개 합격 후기 기준
          </span>
        </div>
        <table className="gap-table">
          <thead>
            <tr>
              <th style={{ width: "34%" }}>항목</th>
              <th style={{ width: "24%" }}>지금 나</th>
              <th style={{ width: "26%" }}>합격자 기준</th>
              <th style={{ width: "16%" }}>판정</th>
            </tr>
          </thead>
          <tbody>
            {plan.gaps.map((g) => (
              <tr key={g.label}>
                <td className="gap-name">{g.label}</td>
                <td>{g.mine}</td>
                <td className="gap-target">{g.target}</td>
                <td>
                  <span
                    className={g.met ? "badge badge-ok" : "badge badge-gold"}
                  >
                    {g.met ? "충족" : "보완 필요"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <div className="card-head">
          <h2 className="section-title">자격증 · 과제 체크리스트</h2>
          <div className="btn-row">
            {hidden.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={restoreHidden}
              >
                지운 과제 {hidden.length}개 되살리기
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setAdding((v) => !v)}
            >
              {adding ? "닫기" : "+ 과제 추가"}
            </button>
          </div>
        </div>

        {plan.ongoing.length > 0 && (
          <>
            <p className="eyebrow" style={{ marginBottom: 4 }}>
              학기 내내 관리
            </p>
            {plan.ongoing.map((t, i) => (
              <CheckRow
                key={t.id}
                task={t}
                index={i}
                done={done.includes(t.id)}
                onToggle={toggle}
                onRemove={removeTask}
              />
            ))}
          </>
        )}

        {plan.tasks.length > 0 && (
          <>
            <p
              className="eyebrow"
              style={{ margin: plan.ongoing.length > 0 ? "24px 0 4px" : "0 0 4px" }}
            >
              마감이 있는 과제
            </p>
            {plan.tasks.map((t, i) => (
              <CheckRow
                key={t.id}
                task={t}
                index={i}
                done={done.includes(t.id)}
                onToggle={toggle}
                onRemove={removeTask}
              />
            ))}
          </>
        )}

        {allTasks.length === 0 && (
          <p className="card-note">
            과제를 모두 지웠습니다. 위 버튼으로 되살리거나 새로 추가하세요.
          </p>
        )}

        {adding && (
          <div className="add-panel">
            <div className="add-grid">
              <label className="field" style={{ marginBottom: 0 }}>
                <span className="field-label">과제 이름</span>
                <input
                  type="text"
                  value={draftTitle}
                  placeholder="예: 현장실습 지원서 제출"
                  maxLength={60}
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
                  마감일<span className="field-hint">비우면 상시 과제</span>
                </span>
                <input
                  type="date"
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="btn"
                onClick={addTask}
                disabled={draftTitle.trim() === ""}
              >
                추가
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <h2 className="section-title">월별 계획표</h2>
          <span className="card-note">
            과제가 있는 달 {plan.months.length}개 · 총 {plan.tasks.length}개 과제
          </span>
        </div>
        {plan.months.length === 0 ? (
          <p className="card-note">마감이 있는 과제가 없습니다.</p>
        ) : (
          plan.months.map((m, i) => (
            <div
              key={m.key}
              className="month-row"
              style={{ animationDelay: `${0.04 * i}s` }}
            >
              <div>
                <div className="month-key">{m.label}</div>
                <div className="month-count">과제 {m.tasks.length}개</div>
              </div>
              <div>
                {m.tasks.map((t) => (
                  <div
                    key={t.id}
                    className={
                      done.includes(t.id) ? "plan-item is-done" : "plan-item"
                    }
                  >
                    <span className="plan-date">
                      {t.dueDate ? t.dueDate.slice(5).replace("-", "/") : ""}
                    </span>
                    <strong>{t.title}</strong>
                    <span className="badge">{t.kind}</span>
                    {t.tooLate && (
                      <span className="badge badge-late">시즌 초과</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="btn-row" style={{ marginTop: 26 }}>
        <Link href="/dday" className="btn">
          D-day 카운트다운 보기 →
        </Link>
        <Link href="/" className="btn btn-ghost">
          스펙 다시 입력
        </Link>
      </div>

      <p className="footnote">
        ※ 합격자 스펙과 시험 일정은 프로토타입용 예시 데이터입니다. 실제 원서
        접수일은 각 기업 채용 페이지와 큐넷에서 반드시 다시 확인하세요.
      </p>
    </main>
  );
}

function CheckRow({
  task,
  index,
  done,
  onToggle,
  onRemove,
}: {
  task: Task;
  index: number;
  done: boolean;
  onToggle: (id: string) => void;
  onRemove: (task: Task) => void;
}) {
  return (
    <div
      className={done ? "check-item done" : "check-item"}
      style={{ animationDelay: `${0.03 * index}s` }}
    >
      <button
        type="button"
        className="check-hit"
        aria-pressed={done}
        onClick={() => onToggle(task.id)}
      >
        <span className="check-box">✓</span>
        <span className="check-body">
          <span className="check-title">
            {task.title}
            <span
              className={
                task.priority === "필수" ? "badge badge-gold" : "badge"
              }
            >
              {task.priority}
            </span>
            <span className="badge">{task.kind}</span>
            {task.tooLate && <span className="badge badge-late">시즌 초과</span>}
          </span>
          <span className="check-detail">
            {task.detail}
            {task.dueDate && (
              <>
                {" · "}
                <strong>{formatDate(task.dueDate)}</strong> (D-
                {daysUntil(task.dueDate)})
              </>
            )}
            {task.applyStart && (
              <> · 원서 접수 시작 {task.applyStart.replaceAll("-", ".")}</>
            )}
          </span>
        </span>
      </button>
      <button
        type="button"
        className="icon-btn"
        aria-label={`${task.title} 삭제`}
        title="이 과제 삭제"
        onClick={() => onRemove(task)}
      >
        ×
      </button>
    </div>
  );
}
