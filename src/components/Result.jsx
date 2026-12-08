import { useState } from "react";
import { generate, satLabel, wkLabel } from "../lib/schedule.js";
import { exportXlsx } from "../lib/excel.js";

export default function Result({ S, cur, res, setRes, upd, ro, toast }) {
  const [shown, setShown] = useState(20);
  const [arm, setArm] = useState(null); // 이미 확정안이 있을 때 덮어쓰기 확인 대기

  const confirm = (s, i) => {
    if (ro) return;
    if (S.confirmed && arm !== i) { setArm(i); setTimeout(() => setArm((a) => (a === i ? null : a)), 3000); return; }
    const items = [
      ...res.D.sat.map((x, j) => ({ t: "sat", l: satLabel(res.y, res.m, x, res.D.H), n: res.names[s.sat[j]] })),
      ...res.D.weeks.map((w, j) => ({ t: "dawn", l: wkLabel(res.m, w), n: res.names[s.dawn[j]] })),
    ];
    upd((n) => { n.confirmed = { at: new Date().toISOString(), items }; });
    setArm(null); toast(`안 ${i + 1}을 ${cur.m + 1}월 확정안으로 저장했어요`);
  };

  return (
    <div>
      <div className="card">
        <div className="mut" style={{ marginBottom: 8 }}>
          규칙: 불가 날짜 제외 · 토요일/공휴일은 가능한 한 1인 월 1회(인원이 부족하면 2회 이상 가능, 반복할수록 크게 감점) · 새벽근무는 월~금 한 주를 한 명이 통째로 담당하고, 한 사람이 2주 이상 맡을 수도 있어요(많이 맡을수록 감점) · 새벽근무한 주의 토요일 근무는 최대한 피함 · 희망 우선, 비선호 최소화
        </div>
        <button className="p" onClick={() => { setRes(generate(S, cur.y, cur.m)); setShown(20); }}>시나리오 만들기</button>{" "}
        <button disabled={!(res && res.list)} onClick={() => exportXlsx(S, res, res.list, false, 0)}>전체 엑셀 내보내기</button>
        {S.confirmed && <div className="mut" style={{ marginTop: 8 }}>✅ {cur.m + 1}월 확정안이 이미 있어요(④ 확정표). 다른 안을 확정하면 교체돼요.</div>}
      </div>

      {res && res.probs && res.probs.map((p, i) => <div className="warn" key={i}>{p}</div>)}

      {res && res.list && (
        <div>
          <div className="card">
            조건을 만족하는 전체 경우의 수 <b>{res.total.toLocaleString()}</b>가지 중,
            점수가 좋은 상위 <b>{res.list.length}</b>개를 보여드려요.
          </div>
          {res.list.slice(0, shown).map((s, i) => (
            <div className="sc" key={i}>
              <h3>
                <span>
                  안 {i + 1} <span className="tag tw">희망 {s.hope}</span><span className="tag tb">비선호 {s.bad}</span>
                  {s.conf > 0 && <span className="tag tx">새벽주 토요일 겹침 {s.conf}</span>}
                  {s.srep > 0 && <span className="tag tx">토/공휴일 중복 {s.srep}</span>}
                  {s.drep > 0 && <span className="tag tx">새벽 중복 {s.drep}</span>}
                </span>
                <span>
                  <button className="p" disabled={ro} onClick={() => confirm(s, i)}>{arm === i ? "덮어쓰기 확정?" : "이 안으로 확정"}</button>{" "}
                  <button onClick={() => exportXlsx(S, res, [s], true, i + 1)}>엑셀</button>
                </span>
              </h3>
              <div className="tbl"><table><tbody>
                {res.D.sat.map((x, j) => (
                  <tr key={"s" + j}><td>토/공휴일</td><td>{satLabel(res.y, res.m, x, res.D.H)}</td><td><b>{res.names[s.sat[j]]}</b></td></tr>
                ))}
                {res.D.weeks.map((w, j) => (
                  <tr key={"w" + j}><td>새벽근무(주)</td><td>{wkLabel(res.m, w)}</td><td><b>{res.names[s.dawn[j]]}</b></td></tr>
                ))}
              </tbody></table></div>
            </div>
          ))}
          {shown < res.list.length && <button style={{ width: "100%" }} onClick={() => setShown(shown + 30)}>더 보기</button>}
        </div>
      )}
    </div>
  );
}
