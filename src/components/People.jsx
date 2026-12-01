import { useState } from "react";

export default function People({ S, cur, upd, ro, onImport }) {
  const [name, setName] = useState("");
  const [arm, setArm] = useState(null); // 삭제 확인 대기 중인 인원 id

  const add = () => {
    const n = name.trim();
    if (!n || ro) return;
    upd((s) => {
      s.people.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: n });
    });
    setName("");
  };

  const remove = (p) => {
    if (arm === p.id) {
      setArm(null);
      upd((s) => {
        s.people = s.people.filter((x) => x.id !== p.id);
        delete s.prefs[p.id];
      });
    } else {
      setArm(p.id);
      setTimeout(() => setArm((a) => (a === p.id ? null : a)), 3000);
    }
  };

  return (
    <div className="card">
      <div className="row">
        <input type="text" value={name} disabled={ro} placeholder={`${cur.m + 1}월 인원 이름 입력 후 추가`}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <button className="p" disabled={ro} onClick={add}>추가</button>
      </div>
      <div className="row" style={{ flexWrap: "wrap" }}>
        <button disabled={ro} onClick={onImport}>⬇ 지난달 인원 불러오기</button>
        <span className="mut">{cur.m + 1}월에만 적용되는 인원 목록이에요 · 총 {S.people.length}명</span>
      </div>
      <div className="mut" style={{ marginBottom: 8 }}>이름은 수정 후 입력칸을 벗어나면 저장돼요. 삭제해도 다른 달에는 영향이 없어요.</div>
      {S.people.length === 0 && <div className="mut">이 달 인원이 없어요. 직접 추가하거나 지난달 인원을 불러오세요.</div>}
      {S.people.map((p) => (
        <div className="row" key={p.id + p.name}>
          <input type="text" defaultValue={p.name} disabled={ro}
            onBlur={(e) => {
              const n = e.target.value.trim();
              if (!n) { e.target.value = p.name; return; }
              if (n !== p.name) upd((s) => { s.people.find((x) => x.id === p.id).name = n; });
            }} />
          <button className="d" disabled={ro} onClick={() => remove(p)}>
            {arm === p.id ? "정말 삭제?" : "삭제"}
          </button>
        </div>
      ))}
    </div>
  );
}
