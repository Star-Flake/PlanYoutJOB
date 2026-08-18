import type { Metadata } from "next";
import "./globals.css";
import Nav from "./components/Nav";

export const metadata: Metadata = {
  title: "개인 맞춤형 취업 플래너",
  description:
    "목표 기업을 입력하면 채용 일정과 필요한 자격증을 조회해 나만의 취업 플래너를 만들어 줍니다.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>
        <Nav />
        <div className="shell">{children}</div>
      </body>
    </html>
  );
}
