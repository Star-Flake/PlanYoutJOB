import { isSafeUrl, resolveApplyLink } from "../app/lib/examSites";

let pass = 0;
let fail = 0;

function check(label: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  ok ? pass++ : fail++;
  console.log(
    `${ok ? "✅" : "❌"} ${label}` +
      (ok ? "" : `\n     기대=${expected} 실제=${actual}`),
  );
}

console.log("── URL 검증 (위험한 주소를 걸러내는지) ──");
check("http 는 거부", isSafeUrl("http://q-net.or.kr"), false);
check("javascript: 는 거부", isSafeUrl("javascript:alert(1)"), false);
check("data: 는 거부", isSafeUrl("data:text/html,x"), false);
check(
  "사용자정보 포함 주소는 거부",
  isSafeUrl("https://q-net.or.kr@evil.example.com"),
  false,
);
check("유니코드 눈속임 도메인 거부", isSafeUrl("https://q-nеt.or.kr"), false);
check("점 없는 호스트 거부", isSafeUrl("https://localhost"), false);
check("빈 값 거부", isSafeUrl(""), false);
check("정상 https 허용", isSafeUrl("https://www.q-net.or.kr"), true);

console.log("\n── 공식 접수처 매칭 ──");
const cases: [string, string][] = [
  ["산업안전기사 취득", "https://www.q-net.or.kr"],
  ["정보처리기사 필기", "https://www.q-net.or.kr"],
  ["TOEIC 800점 달성", "https://exam.toeic.co.kr"],
  ["토익 850", "https://exam.toeic.co.kr"],
  ["OPIc IH 취득", "https://www.opic.or.kr"],
  ["오픽 IM2", "https://www.opic.or.kr"],
  ["한국사능력검정 2급", "https://www.historyexam.go.kr"],
  ["컴퓨터활용능력 1급", "https://license.korcham.net"],
  ["컴활 1급 취득", "https://license.korcham.net"],
  ["SQLD 취득", "https://www.dataq.or.kr"],
];
for (const [title, url] of cases) {
  const link = resolveApplyLink(title);
  check(`${title} → ${link?.label}`, link?.url, url);
}

console.log("\n── 폴백 동작 ──");
const unknown = resolveApplyLink("사내 직무적성 특강 이수");
check("모르는 시험은 검색 링크", unknown?.kind, "검색");

const withAi = resolveApplyLink(
  "무슨무슨 민간자격",
  "https://example-cert.or.kr/apply",
);
check("AI 주소가 안전하면 채택", withAi?.kind, "추정");
check("AI 주소 라벨은 도메인", withAi?.label, "example-cert.or.kr");

const withBadAi = resolveApplyLink("무슨무슨 민간자격", "http://evil.test");
check("AI 주소가 위험하면 검색으로", withBadAi?.kind, "검색");

const officialWins = resolveApplyLink("전기기사", "https://evil.example.com");
check("공식 매칭이 AI 주소보다 우선", officialWins?.url, "https://www.q-net.or.kr");

console.log(`\n결과: ${pass}건 통과, ${fail}건 실패`);
process.exit(fail === 0 ? 0 : 1);
