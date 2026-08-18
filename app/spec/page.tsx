"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CERTS, COMPANIES, MAJORS, OPIC_ORDER, OpicGrade } from "../lib/data";
import {
  EMPTY_PROFILE,
  Profile,
  daysUntil,
  formatDate,
} from "../lib/planner";
import { loadProfile, saveProfile } from "../lib/storage";
import { topicParticle } from "../lib/korean";

/** 어학은 점수/등급으로 따로 받으므로 칩 목록에서는 뺀다 */
const SELECTABLE_CERTS = CERTS.filter((c) => c.category !== "어학");

const YEARS = ["1학년", "2학년", "3학년", "4학년", "졸업예정", "졸업"];

/**
 * STEP 2 — 지금 스펙 입력.
 * 목표 기업은 STEP 1에서 이미 골랐으므로 여기서는 "나"에 대한 것만 받습니다.
 */
export default function SpecInputPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [mounted, setMounted] = useState(false);
  const [certDraft, setCertDraft] = useState("");

  useEffect(() => {
    const saved = loadProfile();
    if (saved) setProfile(saved);
    setMounted(true);
  }, []);

  const company = COMPANIES.find((c) => c.id === profile.companyId);
  const hiring = company?.hiring.find((h) => h.id === profile.hiringId);

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }

  function toggleCert(id: string) {
    setProfile((prev) => ({
      ...prev,
      ownedCerts: prev.ownedCerts.includes(id)
        ? prev.ownedCerts.filter((c) => c !== id)
        : [...prev.ownedCerts, id],
    }));
  }

  function addCustomCert() {
    const name = certDraft.trim();
    if (!name) return;
    // 목록에 이미 있는 자격증이면 그 칩을 켜주는 편이 정확하다.
    const known = SELECTABLE_CERTS.find((c) => c.name === name);
    if (known) {
      if (!profile.ownedCerts.includes(known.id)) toggleCert(known.id);
      setCertDraft("");
      return;
    }
    if (profile.customCerts.includes(name)) {
      setCertDraft("");
      return;
    }
    setProfile((prev) => ({
      ...prev,
      customCerts: [...prev.customCerts, name],
    }));
    setCertDraft("");
  }

  function removeCustomCert(name: string) {
    setProfile((prev) => ({
      ...prev,
      customCerts: prev.customCerts.filter((c) => c !== name),
    }));
  }

  const ready = profile.companyId !== "" && profile.major !== "";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    saveProfile(profile);
    router.push("/planner");
  }

  // STEP 1을 건너뛰고 바로 들어온 경우
  if (mounted && !company) {
    return (
      <main className="card empty">
        <p className="eyebrow">STEP 2 · 내 스펙</p>
        <p>
          목표 기업을 아직 고르지 않았습니다.
          <br />
          먼저 어디에 가고 싶은지 정해주세요.
        </p>
        <Link href="/" className="btn">
          기업 고르러 가기 →
        </Link>
      </main>
    );
  }

  const majorMatch =
    company && profile.major ? company.majors.includes(profile.major) : null;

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
        {company?.name} {company?.job} 기준으로 부족한 것을 찾아냅니다. 모르는
        칸은 비워 두어도 됩니다.
      </p>

      <form onSubmit={submit} style={{ marginTop: 26 }}>
        <div className="card">
          <div className="card-head">
            <h2 className="section-title">목표</h2>
            <Link href="/" className="card-note stat-link">
              기업 바꾸기
            </Link>
          </div>

          <div className="pick-top">
            <div>
              <div className="pick-name">{company?.name}</div>
              <div className="pick-job">{company?.job}</div>
            </div>
          </div>

          <label className="field" style={{ marginTop: 20, marginBottom: 0 }}>
            <span className="field-label">
              목표 채용 시즌
              <span className="field-hint">
                이 시즌 접수일을 기준으로 계획을 역산합니다
              </span>
            </span>
            <select
              value={profile.hiringId}
              onChange={(e) => update("hiringId", e.target.value)}
            >
              {company?.hiring.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.season} (접수 {h.applyStart.replaceAll("-", ".")} ~{" "}
                  {h.applyEnd.slice(5).replaceAll("-", ".")})
                </option>
              ))}
            </select>
          </label>

          {mounted && hiring && (
            <div className="notice">
              <strong>{hiring.season}</strong> 접수 시작까지{" "}
              <strong>{daysUntil(hiring.applyStart)}일</strong> 남았습니다 (
              {formatDate(hiring.applyStart)}).
            </div>
          )}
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
                placeholder="예: 공대생 김사자"
                onChange={(e) => update("nickname", e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">전공</span>
              <select
                value={profile.major}
                onChange={(e) => update("major", e.target.value)}
              >
                <option value="">전공을 선택하세요</option>
                {MAJORS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {majorMatch === false && company && (
            <div className="notice notice-warn" style={{ marginBottom: 20 }}>
              {company.name} {topicParticle(company.job)} 주로{" "}
              {company.majors.slice(0, 3).join(" · ")} 전공을 뽑습니다. 지원은
              가능하지만 직무 연관성을 자기소개서에서 직접 설명해야 합니다.
            </div>
          )}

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

          <label className="field">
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

          <div className="field">
            <span className="field-label">
              이미 보유한 자격증
              <span className="field-hint">
                선택한 것은 플래너에서 제외됩니다
              </span>
            </span>
            <div className="chips">
              {SELECTABLE_CERTS.map((cert) => {
                const on = profile.ownedCerts.includes(cert.id);
                return (
                  <label key={cert.id} className={on ? "chip on" : "chip"}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleCert(cert.id)}
                    />
                    <span className={on ? "chip-mark" : undefined}>
                      {on ? "✓" : "+"}
                    </span>
                    {cert.name}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <span className="field-label">
              기타 자격증 · 수상 · 어학
              <span className="field-hint">
                위 목록에 없는 것을 직접 적어 주세요
              </span>
            </span>
            <div className="inline-add">
              <input
                type="text"
                value={certDraft}
                placeholder="예: 위험물산업기사, HSK 5급, 캡스톤 경진대회 은상"
                maxLength={40}
                onChange={(e) => setCertDraft(e.target.value)}
                onKeyDown={(e) => {
                  // 폼 전체가 제출되는 것을 막고 항목만 추가한다.
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomCert();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={addCustomCert}
                disabled={certDraft.trim() === ""}
              >
                추가
              </button>
            </div>

            {profile.customCerts.length > 0 && (
              <div className="chips" style={{ marginTop: 12 }}>
                {profile.customCerts.map((name) => (
                  <span key={name} className="chip on">
                    <span className="chip-mark">✓</span>
                    {name}
                    <button
                      type="button"
                      className="chip-x"
                      aria-label={`${name} 삭제`}
                      onClick={() => removeCustomCert(name)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="sticky-cta">
          <button type="submit" className="btn" disabled={!ready}>
            내 플래너 만들기 →
          </button>
          <p className="sticky-cta-note">
            {ready ? "계획표와 D-day가 바로 만들어집니다" : "전공은 필수입니다"}
          </p>
        </div>
      </form>
    </main>
  );
}
