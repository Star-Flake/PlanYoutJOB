/**
 * 서비스 계정 JSON 키 파일을 .env.local 에 넣어 줍니다.
 *
 *   node scripts/set-credentials.mjs "C:\\Users\\...\\내키.json"
 *
 * 손으로 붙여넣으면 private_key 안의 개행 때문에 거의 항상 깨집니다.
 * 그래서 base64 한 줄로 변환해 넣습니다. (app/lib/ai.ts 가 알아서 디코딩)
 *
 * 이 스크립트는 키 값을 화면에 찍지 않습니다.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const keyPath = process.argv[2];
if (!keyPath) {
  console.error("사용법: node scripts/set-credentials.mjs <서비스계정 JSON 경로>");
  process.exit(1);
}

if (!existsSync(keyPath)) {
  console.error(`파일을 찾을 수 없습니다: ${keyPath}`);
  process.exit(1);
}

const raw = readFileSync(keyPath, "utf8");

let creds;
try {
  creds = JSON.parse(raw);
} catch (e) {
  console.error("JSON 파싱 실패 — 올바른 서비스 계정 키 파일인지 확인하세요.");
  process.exit(1);
}

if (creds.type !== "service_account") {
  console.error(`type 이 service_account 가 아닙니다: ${creds.type}`);
  process.exit(1);
}
for (const field of ["project_id", "private_key", "client_email"]) {
  if (!creds[field]) {
    console.error(`필수 항목이 없습니다: ${field}`);
    process.exit(1);
  }
}

const b64 = Buffer.from(JSON.stringify(creds), "utf8").toString("base64");

const envPath = resolve(process.cwd(), ".env.local");
let env = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";

// 기존 값이 있으면 교체, 없으면 추가
const line = `GOOGLE_SERVICE_ACCOUNT_JSON=${b64}`;
if (/^GOOGLE_SERVICE_ACCOUNT_JSON=.*$/m.test(env)) {
  env = env.replace(/^GOOGLE_SERVICE_ACCOUNT_JSON=.*$/m, line);
} else {
  env += (env.endsWith("\n") ? "" : "\n") + line + "\n";
}

writeFileSync(envPath, env);

console.log("완료 — .env.local 에 자격증명을 넣었습니다.");
console.log(`  프로젝트  : ${creds.project_id}`);
console.log(`  서비스계정: ${creds.client_email}`);
console.log(`  길이      : ${b64.length}자 (base64)`);
console.log("");
console.log("다음:");
console.log("  1) .env.local 의 VERTEX_MODEL 을 실제 모델 ID 로 확인");
console.log("  2) npm run dev 재시작");
console.log("  3) Vercel 에도 같은 값을 넣으려면:");
console.log("       node scripts/set-credentials.mjs <경로> --print");

if (process.argv.includes("--print")) {
  console.log("");
  console.log("── Vercel 환경변수에 붙여넣을 값 ──");
  console.log(b64);
}
