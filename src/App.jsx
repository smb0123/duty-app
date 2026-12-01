import { useEffect, useRef, useState } from "react";
import People from "./components/People.jsx";
import Input from "./components/Input.jsx";
import Result from "./components/Result.jsx";
import Confirmed from "./components/Confirmed.jsx";
import { EMPTY, ymF } from "./lib/schedule.js";
import { configured, getRow, saveRow } from "./lib/db.js";
import { newDataKey, newSalt, wrapDataKey, unwrapDataKey, encryptJson, decryptJson } from "./lib/crypto.js";

const PW_KEY = "duty_pw"; // 탭을 닫으면 사라지는 sessionStorage (새로고침 시 재입력 방지)
const MIN_PW = 4;
const mkey = (c) => "m:" + ymF(c.y, c.m); // 월별 저장 키 (예: m:2026-12)
const newId = () => "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const normalize = (o) => {
  const v = { ...EMPTY, ...(o || {}) };
  if (!Array.isArray(v.people)) v.people = [];
  if (!v.prefs || Array.isArray(v.prefs)) v.prefs = {};
  if (!Array.isArray(v.hol)) v.hol = null;
  return v;
};

export default function App() {
  const now = new Date();
  const [S, setS] = useState(EMPTY); // 현재 보고 있는 달의 데이터
  const [cur, setCur] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [tab, setTab] = useState("people");
  const [sel, setSel] = useState(null);
  const [holMode, setHolMode] = useState(false);
  const [res, setRes] = useState(null);
  const [mode, setMode] = useState(configured ? "load" : "cfg"); // 연결 상태: load | ok | err | cfg
  const [phase, setPhase] = useState("load"); // 화면 상태: load | setup | locked | open
  const [monthLoading, setMonthLoading] = useState(false);
  const [msg, setMsg] = useState(""), [errMsg, setErrMsg] = useState("");
  const [pwIn, setPwIn] = useState(""), [pw2, setPw2] = useState(""), [pwErr, setPwErr] = useState("");
  const [apw, setApw] = useState(""), [apw2, setApw2] = useState(""); // 관리자 비밀번호 입력
  const [role, setRole] = useState("user"), [hasAdmin, setHasAdmin] = useState(true);
  const [chg, setChg] = useState(false), [oldPw, setOldPw] = useState(""), [target, setTarget] = useState("user");

  const curRef = useRef(cur), sRef = useRef(S), rev = useRef(0), loadedKey = useRef("");
  const dkRef = useRef(null), pwRef = useRef(""), authRev = useRef(-1), authRaw = useRef("");
  const adminRev = useRef(0), adminRaw = useRef(null), phaseRef = useRef("load");
  const timer = useRef(0), dirty = useRef(false), busy = useRef(false), toastT = useRef(0);
  curRef.current = cur; phaseRef.current = phase;
  const ro = mode !== "ok" || phase !== "open" || monthLoading;

  const toast = (t) => { setMsg(t); clearTimeout(toastT.current); toastT.current = setTimeout(() => setMsg(""), 2800); };
  const apply = (o) => { const v = normalize(o); sRef.current = v; setS(v); setRes(null); };

  const lockOut = () => {
    dkRef.current = null; pwRef.current = ""; sessionStorage.removeItem(PW_KEY);
    loadedKey.current = ""; apply(EMPTY); setPhase("locked");
  };

  // 입력한 비밀번호가 입장 비밀번호인지 관리자 비밀번호인지 확인해 데이터 키를 꺼냄 (둘 다 아니면 null)
  const openKey = async (pw) => {
    try { return { dk: await unwrapDataKey(authRaw.current, pw), role: "user" }; } catch { /* 다음 시도 */ }
    if (adminRaw.current) { try { return { dk: await unwrapDataKey(adminRaw.current, pw), role: "admin" }; } catch { /* 실패 */ } }
    return null;
  };

  // 서버 → 화면 (비밀번호 행 확인 후 현재 달 데이터 읽기). 폴링(auto) 중 수정/저장 중이면 덮어쓰지 않음
  const load = async (auto) => {
    if (!configured || (auto && (busy.current || dirty.current))) return;
    try {
      const a = await getRow("auth"), ad = await getRow("admin");
      setMode("ok");
      if (!a) { dkRef.current = null; authRev.current = 0; setPhase("setup"); return; }
      const adRev = ad ? ad.rev : 0;
      if (a.rev !== authRev.current || adRev !== adminRev.current || !dkRef.current) {
        authRev.current = a.rev; authRaw.current = a.raw;
        adminRev.current = adRev; adminRaw.current = ad ? ad.raw : null; setHasAdmin(Boolean(ad));
        const pw = pwRef.current || sessionStorage.getItem(PW_KEY);
        if (!pw) { setPhase("locked"); return; }
        const o = await openKey(pw);
        if (!o) { if (phaseRef.current === "open") toast("비밀번호가 변경되어 다시 입력해야 해요"); lockOut(); return; }
        dkRef.current = o.dk; pwRef.current = pw; sessionStorage.setItem(PW_KEY, pw); setRole(o.role);
      }
      const key = mkey(curRef.current), row = await getRow(key), r = row ? row.rev : 0;
      if (loadedKey.current !== key || r !== rev.current) {
        const data = row ? await decryptJson(dkRef.current, row.raw) : EMPTY;
        if (key !== mkey(curRef.current)) return; // 읽는 사이 달이 바뀐 경우
        loadedKey.current = key; rev.current = r; apply(data);
      }
      setPhase("open"); setMonthLoading(false);
    } catch (e) { console.error(e); setErrMsg(String((e && e.message) || e)); setMode("err"); setMonthLoading(false); }
  };

  useEffect(() => {
    load(false);
    const id = setInterval(() => document.visibilityState === "visible" && load(true), 10000);
    return () => clearInterval(id);
  }, []);

  const save = async () => {
    busy.current = true;
    try {
      const key = loadedKey.current;
      const raw = await encryptJson(dkRef.current, sRef.current);
      if (await saveRow(key, raw, rev.current)) { rev.current += 1; dirty.current = false; }
      else {
        dirty.current = false; busy.current = false; loadedKey.current = "";
        toast("다른 사람이 먼저 수정해 최신 내용을 불러왔어요");
        await load(false); return;
      }
    } catch (e) { toast("저장하지 못했어요. 연결을 확인해 주세요"); }
    busy.current = false;
  };

  // 화면 수정 → 400ms 뒤 현재 달 데이터를 암호화해서 저장
  const upd = (fn) => {
    if (ro) { toast("아직 연결되지 않았어요"); return; }
    const n = JSON.parse(JSON.stringify(sRef.current));
    fn(n);
    sRef.current = n; setS(n); setRes(null); dirty.current = true;
    clearTimeout(timer.current); timer.current = setTimeout(save, 400);
  };

  // 달 이동: 저장 안 된 수정이 있으면 먼저 저장한 뒤 이동
  const go = async (k) => {
    if (monthLoading) return;
    if (dirty.current) { clearTimeout(timer.current); await save(); }
    let m = cur.m + k, y = cur.y;
    if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
    const c = { y, m };
    curRef.current = c; setCur(c); setRes(null); setMonthLoading(true); apply(EMPTY);
    await load(false);
  };

  // 지난달 인원 불러오기 (이름이 같은 사람은 건너뜀, 날짜 선택은 가져오지 않음)
  const importPrev = async () => {
    if (ro) return;
    const pm = new Date(cur.y, cur.m - 1, 1), key = "m:" + ymF(pm.getFullYear(), pm.getMonth());
    try {
      const row = await getRow(key);
      if (!row) { toast("지난달 데이터가 없어요"); return; }
      const prev = normalize(await decryptJson(dkRef.current, row.raw));
      const have = new Set(sRef.current.people.map((p) => p.name));
      const add = prev.people.filter((p) => !have.has(p.name));
      if (!add.length) { toast(prev.people.length ? "이미 모두 들어 있어요" : "지난달에 등록된 인원이 없어요"); return; }
      upd((n) => { add.forEach((p) => n.people.push({ id: newId(), name: p.name })); });
      toast(`${pm.getMonth() + 1}월 인원 ${add.length}명을 불러왔어요`);
    } catch { toast("지난달 데이터를 불러오지 못했어요"); }
  };

  const unlock = async () => {
    setPwErr("");
    const o = await openKey(pwIn);
    if (!o) { setPwErr("비밀번호가 맞지 않아요."); return; }
    dkRef.current = o.dk; pwRef.current = pwIn; sessionStorage.setItem(PW_KEY, pwIn); setRole(o.role); setPwIn("");
    setMonthLoading(true); await load(false);
  };

  const okNew = (p, p2) => {
    if (p.length < MIN_PW) { setPwErr(`비밀번호는 ${MIN_PW}자 이상으로 정해 주세요.`); return false; }
    if (p !== p2) { setPwErr("비밀번호가 서로 달라요."); return false; }
    setPwErr(""); return true;
  };

  // 처음 설정: 입장 비밀번호 + 관리자 비밀번호 (서로 달라야 함)
  const setup = async () => {
    if (!okNew(pwIn, pw2) || !okNew(apw, apw2)) return;
    if (pwIn === apw) { setPwErr("입장 비밀번호와 관리자 비밀번호는 서로 달라야 해요."); return; }
    try {
      const dk = await newDataKey();
      const ra = await wrapDataKey(dk, pwIn, newSalt()), rb = await wrapDataKey(dk, apw, newSalt());
      if (!(await saveRow("auth", ra, 0)) || !(await saveRow("admin", rb, 0))) { toast("다른 곳에서 먼저 설정됐어요"); await load(false); return; }
      dkRef.current = dk; pwRef.current = apw; sessionStorage.setItem(PW_KEY, apw); setRole("admin");
      authRev.current = 1; authRaw.current = ra; adminRev.current = 1; adminRaw.current = rb; setHasAdmin(true); loadedKey.current = "";
      setPwIn(""); setPw2(""); setApw(""); setApw2(""); setMonthLoading(true); await load(false); toast("비밀번호가 설정됐어요. 지금 관리자로 들어와 있어요");
    } catch { setPwErr("저장하지 못했어요. 연결을 확인해 주세요."); }
  };

  // 관리자 비밀번호가 아직 없는 기존 사이트: 입장한 사람이 관리자 비밀번호를 정함
  const setAdmin = async () => {
    if (!okNew(apw, apw2)) return;
    if (apw === pwRef.current) { setPwErr("입장 비밀번호와 관리자 비밀번호는 서로 달라야 해요."); return; }
    try {
      const rb = await wrapDataKey(dkRef.current, apw, newSalt());
      if (!(await saveRow("admin", rb, 0))) { toast("다른 곳에서 먼저 설정됐어요"); await load(false); return; }
      adminRev.current = 1; adminRaw.current = rb; setHasAdmin(true); setRole("admin");
      pwRef.current = apw; sessionStorage.setItem(PW_KEY, apw); setApw(""); setApw2(""); toast("관리자 비밀번호가 설정됐어요");
    } catch { setPwErr("저장하지 못했어요. 연결을 확인해 주세요."); }
  };

  // 관리자만: 입장 비밀번호 또는 관리자 비밀번호 변경 (데이터 키를 새 비밀번호로 다시 감싸기만 함)
  const change = async () => {
    if (role !== "admin") return;
    if (oldPw !== pwRef.current) { setPwErr("현재 관리자 비밀번호가 맞지 않아요."); return; }
    if (!okNew(pwIn, pw2)) return;
    try {
      const raw = await wrapDataKey(dkRef.current, pwIn, newSalt());
      if (target === "user") {
        if (pwIn === pwRef.current) { setPwErr("입장 비밀번호와 관리자 비밀번호는 서로 달라야 해요."); return; }
        if (!(await saveRow("auth", raw, authRev.current))) { toast("다른 곳에서 먼저 변경됐어요. 다시 시도해 주세요"); await load(false); return; }
        authRev.current += 1; authRaw.current = raw;
      } else {
        try { await unwrapDataKey(authRaw.current, pwIn); setPwErr("입장 비밀번호와 관리자 비밀번호는 서로 달라야 해요."); return; } catch { /* 다르면 정상 */ }
        if (!(await saveRow("admin", raw, adminRev.current))) { toast("다른 곳에서 먼저 변경됐어요. 다시 시도해 주세요"); await load(false); return; }
        adminRev.current += 1; adminRaw.current = raw; pwRef.current = pwIn; sessionStorage.setItem(PW_KEY, pwIn);
      }
      setChg(false); setOldPw(""); setPwIn(""); setPw2("");
      toast(target === "user" ? "입장 비밀번호가 변경됐어요. 다른 사람은 새 비밀번호로 다시 들어와야 해요" : "관리자 비밀번호가 변경됐어요");
    } catch { setPwErr("저장하지 못했어요. 연결을 확인해 주세요."); }
  };

  const common = { S, cur, upd, ro };
  const onEnter = (fn) => (e) => e.key === "Enter" && fn();
  const TABS = [["people", "① 인원"], ["input", "② 날짜 입력"], ["result", "③ 시나리오"], ["confirmed", "④ 확정표"]];
  return (
    <div className="wrap">
      <header className="hero">
        <div className="hero-ic">📅</div>
        <div>
          <h1>근무 일정 시나리오</h1>
          <p>토요일·공휴일 근무와 새벽근무를 자동으로 배정해요</p>
        </div>
      </header>
      {mode === "cfg" && <div className="warn">환경변수 VITE_TURSO_URL, VITE_TURSO_TOKEN이 설정되지 않았어요. README를 확인해 주세요.</div>}
      {mode === "err" && (
        <div className="warn">
          Turso에 연결하지 못했어요. URL과 토큰을 확인해 주세요.
          <div style={{ fontSize: 12, marginTop: 6, wordBreak: "break-all" }}>
            사용 중인 URL: {import.meta.env.VITE_TURSO_URL || "(없음)"}<br />상세 오류: {errMsg || "(없음)"}
          </div>
        </div>
      )}

      {phase === "load" && mode !== "cfg" && mode !== "err" && <div className="card mut">불러오는 중…</div>}

      {phase === "setup" && (
        <div className="card gate">
          <div className="gate-ic">🔑</div>
          <h3>비밀번호 설정</h3>
          <div className="mut">처음 접속하셨네요. 비밀번호를 2개 정해 주세요. <b>입장 비밀번호</b>는 팀원에게 알려주는 비밀번호이고, <b>관리자 비밀번호</b>는 비밀번호 변경 권한이 있는 본인만 아는 비밀번호예요. 둘 다 잊으면 데이터를 복구할 수 없어요.</div>
          <div className="row"><input type="password" placeholder={`입장 비밀번호 (${MIN_PW}자 이상)`} value={pwIn} onChange={(e) => setPwIn(e.target.value)} /></div>
          <div className="row"><input type="password" placeholder="입장 비밀번호 확인" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
          <div className="row"><input type="password" placeholder={`관리자 비밀번호 (${MIN_PW}자 이상, 입장과 다르게)`} value={apw} onChange={(e) => setApw(e.target.value)} /></div>
          <div className="row"><input type="password" placeholder="관리자 비밀번호 확인" value={apw2} onChange={(e) => setApw2(e.target.value)} onKeyDown={onEnter(setup)} /><button className="p" onClick={setup}>설정</button></div>
          {pwErr && <div className="warn">{pwErr}</div>}
        </div>
      )}

      {phase === "locked" && (
        <div className="card gate">
          <div className="gate-ic">🔐</div>
          <h3>비밀번호를 입력하세요</h3>
          <div className="mut">팀원에게 받은 비밀번호로 입장해 주세요.</div>
          <div className="row"><input type="password" autoFocus placeholder="비밀번호" value={pwIn} onChange={(e) => setPwIn(e.target.value)} onKeyDown={onEnter(unlock)} /><button className="p" onClick={unlock}>입장</button></div>
          {pwErr && <div className="warn">{pwErr}</div>}
        </div>
      )}

      {phase === "open" && (
        <>
          <div className="bar">
            <button disabled={monthLoading} onClick={() => go(-1)}>◀</button>
            <div className="t">{cur.y}년 {cur.m + 1}월{S.confirmed ? " ✅" : ""}</div>
            <button disabled={monthLoading} onClick={() => go(1)}>▶</button>
            <span style={{ flex: 1 }} />
            {role === "admin" && <button onClick={() => { setChg(!chg); setPwErr(""); setPwIn(""); setPw2(""); setOldPw(""); }}>🔑 비밀번호 관리</button>}
          </div>

          {!hasAdmin && (
            <div className="card">
              <h3 style={{ margin: "0 0 6px" }}>관리자 비밀번호를 설정해 주세요</h3>
              <div className="mut" style={{ marginBottom: 8 }}>비밀번호 변경은 관리자만 할 수 있도록 관리자 비밀번호가 필요해요. 지금 정하는 사람이 관리자가 되니, 관리자 본인이 먼저 설정해 주세요. (입장 비밀번호와 다르게)</div>
              <div className="row"><input type="password" placeholder={`관리자 비밀번호 (${MIN_PW}자 이상)`} value={apw} onChange={(e) => setApw(e.target.value)} /></div>
              <div className="row"><input type="password" placeholder="관리자 비밀번호 확인" value={apw2} onChange={(e) => setApw2(e.target.value)} onKeyDown={onEnter(setAdmin)} /><button className="p" onClick={setAdmin}>설정</button></div>
              {pwErr && <div className="warn">{pwErr}</div>}
            </div>
          )}

          {chg && role === "admin" && (
            <div className="card">
              <div className="row">
                <select value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option value="user">입장 비밀번호 변경 (팀원용)</option>
                  <option value="admin">관리자 비밀번호 변경</option>
                </select>
              </div>
              <div className="row"><input type="password" placeholder="현재 관리자 비밀번호" value={oldPw} onChange={(e) => setOldPw(e.target.value)} /></div>
              <div className="row"><input type="password" placeholder={`새 비밀번호 (${MIN_PW}자 이상)`} value={pwIn} onChange={(e) => setPwIn(e.target.value)} /></div>
              <div className="row"><input type="password" placeholder="새 비밀번호 확인" value={pw2} onChange={(e) => setPw2(e.target.value)} onKeyDown={onEnter(change)} /><button className="p" onClick={change}>변경</button></div>
              {pwErr && <div className="warn">{pwErr}</div>}
            </div>
          )}

          <div className="tabs">
            {TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
          </div>

          {monthLoading ? <div className="card mut">{cur.m + 1}월 데이터를 불러오는 중…</div>
            : tab === "people" ? <People {...common} onImport={importPrev} />
              : tab === "input" ? <Input {...common} sel={sel} setSel={setSel} holMode={holMode} setHolMode={setHolMode} />
                : tab === "result" ? <Result S={S} cur={cur} res={res} setRes={setRes} upd={upd} ro={ro} toast={toast} />
                  : <Confirmed S={S} cur={cur} upd={upd} ro={ro} />}
        </>
      )}

      <div id="toast" className={msg ? "s" : ""}>{msg}</div>
    </div>
  );
}