import { useState } from "react";
import { exportConfirmed } from "../lib/excel.js";

export default function Confirmed({ S, cur, upd, ro }) {
  const [arm, setArm] = useState(false);
  const c = S.confirmed;
  if (!c) return <div className="card mut">{cur.m + 1}월에 확정된 안이 없어요. ③ 시나리오 탭에서 "이 안으로 확정"을 눌러 저장하세요.</div>;
  const at = new Date(c.at).toLocaleString("ko-KR");
  const sat = c.items.filter((i) => i.t === "sat"), dawn = c.items.filter((i) => i.t === "dawn");
  const rows = (arr, label) => arr.map((it, j) => <tr key={label + j}><td>{label}</td><td>{it.l}</td><td><b>{it.n}</b></td></tr>);
  return (
    <div className="card">
      <h3 style={{ margin: "0 0 4px" }}>✅ {cur.y}년 {cur.m + 1}월 확정 근무표</h3>
      <div className="mut" style={{ marginBottom: 10 }}>확정 시각: {at}</div>
      <div className="tbl"><table><tbody>{rows(sat, "토/공휴일")}{rows(dawn, "새벽근무(주)")}</tbody></table></div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="p" onClick={() => exportConfirmed(S, cur.y, cur.m)}>엑셀로 내보내기</button>
        <button className="d" disabled={ro} onClick={() => {
          if (!arm) { setArm(true); setTimeout(() => setArm(false), 3000); return; }
          setArm(false); upd((n) => { n.confirmed = null; });
        }}>{arm ? "정말 확정 취소?" : "확정 취소"}</button>
      </div>
    </div>
  );
}
