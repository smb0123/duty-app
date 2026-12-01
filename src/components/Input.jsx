import { useState } from "react";
import { dowF, ndF, ymF, dkF, holSet, pref, ST } from "../lib/schedule.js";

export default function Input({ S, cur, upd, ro, sel, setSel, holMode, setHolMode }) {
  const { y, m } = cur;
  const [hw, setHw] = useState(null); // 마우스가 올라간 주(새벽근무) 표시용
  if (!S.people.length) return <div className="card mut">먼저 ① 인원 탭에서 인원을 추가해 주세요.</div>;

  const id = S.people.some((p) => p.id === sel) ? sel : S.people[0].id;
  const H = holSet(S, y, m);
  const off = (dowF(y, m, 1) + 6) % 7; // 월요일 시작 달력의 앞 빈칸 수

  // 칸 종류: sun(일요일) / hol(공휴일 근무) / sat(토요일 근무) / wk(월~금 새벽근무 주)
  const kindOf = (d) => {
    const w = dowF(y, m, d);
    if (w === 0) return "sun";
    if (H.has(d)) return "hol";
    return w === 6 ? "sat" : "wk";
  };
  const weekKey = (d) => d - ((dowF(y, m, d) + 6) % 7); // 그 주 월요일 날짜

  const click = (d, s, kind) => {
    if (ro) return;
    if (holMode) {
      upd((n) => {
        const hs = holSet(n, y, m);
        hs.has(d) ? hs.delete(d) : hs.add(d);
        n.hol = [...hs];
      });
      return;
    }
    const order = ["", "w", "x", "b"]; // 없음 → 희망 → 불가 → 비선호
    const next = order[(order.indexOf(s) + 1) % 4];
    // 월~금(공휴일 제외) 칸은 그 주 전체가 통째로 바뀜, 토요일/공휴일은 그 칸만
    const targets = kind === "wk"
      ? Array.from({ length: ndF(y, m) }, (_, i) => i + 1).filter((x) => kindOf(x) === "wk" && weekKey(x) === weekKey(d))
      : [d];
    upd((n) => {
      const pm = (n.prefs[id] = n.prefs[id] || {});
      targets.forEach((t) => { if (next) pm[dkF(y, m, t)] = next; else delete pm[dkF(y, m, t)]; });
    });
  };

  const cells = [];
  for (let d = 1; d <= ndF(y, m); d++) {
    const kind = kindOf(d), s = pref(S, id, y, m, d), wk = weekKey(d);
    const badge = kind === "hol" ? "공휴일 근무" : kind === "sat" ? "토요일 근무" : "";
    cells.push(
      <div key={d}
        className={`cell ${kind === "sun" ? "sun" : s} ${kind} ${kind === "wk" && wk === hw ? "hl" : ""}`}
        onMouseEnter={() => kind === "wk" && setHw(wk)} onMouseLeave={() => setHw(null)}
        onClick={() => kind !== "sun" && click(d, s, kind)}>
        <span className="top"><span className="n">{d}</span>{badge && <span className="badge">{badge}</span>}</span>
        <span className="st">{ST[s] || ""}</span>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="chips">
        {S.people.map((p) => (
          <button key={p.id} className={p.id === id ? "on" : ""} onClick={() => setSel(p.id)}>{p.name}</button>
        ))}
      </div>
      <div className="lg">
        <span className="tw">희망</span><span className="tx">불가</span><span className="tb">비선호</span>
        <span className="mut">칸을 누를 때마다 없음 → 희망 → 불가 → 비선호 순으로 바뀌어요.</span>
      </div>
      <div className="lg">
        <span className="lgk lwk">월~금 (새벽근무)</span><span className="mut">칸 하나를 누르면 그 주 월~금이 통째로 선택돼요.</span>
      </div>
      <div className="lg">
        <span className="lgk lduty">토요일·공휴일 근무</span><span className="mut">테두리와 표시가 있는 칸이에요. 칸마다 따로 선택해요. (일요일 제외)</span>
      </div>
      <div className="cal">
        {["월", "화", "수", "목", "금", "토", "일"].map((x) => <div className="h" key={x}>{x}</div>)}
        {Array.from({ length: off }, (_, i) => <div key={"o" + i} />)}
        {cells}
      </div>
      <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>
        <button disabled={ro} onClick={() => upd((n) => {
          const pm = n.prefs[id] || {};
          Object.keys(pm).forEach((k) => k.startsWith(ymF(y, m)) && delete pm[k]);
        })}>이 사람 {m + 1}월 초기화</button>
        <label className="mut">
          <input type="checkbox" checked={holMode} onChange={(e) => setHolMode(e.target.checked)} /> 공휴일 편집 모드(날짜를 누르면 지정/해제)
        </label>
      </div>
    </div>
  );
}
