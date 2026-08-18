"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CERTS, COMPANIES, MAJORS, OPIC_ORDER, OpicGrade } from "./lib/data";
import {
  EMPTY_PROFILE,
  Profile,
  daysUntil,
  formatDate,
  recommendHiringWindow,
} from "./lib/planner";
import { loadProfile, saveProfile } from "./lib/storage";
import { topicParticle } from "./lib/korean";

/** 어학은 점수/등급으로 따로 받으므로 칩 목록에서는 뺀다 */
const SELECTABLE_CERTS = CERTS.filter((c) => c.category !== "어학");

const YEARS = ["1학년", "2학년", "3학년", "4학년", "졸업예정", "졸업"];

export default function SpecInputPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [mounted, setMounted] = useState(false);
  const [certDraft, setCertDraft] = useState("");

  // 저장된 입력값이 있으면 불러와서 이어서 수정할 수 있게 한다.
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

  function pickCompany(id: string) {
    const next = COMPANIES.find((c) => c.id === id);
    setProfile((prev) => ({
      ...prev,
      companyId: id,
      // 기업을 바꾸면 목표 시즌도 권장값으로 다시 잡는다.
      hiringId: next ? recommendHiringWindow(next).id : "",
    }));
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
    // 입력 → 분석 리포트 → 계획표 순서로 흐릅니다 (기획서 6. 사용자 플로우).
    router.push("/report");
  }

  const majorMatch =
    company && profile.major ? company.majors.includes(profile.major) : null;

  return (
    <main>
      <p className="eyebrow">STEP 1 · 내 스펙 입력</p>
      <h1 className="page-title">
        목표 기업만 정하면,
        <br />
        남은 일정은 플래너가 계산합니다.
      </h1>
      <p className="page-sub">
        지금 스펙과 목표 기업 합격자 스펙을 비교해서 부족한 자격증·어학·학점을 찾고,
        시험 일정에 맞춰 월별 계획표와 D-day를 만들어 드립니다.
      </p>

      <form onSubmit={submit} style={{ marginTop: 32 }}>
        <div className="card">
          <div className="card-head">
            <h2 className="section-title">목표 설정</h2>
            <span className="card-note">가장 중요한 두 칸입니다</span>
          </div>

          <label className="field">
            <span className="field-label">목표 기업 · 직무</span>
            <select
              value={profile.companyId}
              onChange={(e) => pickCompany(e.target.value)}
            >
              <option value="">기업을 선택하세요</option>
              {COMPANIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.job}
                </option>
              ))}
            </select>
          </label>

          {company && (
            <>
              <label className="field">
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
                  {company.hiring.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.season} (접수 {h.applyStart.replaceAll("-", ".")} ~{" "}
                      {h.applyEnd.slice(5).replaceAll("-", ".")})
                    </option>
                  ))}
                </select>
              </label>

              {mounted && hiring && (
                <div className="notice">
                  <strong>{company.name}</strong> {company.job} · 합격자 평균 학점{" "}
                  {company.avgGpa.toFixed(2)} / TOEIC {company.avgToeic} / OPIc{" "}
                  {company.minOpic} 이상 · 필기전형 {company.aptitudeTest}
                  <br />
                  선택한 <strong>{hiring.season}</strong> 접수 시작까지{" "}
                  <strong>{daysUntil(hiring.applyStart)}일</strong> 남았습니다 (
                  {formatDate(hiring.applyStart)}).
                </div>
              )}
            </>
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

        <div className="btn-row" style={{ marginTop: 26 }}>
          <button type="submit" className="btn" disabled={!ready}>
            내 준비도 분석하기 →
          </button>
          {!ready && (
            <span className="card-note">목표 기업과 전공은 필수입니다</span>
          )}
        </div>
      </form>

      <p className="footnote">
        ※ 프로토타입 단계라 기업·자격증 일정은 내장된 예시 데이터를 사용합니다.
        실제 서비스에서는 채용 공고 API와 큐넷 시험 일정을 연동합니다.
      </p>
    </main>
  );
}
