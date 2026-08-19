/**
 * 시험 접수처 링크.
 *
 * AI 가 만든 URL 을 그대로 띄우면 존재하지 않는 주소나 엉뚱한 사이트로 보낼 수
 * 있습니다. 링크는 틀리면 없느니만 못하므로, 자주 나오는 시험은 여기에
 * 공식 접수처를 고정해 두고 이름으로 찾습니다.
 *
 * 여기서 못 찾으면 AI 가 준 URL 을 검증해서 쓰고, 그것도 없으면 검색 링크로
 * 보냅니다. 어느 경로인지 화면에 표시해 사용자가 판단할 수 있게 합니다.
 */

export type LinkKind = "공식" | "추정" | "검색";

export type ApplyLink = {
  url: string;
  label: string;
  kind: LinkKind;
};

type SiteEntry = {
  /** 접수처 이름 */
  label: string;
  url: string;
  /** 시험 이름에 이 중 하나가 들어가면 해당 접수처 */
  keywords: string[];
};

/**
 * 국가기술자격(기사·산업기사·기능사)은 전부 Q-Net 한 곳에서 접수하므로
 * 개별 자격증을 나열하지 않고 접미사로 잡습니다.
 */
const SITES: SiteEntry[] = [
  {
    label: "Q-Net (한국산업인력공단)",
    url: "https://www.q-net.or.kr",
    keywords: [
      "기사",
      "산업기사",
      "기능사",
      "기술사",
      "기능장",
      "정보처리",
      "산업안전",
      "화공",
      "전기",
      "에너지관리",
      "위험물",
      "사무자동화",
    ],
  },
  {
    label: "TOEIC 공식 접수",
    url: "https://exam.toeic.co.kr",
    keywords: ["toeic", "토익", "토익스피킹", "토스"],
  },
  {
    label: "OPIc 공식 접수",
    url: "https://www.opic.or.kr",
    keywords: ["opic", "오픽"],
  },
  {
    label: "TEPS 공식 접수",
    url: "https://www.teps.or.kr",
    keywords: ["teps", "텝스"],
  },
  {
    label: "한국사능력검정시험",
    url: "https://www.historyexam.go.kr",
    keywords: ["한국사"],
  },
  {
    label: "대한상공회의소 자격평가사업단",
    url: "https://license.korcham.net",
    keywords: ["컴퓨터활용능력", "컴활", "워드프로세서", "전산회계", "정보기술자격"],
  },
  {
    label: "데이터자격검정 (K-DATA)",
    url: "https://www.dataq.or.kr",
    keywords: ["sqld", "sqlp", "adsp", "adp", "데이터분석", "빅데이터분석기사"],
  },
  {
    label: "HSK 한국사무국",
    url: "https://www.hsk.or.kr",
    keywords: ["hsk", "중국어"],
  },
  {
    label: "JLPT 한국사무국",
    url: "https://www.jlpt.or.kr",
    keywords: ["jlpt", "일본어능력"],
  },
];

/** 이름 비교용 정규화 — 공백·괄호·급수 표기를 지웁니다 */
function norm(s: string): string {
  return s.replace(/[\s()（）·・\-_/]/g, "").toLowerCase();
}

/** 코드에 등록된 공식 접수처 찾기 */
function findOfficial(title: string): SiteEntry | null {
  const n = norm(title);
  for (const site of SITES) {
    if (site.keywords.some((k) => n.includes(norm(k)))) return site;
  }
  return null;
}

/**
 * AI 가 준 URL 을 받아들일지 판단합니다.
 * https 가 아니거나 형태가 이상하면 버립니다. 링크는 보수적으로 다룹니다.
 */
export function isSafeUrl(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.trim() === "") return false;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  // 사용자 정보가 붙은 주소(https://a@b)는 피싱에 쓰이는 형태입니다.
  if (u.username || u.password) return false;
  if (!u.hostname.includes(".")) return false;
  /*
   * 눈속임(호모그래프) 도메인 차단.
   * new URL() 은 호스트명을 퓨니코드로 바꿔 버리므로, 키릴 문자를 섞은
   * "q-nеt.or.kr" 같은 주소도 변환 후에는 전부 ASCII 가 되어 문자 검사만으로는
   * 걸러지지 않습니다. 퓨니코드 표식(xn--)을 직접 막습니다.
   * 국내 시험 접수처는 모두 ASCII 도메인이라 이 정책으로 잃는 것이 없습니다.
   */
  if (u.hostname.toLowerCase().includes("xn--")) return false;
  if (/[^\x20-\x7e]/.test(u.hostname)) return false;
  return true;
}

/**
 * 관문 하나에 대한 접수 링크를 정합니다.
 *   1) 코드에 등록된 공식 접수처
 *   2) AI 가 준 URL (검증 통과 시)
 *   3) 검색 링크
 */
export function resolveApplyLink(
  title: string,
  aiUrl?: string,
): ApplyLink | null {
  const official = findOfficial(title);
  if (official) {
    return { url: official.url, label: official.label, kind: "공식" };
  }

  if (isSafeUrl(aiUrl)) {
    let host = aiUrl;
    try {
      host = new URL(aiUrl).hostname.replace(/^www\./, "");
    } catch {
      /* isSafeUrl 을 통과했으므로 여기 오지 않습니다 */
    }
    return { url: aiUrl, label: host, kind: "추정" };
  }

  const q = encodeURIComponent(`${title} 원서접수`);
  return {
    url: `https://www.google.com/search?q=${q}`,
    label: "접수처 검색",
    kind: "검색",
  };
}

export const LINK_HINT: Record<LinkKind, string> = {
  공식: "공식 접수처",
  추정: "AI가 찾은 주소 — 열기 전에 확인하세요",
  검색: "접수처를 직접 찾아야 합니다",
};
