"use client";

import { useEffect, useState } from "react";
import type { AiInsight } from "./ai";
import type { Profile } from "./planner";

export type InsightState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; insight: AiInsight }
  /** 키 미설정·호출 실패·제한 초과 — 화면은 규칙 기반 결과로 그대로 돕니다 */
  | { status: "off"; reason: string };

const REASON_TEXT: Record<string, string> = {
  "not-configured": "AI 분석이 아직 연결되지 않았습니다",
  "rate-limited": "요청이 많습니다. 잠시 후 다시 시도해 주세요",
  "ai-failed": "AI 분석을 불러오지 못했습니다",
  "unknown-company": "지원하지 않는 기업입니다",
};

export function reasonText(reason: string): string {
  return REASON_TEXT[reason] ?? "AI 분석을 사용할 수 없습니다";
}

/**
 * 서버 라우트에 분석을 요청합니다.
 * 실패해도 예외를 던지지 않습니다 — 로드맵과 점수는 이미 브라우저에서
 * 계산되어 있으므로, AI 가 없어도 화면은 완전합니다.
 */
export function useInsight(profile: Profile | null): InsightState {
  const [state, setState] = useState<InsightState>({ status: "idle" });

  useEffect(() => {
    if (!profile?.companyId) return;

    let alive = true;
    setState({ status: "loading" });

    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyId: profile.companyId,
        hiringId: profile.hiringId,
        major: profile.major,
        year: profile.year,
        gpa: profile.gpa,
        toeic: profile.toeic,
        opic: profile.opic,
        ownedCerts: profile.ownedCerts,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        if (data?.ok && data.insight) {
          setState({ status: "ready", insight: data.insight });
        } else {
          setState({ status: "off", reason: data?.reason ?? "ai-failed" });
        }
      })
      .catch(() => {
        if (alive) setState({ status: "off", reason: "ai-failed" });
      });

    return () => {
      alive = false;
    };
  }, [
    profile?.companyId,
    profile?.hiringId,
    profile?.major,
    profile?.year,
    profile?.gpa,
    profile?.toeic,
    profile?.opic,
    // 배열은 그대로 넣으면 매 렌더마다 새 참조라 무한 호출이 됩니다.
    profile?.ownedCerts.join(","),
  ]);

  return state;
}
