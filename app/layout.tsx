import type { Metadata } from "next";
import { Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";
import "./globals.css";
import Nav from "./components/Nav";

/**
 * 타이포 두 축 (docs/디자인/01_디자인_시스템.md 3장)
 * - 본문·UI: Noto Sans KR
 * - 표제·숫자: Noto Serif KR — 에디토리얼 톤을 만드는 축
 */
/*
 * next/font 는 한글 폰트의 `korean` 서브셋을 인식하지 못합니다.
 * subsets 를 지정하면 라틴 글리프만 받아와 한글이 시스템 폰트로 떨어지므로,
 * subsets 없이 preload: false 로 두어 전체 유니코드 범위를 받아옵니다.
 */
/* Apple 사양의 무게 사다리는 300/400/600/700 — 500은 쓰지 않습니다 */
const sans = Noto_Sans_KR({
  weight: ["300", "400", "600", "700"],
  variable: "--font-sans",
  display: "swap",
  preload: false,
});

/* 세리프는 숫자(D-day·점수)에만 — 골드 톤을 지탱하는 유일한 장식 */
const serif = Noto_Serif_KR({
  weight: ["600", "700"],
  variable: "--font-serif",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Planyourjob — 목표 기업까지 가는 계획표",
  description:
    "가고 싶은 기업을 고르면 채용 요건과 비교해 부족한 것을 찾고, 시험 일정에 맞춘 월별 계획표와 D-day를 만들어 줍니다.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <Nav />
        <div className="shell">{children}</div>
      </body>
    </html>
  );
}
