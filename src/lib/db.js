import { createClient } from "@libsql/client/web";

const URL = import.meta.env.VITE_TURSO_URL;
const TOKEN = import.meta.env.VITE_TURSO_TOKEN; // 쓰기 가능한 토큰 (사이트에 포함됨. 그래서 데이터는 암호화해서 저장)
export const configured = Boolean(URL && TOKEN);

const client = () => createClient({ url: URL, authToken: TOKEN });

// 테이블 하나(kv)에 행을 나눠 저장합니다.
//   k = 'auth'        : 비밀번호로 감싼 데이터 키
//   k = 'm:2026-12'   : 2026년 12월 데이터(인원, 날짜 선택, 공휴일, 확정안) - 암호화됨
export async function initDb() {
  await client().execute("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL, rev INTEGER NOT NULL)");
}

// 한 행 읽기. 없으면 null (테이블이 없으면 자동으로 만들고 null)
export async function getRow(k) {
  try {
    const r = await client().execute({ sql: "SELECT v, rev FROM kv WHERE k=?", args: [k] });
    const row = r.rows[0];
    return row ? { rev: Number(row.rev), raw: String(row.v) } : null;
  } catch (e) {
    if (/no such table/i.test(e.message || "")) { await initDb(); return null; }
    throw e;
  }
}

// 저장. rev가 0이면 새 행 만들기, 아니면 rev가 같을 때만 갱신(낙관적 잠금). 충돌이면 false
export async function saveRow(k, raw, rev) {
  const c = client();
  if (rev === 0) {
    const r = await c.execute({ sql: "INSERT OR IGNORE INTO kv(k,v,rev) VALUES(?,?,1)", args: [k, raw] });
    return r.rowsAffected === 1;
  }
  const r = await c.execute({ sql: "UPDATE kv SET v=?, rev=rev+1 WHERE k=? AND rev=?", args: [raw, k, rev] });
  return r.rowsAffected === 1;
}
