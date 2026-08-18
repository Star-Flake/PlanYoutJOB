/**
 * 프로토타입용 목(mock) 데이터.
 *
 * 실제 서비스에서는 이 자리에 채용 공고 API / 큐넷 시험 일정 API가 들어갑니다.
 * 아이디어톤 단계에서는 인터넷·API키 없이도 데모가 깨지지 않도록 코드에 직접 넣어둡니다.
 * 숫자는 공개된 합격 후기·채용 공고를 참고한 "대표값"이며 공식 기준이 아닙니다.
 */

export type CertCategory = "전공자격증" | "어학" | "가점";

export type CertSchedule = {
  /** 회차 이름 (예: "2027년 1회 필기") */
  round: string;
  /** 접수 시작일 */
  applyStart: string;
  /** 시험일 */
  examDate: string;
};

export type Cert = {
  id: string;
  name: string;
  category: CertCategory;
  /** 권장 준비 기간(개월) — 계획표에서 학습 시작 시점을 역산할 때 씀 */
  prepMonths: number;
  /** 취득까지 필기+실기가 모두 필요한 자격증인지 */
  twoStage: boolean;
  schedules: CertSchedule[];
};

export type HiringWindow = {
  id: string;
  /** 예: "2027 상반기" */
  season: string;
  applyStart: string;
  applyEnd: string;
};

export type Company = {
  id: string;
  name: string;
  job: string;
  /** 관련 전공 (입력 화면에서 추천 근거로 씀) */
  majors: string[];
  /** 합격자 평균 학점 (4.5 만점) */
  avgGpa: number;
  /** 합격자 평균 토익 */
  avgToeic: number;
  /** 지원에 통용되는 최소 OPIc 등급 */
  minOpic: OpicGrade;
  /** 합격자 다수가 보유한 자격증 (최우선 과제) */
  coreCerts: string[];
  /** 있으면 유리한 자격증 */
  plusCerts: string[];
  /** 인적성/필기 전형 이름 */
  aptitudeTest: string;
  note: string;
  hiring: HiringWindow[];
};

export type OpicGrade = "없음" | "IL" | "IM1" | "IM2" | "IM3" | "IH" | "AL";

/** OPIc 등급 비교용 순서 */
export const OPIC_ORDER: OpicGrade[] = [
  "없음",
  "IL",
  "IM1",
  "IM2",
  "IM3",
  "IH",
  "AL",
];

export const MAJORS = [
  "화학공학과",
  "신소재공학과",
  "기계공학과",
  "전기공학과",
  "전자공학과",
  "산업공학과",
  "금속공학과",
  "환경공학과",
  "컴퓨터공학과",
];

// ─────────────────────────────────────────────────────────────
// 자격증 / 어학 시험 연간 일정
// ─────────────────────────────────────────────────────────────

