"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  EMPTY_PROFILE,
  LIMITS,
  OPIC_ORDER,
  OpicGrade,
  OwnedCert,
  Profile,
  YEARS,
  signatureOf,
} from "../lib/plan";
import { clearPlan, loadProfile, savePlan, saveProfile } from "../lib/storage";

/** 자격증 행에 붙일 고유 key — 이름이 같아도 행이 섞이지 않게 */
let seq = 0;
function newCert(name = ""): OwnedCert {
  seq += 1;
  return { key: `c${Date.now()}-${seq}`, name };
}

/**
 * STEP 2 — 스펙 직접 입력.
 * 목록에서 고르는 항목이 없습니다. 자격증은 행을 추가해 원하는 만큼 적습니다.
 */
export default function SpecPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = loadProfile();
    if (saved) {
      setProfile({
        ...saved,
        certs: saved.certs.length > 0 ? saved.certs : [newCert()],
      });
    }
    setMounted(true);
  }, []);

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }

  function setCert(key: string, name: string) {
    setProfile((prev) => ({
      ...prev,
      certs: prev.certs.map((c) => (c.key === key ? { ...c, name } : c)),
    }));
  }

  function addCert() {
    setProfile((prev) =>
      prev.certs.length >= LIMITS.maxCerts
        ? prev
        : { ...prev, certs: [...prev.certs, newCert()] },
    );
  }

  function removeCert(key: string) {
    setProfile((prev) => ({
      ...prev,
      certs: prev.certs.filter((c) => c.key !== key),
    }));
  }

  const ready =
    profile.companyName.trim() !== "" && profile.jobTitle.trim() !== "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;

    const cleaned: Profile = {
      ...profile,
      certs: profile.certs.filter((c) => c.name.trim() !== ""),
    };
    saveProfile(cleaned);
    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: cleaned.companyName,
          jobTitle: cleaned.jobTitle,
          targetSeason: cleaned.targetSeason,
          major: cleaned.major,
          year: cleaned.year,
          gpa: cleaned.gpa,
          toeic: cleaned.toeic,
          opic: cleaned.opic,
          certs: cleaned.certs.map((c) => c.name),
        }),
      });
      const data = await res.json();

      if (!data?.ok) {
        clearPlan();
        setError(messageFor(data?.reason));
        setBusy(false);
        return;
      }

      savePlan({
        plan: data.plan,
        createdAt: new Date().toISOString(),
        signature: signatureOf(cleaned),
      });
      router.push("/planner");
    } catch {
      setError("서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  if (mounted && !profile.companyName) {
    return (
      <main className="card empty">
        <p className="eyebrow">STEP 2 · 내 스펙</p>
        <p>
          목표 기업을 아직 적지 않았습니다.
          <br />
          먼저 어디에 가고 싶은지 알려주세요.
        </p>
        <Link href="/" className="btn">
          기업 적으러 가기 →
        </Link>
      </main>
    );
  }

  return (
    <main>
      <div className="steps" aria-hidden>
        <span className="step-dot on" />
        <span className="step-dot on" />
        <span className="step-dot" />
      </div>

      <p className="eyebrow">STEP 2 · 내 스펙</p>
      <h1 className="page-title">지금 어디까지 왔는지 알려주세요.</h1>
      <p className="page-sub">
        모르는 칸은 비워 두어도 됩니다. 적을수록 계획이 정확해집니다.
      </p>

      <form onSubmit={submit} style={{ marginTop: 26 }}>
        <div className="card">
          <div className="card-head">
            <h2 className="section-title">목표</h2>
            <Link href="/" className="card-note stat-link">
              기업 바꾸기
            </Link>
          </div>

          <label className="field">
            <span className="field-label">목표 기업</span>
            <input
              type="text"
              value={profile.companyName}
              maxLength={LIMITS.companyName}
              onChange={(e) => update("companyName", e.target.value)}
            />
          </label>

          <div className="grid-2">
            <label className="field">
              <span className="field-label">
                희망 직무<span className="field-hint">필수</span>
              </span>
              <input
                type="text"
                value={profile.jobTitle}
                maxLength={LIMITS.jobTitle}
                placeholder="예: 생산기술, 마케팅, 백엔드 개발"
                onChange={(e) => update("jobTitle", e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">
                목표 시기<span className="field-hint">비우면 AI가 추천</span>
              </span>
              <input
                type="text"
                value={profile.targetSeason}
                maxLength={LIMITS.targetSeason}
                placeholder="예: 2027년 상반기"
                onChange={(e) => update("targetSeason", e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2 className="section-title">지금 내 스펙</h2>
            <span className="card-note">모르는 칸은 비워 두면 0으로 봅니다</span>
          </div>

          <div className="grid-2">
            <label className="field">
              <span className="field-label">
                닉네임<span className="field-hint">플래너 제목에 들어갑니다</span>
              </span>
              <input
                type="text"
                value={profile.nickname}
                maxLength={LIMITS.nickname}
                placeholder="예: 공대생 김사자"
                onChange={(e) => update("nickname", e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">전공</span>
              <input
                type="text"
                value={profile.major}
                maxLength={LIMITS.major}
                placeholder="예: 기계공학과"
                onChange={(e) => update("major", e.target.value)}
              />
            </label>
          </div>

          <div className="grid-3">
            <label className="field">
              <span className="field-label">학년</span>
              <select
                value={profile.year}
                onChange={(e) => update("year", e.target.value)}
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                학점<span className="field-hint">4.5 만점</span>
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4.5"
                value={profile.gpa || ""}
                placeholder="3.42"
                onChange={(e) => update("gpa", Number(e.target.value))}
              />
            </label>

            <label className="field">
              <span className="field-label">
                TOEIC<span className="field-hint">없으면 비움</span>
              </span>
              <input
                type="number"
                step="5"
                min="0"
                max="990"
                value={profile.toeic || ""}
                placeholder="720"
                onChange={(e) => update("toeic", Number(e.target.value))}
              />
            </label>
          </div>

          <label className="field" style={{ marginBottom: 0 }}>
            <span className="field-label">OPIc 등급</span>
            <select
              value={profile.opic}
              onChange={(e) => update("opic", e.target.value as OpicGrade)}
            >
              {OPIC_ORDER.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* ── 자격증: 행을 추가해 원하는 만큼 ── */}
        <div className="card">
          <div className="card-head">
            <h2 className="section-title">보유 자격증 · 어학 · 수상</h2>
            <span className="card-note">
              {profile.certs.filter((c) => c.name.trim()).length} /{" "}
              {LIMITS.maxCerts}
            </span>
          </div>

          <div className="cert-rows">
            {profile.certs.map((cert, i) => (
              <div key={cert.key} className="cert-row">
                <span className="cert-num">{i + 1}</span>
                <input
                  type="text"
                  value={cert.name}
                  maxLength={LIMITS.certName}
                  placeholder="예: 산업안전기사, HSK 5급, 캡스톤 대상"
                  onChange={(e) => setCert(cert.key, e.target.value)}
                  onKeyDown={(e) => {
                    // 엔터로 폼이 제출되지 않고 행이 하나 늘어나게
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCert();
                    }
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${i + 1}번 행 삭제`}
                  onClick={() => removeCert(cert.key)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="btn-row" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={addCert}
              disabled={profile.certs.length >= LIMITS.maxCerts}
            >
              + 칸 추가
            </button>
          </div>
        </div>

        {error && <div className="notice notice-warn">{error}</div>}

        <div className="sticky-cta">
          <button type="submit" className="btn" disabled={!ready || busy}>
            {busy ? "AI가 계획을 짜는 중…" : "내 플래너 만들기 →"}
          </button>
          <p className="sticky-cta-note">
            {busy
              ? "검색 → 계획 → 검증 3단계라 1분 정도 걸립니다."
              : ready
                ? "웹 검색으로 채용 정보를 확인한 뒤 로드맵을 만듭니다"
                : "기업과 희망 직무는 필수입니다"}
          </p>
        </div>
      </form>
    </main>
  );
}

function messageFor(reason?: string): string {
  switch (reason) {
    case "not-configured":
      return "AI가 아직 연결되지 않았습니다. 관리자에게 문의해 주세요.";
    case "rate-limited":
      return "요청이 너무 많습니다. 1분 뒤에 다시 시도해 주세요.";
    case "no-company":
      return "목표 기업을 적어 주세요.";
    case "empty-plan":
      return "계획을 만들지 못했습니다. 기업명이나 직무를 조금 더 구체적으로 적어 보세요.";
    default:
      return "계획 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.";
  }
}
