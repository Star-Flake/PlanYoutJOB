"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "내 스펙 입력" },
  { href: "/report", label: "분석 리포트" },
  { href: "/planner", label: "나만의 플래너" },
  { href: "/dday", label: "D-day" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          취업 플래너<span>.</span>
        </Link>
        <nav className="nav">
          {ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "active" : ""}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