export const CERTS: Cert[] = [
  {
    id: "toeic",
    name: "TOEIC",
    category: "어학",
    prepMonths: 3,
    twoStage: false,
    schedules: [
      { round: "2026년 8월 정기", applyStart: "2026-08-03", examDate: "2026-08-30" },
      { round: "2026년 9월 정기", applyStart: "2026-08-24", examDate: "2026-09-27" },
      { round: "2026년 10월 정기", applyStart: "2026-09-21", examDate: "2026-10-18" },
      { round: "2026년 11월 정기", applyStart: "2026-10-19", examDate: "2026-11-15" },
      { round: "2026년 12월 정기", applyStart: "2026-11-16", examDate: "2026-12-13" },
      { round: "2027년 1월 정기", applyStart: "2026-12-21", examDate: "2027-01-17" },
      { round: "2027년 2월 정기", applyStart: "2027-01-25", examDate: "2027-02-21" },
      { round: "2027년 3월 정기", applyStart: "2027-02-15", examDate: "2027-03-14" },
      { round: "2027년 4월 정기", applyStart: "2027-03-22", examDate: "2027-04-18" },
      { round: "2027년 5월 정기", applyStart: "2027-04-19", examDate: "2027-05-16" },
      { round: "2027년 6월 정기", applyStart: "2027-05-24", examDate: "2027-06-20" },
    ],
  },
  {
    id: "opic",
    name: "OPIc",
    category: "어학",
    prepMonths: 2,
    twoStage: false,
    schedules: [
      { round: "8월 3주 상시", applyStart: "2026-08-13", examDate: "2026-08-22" },
      { round: "9월 1주 상시", applyStart: "2026-08-27", examDate: "2026-09-05" },
      { round: "10월 2주 상시", applyStart: "2026-10-01", examDate: "2026-10-10" },
      { round: "11월 1주 상시", applyStart: "2026-10-29", examDate: "2026-11-07" },
      { round: "12월 1주 상시", applyStart: "2026-11-26", examDate: "2026-12-05" },
      { round: "1월 3주 상시", applyStart: "2027-01-07", examDate: "2027-01-16" },
      { round: "2월 2주 상시", applyStart: "2027-02-04", examDate: "2027-02-13" },
      { round: "3월 2주 상시", applyStart: "2027-03-04", examDate: "2027-03-13" },
      { round: "5월 2주 상시", applyStart: "2027-05-06", examDate: "2027-05-15" },
      { round: "7월 2주 상시", applyStart: "2027-07-01", examDate: "2027-07-10" },
    ],
  },
  {
    id: "chem-eng",
    name: "화공기사",
    category: "전공자격증",
    prepMonths: 5,
    twoStage: true,
    schedules: [
      { round: "2026년 3회 실기", applyStart: "2026-09-14", examDate: "2026-10-17" },
      { round: "2027년 1회 필기", applyStart: "2027-01-25", examDate: "2027-03-06" },
      { round: "2027년 1회 실기", applyStart: "2027-04-19", examDate: "2027-05-15" },
      { round: "2027년 2회 필기", applyStart: "2027-03-22", examDate: "2027-05-08" },
      { round: "2027년 2회 실기", applyStart: "2027-06-14", examDate: "2027-07-24" },
    ],
  },
  {
    id: "safety",
    name: "산업안전기사",
    category: "전공자격증",
    prepMonths: 4,
    twoStage: true,
    schedules: [
      { round: "2026년 3회 실기", applyStart: "2026-09-14", examDate: "2026-10-24" },
      { round: "2027년 1회 필기", applyStart: "2027-01-25", examDate: "2027-03-06" },
      { round: "2027년 1회 실기", applyStart: "2027-04-19", examDate: "2027-05-22" },
      { round: "2027년 2회 필기", applyStart: "2027-03-22", examDate: "2027-05-08" },
      { round: "2027년 2회 실기", applyStart: "2027-06-14", examDate: "2027-07-25" },
    ],
  },
  {
    id: "electric",
    name: "전기기사",
    category: "전공자격증",
    prepMonths: 6,
    twoStage: true,
    schedules: [
      { round: "2027년 1회 필기", applyStart: "2027-01-25", examDate: "2027-03-07" },
      { round: "2027년 1회 실기", applyStart: "2027-04-19", examDate: "2027-05-23" },
      { round: "2027년 2회 필기", applyStart: "2027-03-22", examDate: "2027-05-09" },
      { round: "2027년 2회 실기", applyStart: "2027-06-14", examDate: "2027-07-26" },
    ],
  },
  {
    id: "energy",
    name: "에너지관리기사",
    category: "전공자격증",
    prepMonths: 4,
    twoStage: true,
    schedules: [
      { round: "2027년 1회 필기", applyStart: "2027-01-25", examDate: "2027-03-06" },
      { round: "2027년 1회 실기", applyStart: "2027-04-19", examDate: "2027-05-16" },
      { round: "2027년 2회 필기", applyStart: "2027-03-22", examDate: "2027-05-08" },
      { round: "2027년 2회 실기", applyStart: "2027-06-14", examDate: "2027-07-18" },
    ],
  },
  {
    id: "info-proc",
    name: "정보처리기사",
    category: "전공자격증",
    prepMonths: 3,
    twoStage: true,
    schedules: [
      { round: "2026년 3회 실기", applyStart: "2026-09-07", examDate: "2026-10-10" },
      { round: "2027년 1회 필기", applyStart: "2027-01-18", examDate: "2027-02-27" },
      { round: "2027년 1회 실기", applyStart: "2027-04-12", examDate: "2027-05-08" },
    ],
  },
  {
    id: "six-sigma",
    name: "6시그마 GB",
    category: "가점",
    prepMonths: 2,
    twoStage: false,
    schedules: [
      { round: "2026년 하반기 정기", applyStart: "2026-10-05", examDate: "2026-11-14" },
      { round: "2027년 상반기 정기", applyStart: "2027-04-05", examDate: "2027-05-15" },
    ],
  },
  {
    id: "korean-history",
    name: "한국사능력검정 심화",
    category: "가점",
    prepMonths: 2,
    twoStage: false,
    schedules: [
      { round: "제73회", applyStart: "2026-09-14", examDate: "2026-10-24" },
      { round: "제74회", applyStart: "2026-12-28", examDate: "2027-02-06" },
      { round: "제75회", applyStart: "2027-03-01", examDate: "2027-04-10" },
      { round: "제76회", applyStart: "2027-04-19", examDate: "2027-05-29" },
    ],
  },
];

