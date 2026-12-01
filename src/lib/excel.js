import { DN, ST, ndF, dowF, ymF, pref, satLabel, wkLabel, duties } from "./schedule.js";

const availSheet = (XLSX, S, y, m) => {
  const D = duties(S, y, m), days = [];
  for (let d = 1; d <= ndF(y, m); d++) if (dowF(y, m, d) !== 0) days.push(d);
  const rows = [["이름", ...days.map((d) => `${m + 1}/${d}(${DN[dowF(y, m, d)]})${D.H.has(d) ? " 공휴일" : ""}`)],
    ...S.people.map((p) => [p.name, ...days.map((d) => ST[pref(S, p.id, y, m, d)] || "")])];
  return XLSX.utils.aoa_to_sheet(rows);
};

// 엑셀 라이브러리는 필요할 때만 불러옵니다
export async function exportXlsx(S, res, list, single, no) {
  const XLSX = await import("xlsx");
  const { D, y, m } = res, P = S.people, wb = XLSX.utils.book_new();
  const head = ["안", "희망 반영", "비선호 포함", "새벽주 토요일 겹침",
    ...D.sat.map((s) => satLabel(y, m, s, D.H)), ...D.weeks.map((w) => "새벽 " + wkLabel(m, w))];
  const rows = list.map((s, i) => [single ? no : i + 1, s.hope, s.bad, s.conf,
    ...s.sat.map((p) => P[p].name), ...s.dawn.map((p) => P[p].name)]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...rows]), single ? "배정" : "시나리오");
  XLSX.utils.book_append_sheet(wb, availSheet(XLSX, S, y, m), "날짜 선택 현황");
  XLSX.writeFile(wb, `근무표_${ymF(y, m)}${single ? "_안" + no : ""}.xlsx`);
}

// 확정된 배정 내보내기
export async function exportConfirmed(S, y, m) {
  const XLSX = await import("xlsx"), wb = XLSX.utils.book_new();
  const rows = [["구분", "날짜/기간", "근무자"], ...S.confirmed.items.map((it) => [it.t === "sat" ? "토요일/공휴일" : "새벽근무(주)", it.l, it.n])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "확정 배정");
  XLSX.utils.book_append_sheet(wb, availSheet(XLSX, S, y, m), "날짜 선택 현황");
  XLSX.writeFile(wb, `확정근무표_${ymF(y, m)}.xlsx`);
}