export function getCert(id: string): Cert | undefined {
  return CERTS.find((c) => c.id === id);
}

// ─────────────────────────────────────────────────────────────
// 목표 기업 / 직무별 합격자 스펙
// ─────────────────────────────────────────────────────────────

export const COMPANIES: Company[] = [
  {
    id: "samsung-ds",
    name: "삼성전자 DS부문",
    job: "설비기술 / 공정기술",
    majors: ["전자공학과", "전기공학과", "화학공학과", "신소재공학과", "기계공학과"],
    avgGpa: 3.6,
    avgToeic: 800,
    minOpic: "IM2",
    coreCerts: ["six-sigma"],
    plusCerts: ["info-proc", "safety"],
    aptitudeTest: "GSAT",
    note: "서류보다 GSAT 통과가 실질적인 관문입니다. 어학은 OPIc IM2 이상 제출이 사실상 기본입니다.",
    hiring: [
      { id: "samsung-ds-26h2", season: "2026 하반기", applyStart: "2026-09-01", applyEnd: "2026-09-14" },
      { id: "samsung-ds-27h1", season: "2027 상반기", applyStart: "2027-03-02", applyEnd: "2027-03-16" },
      { id: "samsung-ds-27h2", season: "2027 하반기", applyStart: "2027-09-01", applyEnd: "2027-09-13" },
    ],
  },
  {
    id: "sk-hynix",
    name: "SK하이닉스",
    job: "공정개발 / 소재개발",
    majors: ["화학공학과", "신소재공학과", "전자공학과", "금속공학과"],
    avgGpa: 3.5,
    avgToeic: 780,
    minOpic: "IM2",
    coreCerts: ["chem-eng"],
    plusCerts: ["six-sigma"],
    aptitudeTest: "SKCT",
    note: "직무 에세이 비중이 큽니다. 전공 프로젝트 1건을 정량 성과로 정리해두는 것이 핵심입니다.",
    hiring: [
      { id: "sk-hynix-26h2", season: "2026 하반기", applyStart: "2026-09-07", applyEnd: "2026-09-21" },
      { id: "sk-hynix-27h1", season: "2027 상반기", applyStart: "2027-03-08", applyEnd: "2027-03-22" },
      { id: "sk-hynix-27h2", season: "2027 하반기", applyStart: "2027-09-06", applyEnd: "2027-09-20" },
    ],
  },
  {
    id: "lg-chem",
    name: "LG화학",
    job: "생산기술 / 공정운전",
    majors: ["화학공학과", "환경공학과", "기계공학과"],
    avgGpa: 3.4,
    avgToeic: 750,
    minOpic: "IM3",
    coreCerts: ["chem-eng", "safety"],
    plusCerts: ["energy"],
    aptitudeTest: "LG Way Fit Test",
    note: "화공기사 보유자가 서류에서 가장 크게 유리해지는 직무군입니다.",
    hiring: [
      { id: "lg-chem-26h2", season: "2026 하반기", applyStart: "2026-09-01", applyEnd: "2026-09-15" },
      { id: "lg-chem-27h1", season: "2027 상반기", applyStart: "2027-03-01", applyEnd: "2027-03-15" },
      { id: "lg-chem-27h2", season: "2027 하반기", applyStart: "2027-08-30", applyEnd: "2027-09-13" },
    ],
  },
  {
    id: "hyundai-motor",
    name: "현대자동차",
    job: "생산기술 / 품질",
    majors: ["기계공학과", "전자공학과", "산업공학과", "금속공학과"],
    avgGpa: 3.4,
    avgToeic: 780,
    minOpic: "IM2",
    coreCerts: ["safety"],
    plusCerts: ["six-sigma", "info-proc"],
    aptitudeTest: "HMAT",
    note: "상시채용 비중이 높아 정기 공고 외에 직무별 공고를 주기적으로 확인해야 합니다.",
    hiring: [
      { id: "hyundai-26h2", season: "2026 하반기", applyStart: "2026-09-14", applyEnd: "2026-09-28" },
      { id: "hyundai-27h1", season: "2027 상반기", applyStart: "2027-03-15", applyEnd: "2027-03-29" },
      { id: "hyundai-27h2", season: "2027 하반기", applyStart: "2027-09-13", applyEnd: "2027-09-27" },
    ],
  },
  {
    id: "posco",
    name: "포스코",
    job: "설비 / 공정 엔지니어",
    majors: ["금속공학과", "신소재공학과", "기계공학과", "전기공학과"],
    avgGpa: 3.3,
    avgToeic: 730,
    minOpic: "IM2",
    coreCerts: ["energy", "safety"],
    plusCerts: ["korean-history"],
    aptitudeTest: "PAT",
    note: "PAT 필기 비중이 높고 한국사 가점이 있는 편입니다. 지방 이공계 채용 규모가 큰 편입니다.",
    hiring: [
      { id: "posco-26h2", season: "2026 하반기", applyStart: "2026-09-07", applyEnd: "2026-09-18" },
      { id: "posco-27h1", season: "2027 상반기", applyStart: "2027-03-08", applyEnd: "2027-03-19" },
      { id: "posco-27h2", season: "2027 하반기", applyStart: "2027-09-06", applyEnd: "2027-09-17" },
    ],
  },
  {
    id: "lg-energy",
    name: "LG에너지솔루션",
    job: "전지 공정 / 품질",
    majors: ["화학공학과", "신소재공학과", "전기공학과"],
    avgGpa: 3.5,
    avgToeic: 780,
    minOpic: "IM2",
    coreCerts: ["chem-eng"],
    plusCerts: ["six-sigma", "safety"],
    aptitudeTest: "LG Way Fit Test",
    note: "전지 공정 관련 전공 과목 이수 내역을 이력서에 명시하는 것이 유리합니다.",
    hiring: [
      { id: "lg-energy-26h2", season: "2026 하반기", applyStart: "2026-09-01", applyEnd: "2026-09-15" },
      { id: "lg-energy-27h1", season: "2027 상반기", applyStart: "2027-03-01", applyEnd: "2027-03-15" },
      { id: "lg-energy-27h2", season: "2027 하반기", applyStart: "2027-08-30", applyEnd: "2027-09-13" },
    ],
  },
  {
    id: "khnp",
    name: "한국수력원자력",
    job: "기계 / 전기 직군",
    majors: ["기계공학과", "전기공학과", "화학공학과", "환경공학과"],
    avgGpa: 3.4,
    avgToeic: 800,
    minOpic: "IM2",
    coreCerts: ["electric", "energy"],
    plusCerts: ["korean-history", "safety"],
    aptitudeTest: "NCS 직업기초능력",
    note: "가점 항목(자격증·한국사·어학)이 공고에 배점으로 명시되는 공기업입니다. 자격증 유무가 점수로 직결됩니다.",
    hiring: [
      { id: "khnp-26h2", season: "2026 하반기", applyStart: "2026-09-21", applyEnd: "2026-10-05" },
      { id: "khnp-27h1", season: "2027 상반기", applyStart: "2027-03-22", applyEnd: "2027-04-05" },
      { id: "khnp-27h2", season: "2027 하반기", applyStart: "2027-09-20", applyEnd: "2027-10-04" },
    ],
  },
];

export function getCompany(id: string): Company | undefined {
  return COMPANIES.find((c) => c.id === id);
}
