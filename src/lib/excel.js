import { DN, ndF, dowF, ymF, dkF, pref, satLabel, wkLabel, duties, holSet } from "./schedule.js";
import { HOL_NAME } from "./holidays.js";

// ---------- 근무표(기존 양식) 설정: 필요하면 여기만 고치세요 ----------
const TEAM = { title: "환경사업팀 일반직 직원 근무표", place: "광산구생활환경종합센터" };
const HOURS = { norm: 8, sat: 7, hol: 8 }; // 일반/새벽 8시간, 토요일 휴일근무 7시간, 공휴일 근무 8시간

// ---------- 공통 디자인 ----------
const FONT = "맑은 고딕";
const C = {
  pri: "FF1F4E9E", priSoft: "FFFFF2CC", head: { bg: "FFFFF2CC", fg: "FF000000" }, zebra: "FFF8F9FF", line: "FFD5D9E6", gray: "FF6B7488", white: "FFFFFFFF",
  w: { bg: "FFDCF5E6", fg: "FF116A3B" }, x: { bg: "FFFDE2E2", fg: "FFB42323" }, b: { bg: "FFFFF1CC", fg: "FF8A5A00" },
  sat: { bg: "FFDBEAFE", fg: "FF1D4ED8" }, dawn: { bg: "FFEDE9FE", fg: "FF6D28D9" },
};
const STYLE = { w: C.w, x: C.x, b: C.b };
const LABEL = { w: "희망", x: "불가", b: "비선호" };
const side = { style: "thin", color: { argb: C.line } };
const BOX = { top: side, left: side, bottom: side, right: side };
const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

function newSheet(wb, name, widths, frozen) {
  const ws = wb.addWorksheet(name, { views: frozen ? [{ state: "frozen", ...frozen }] : [] });
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  ws.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return ws;
}

// 1행: 큰 제목, 2행: 부제
function addTitle(ws, text, sub, cols) {
  ws.mergeCells(1, 1, 1, cols);
  const t = ws.getCell(1, 1);
  t.value = text; t.font = { name: FONT, size: 16, bold: true, color: { argb: "FF000000" } };
  t.fill = fill(C.head.bg); t.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 36;
  ws.mergeCells(2, 1, 2, cols);
  const s = ws.getCell(2, 1);
  s.value = sub || ""; s.font = { name: FONT, size: 10, color: { argb: C.gray } };
  s.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 22;
}

// 머리글 한 줄 (headStyles[i]로 칸마다 색 지정 가능)
function addHeader(ws, rowNo, labels, headStyles = []) {
  const row = ws.getRow(rowNo);
  labels.forEach((l, i) => {
    const c = row.getCell(i + 1), st = headStyles[i] || C.head;
    c.value = l; c.font = { name: FONT, size: 11, bold: true, color: { argb: st.fg } };
    c.fill = fill(st.bg); c.border = BOX;
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });
  row.height = 28;
}

// 본문 한 줄 (cellStyle(i, value)로 칸별 색/굵기 지정, zebra: 줄무늬)
function addRow(ws, rowNo, values, { zebra, aligns = [], cellStyle } = {}) {
  const row = ws.getRow(rowNo);
  values.forEach((v, i) => {
    const c = row.getCell(i + 1), st = (cellStyle && cellStyle(i, v)) || {};
    c.value = v; c.border = BOX;
    c.font = { name: FONT, size: 11, bold: Boolean(st.bold), color: { argb: st.fg || "FF1E2433" } };
    if (st.bg) c.fill = fill(st.bg); else if (zebra) c.fill = fill(C.zebra);
    c.alignment = { vertical: "middle", horizontal: aligns[i] || "center", wrapText: true };
  });
}

// ---------- 시트별 구성 ----------
function addConfirmedSheet(wb, S, y, m) {
  const items = S.confirmed.items;
  const ws = newSheet(wb, "확정 배정", [16, 28, 16], { ySplit: 4 });
  addTitle(ws, `${y}년 ${m + 1}월 확정 근무표`, `확정 시각: ${new Date(S.confirmed.at).toLocaleString("ko-KR")}`, 3);
  addRow(ws, 3, ["", "", ""]); ws.getRow(3).height = 6; ws.getRow(3).eachCell((c) => { c.border = {}; });
  addHeader(ws, 4, ["구분", "날짜 / 기간", "근무자"]);
  items.forEach((it, i) => addRow(ws, 5 + i, [it.t === "sat" ? "토요일/공휴일" : "새벽근무(주)", it.l, it.n], {
    zebra: i % 2 === 1,
    cellStyle: (ci) => (ci === 0 ? { ...(it.t === "sat" ? C.sat : C.dawn), bold: true } : ci === 2 ? { bold: true, fg: C.pri } : null),
  }));
}

function addScenarioSheet(wb, res, S, list, single, no) {
  const { D, y, m } = res, P = S.people;
  const labels = ["안", "희망 반영", "비선호 포함", "새벽주\n토요일 겹침", "토/공휴일\n중복", "새벽\n중복",
    ...D.sat.map((s) => satLabel(y, m, s, D.H)), ...D.weeks.map((w) => "새벽 " + wkLabel(m, w))];
  const heads = labels.map((_, i) => (i < 6 ? null : i < 6 + D.sat.length ? C.sat : C.dawn)).map((s) => s || C.head);
  const ws = newSheet(wb, single ? "배정" : "시나리오", [7, 10, 11, 13, 11, 9, ...Array(labels.length - 6).fill(15)], { xSplit: 1, ySplit: 4 });
  addTitle(ws, single ? `${y}년 ${m + 1}월 근무 배정 (안 ${no})` : `${y}년 ${m + 1}월 근무 시나리오 (상위 ${list.length}개)`,
    "점수가 좋은 안부터 나열 · 희망 반영이 많고 비선호가 적을수록 좋은 안이에요", labels.length);
  ws.getRow(3).height = 6;
  addHeader(ws, 4, labels, heads);
  list.forEach((s, i) => addRow(ws, 5 + i,
    [single ? no : i + 1, s.hope, s.bad, s.conf, s.srep || 0, s.drep || 0, ...s.sat.map((p) => P[p].name), ...s.dawn.map((p) => P[p].name)],
    { zebra: i % 2 === 1, cellStyle: (ci) => (ci === 0 ? { bold: true, fg: C.pri } : ci >= 6 ? { bold: true } : null) }));
}

// 인원별 희망 / 불가 / 비선호 날짜 목록 (새벽근무 한 주가 같은 값이면 "11/2~11/6(새벽 주)"로 묶음)
function addListSheet(wb, S, y, m) {
  const D = duties(S, y, m);
  const ws = newSheet(wb, "인원별 희망·불가·비선호", [14, 46, 46, 46], { ySplit: 4 });
  addTitle(ws, `${y}년 ${m + 1}월 인원별 희망 · 불가 · 비선호`, "선택하지 않은 날짜는 배정 가능한 날로 계산해요", 4);
  ws.getRow(3).height = 6;
  addHeader(ws, 4, ["이름", "희망", "불가", "비선호"], [null, C.w, C.x, C.b].map((s) => s || C.head));
  S.people.forEach((p, i) => {
    const cols = ["w", "x", "b"].map((st) => {
      const parts = [];
      D.weeks.forEach((w) => {
        const t = w.days.map((d) => pref(S, p.id, y, m, d));
        if (t.every((v) => v === st)) parts.push(`${m + 1}/${w.days[0]}~${m + 1}/${w.days[w.days.length - 1]}(새벽 주)`);
        else w.days.forEach((d, k) => { if (t[k] === st) parts.push(`${m + 1}/${d}(${DN[dowF(y, m, d)]})`); });
      });
      D.sat.forEach((s) => { if (pref(S, p.id, y, m, s.d) === st) parts.push(satLabel(y, m, s, D.H)); });
      return parts.join("\n");
    });
    addRow(ws, 5 + i, [p.name, ...cols], {
      zebra: i % 2 === 1, aligns: ["center", "left", "left", "left"],
      cellStyle: (ci, v) => (ci === 0 ? { bold: true } : v ? STYLE["wxb"[ci - 1]] : null),
    });
  });
}

// 사람 × 날짜 표 (희망/불가/비선호를 색으로 표시)
function addAvailSheet(wb, S, y, m) {
  const D = duties(S, y, m), days = [];
  for (let d = 1; d <= ndF(y, m); d++) if (dowF(y, m, d) !== 0) days.push(d);
  const ws = newSheet(wb, "날짜 선택 현황", [14, ...days.map(() => 9)], { xSplit: 1, ySplit: 4 });
  addTitle(ws, `${y}년 ${m + 1}월 날짜 선택 현황`, "초록=희망 · 빨강=불가 · 노랑=비선호 · 파란/보라 머리글=토요일·공휴일 근무일", days.length + 1);
  ws.getRow(3).height = 6;
  const heads = [C.head, ...days.map((d) => {
    const hol = D.H.has(d), sat = dowF(y, m, d) === 6;
    return hol ? { bg: C.x.bg, fg: C.x.fg } : sat ? C.sat : { bg: C.priSoft, fg: "FF000000" };
  })];
  addHeader(ws, 4, ["이름", ...days.map((d) => `${m + 1}/${d}\n(${DN[dowF(y, m, d)]})${D.H.has(d) ? "\n공휴일" : ""}`)], heads);
  ws.getRow(4).height = 44;
  S.people.forEach((p, i) => addRow(ws, 5 + i, [p.name, ...days.map((d) => LABEL[pref(S, p.id, y, m, d)] || "")], {
    zebra: i % 2 === 1,
    cellStyle: (ci, v) => (ci === 0 ? { bold: true } : v ? STYLE[Object.keys(LABEL).find((k) => LABEL[k] === v)] : null),
  }));
}


// ---------- 근무표 시트 (기존 엑셀 양식) ----------
// A=09:00~18:00 일반근무, C=06:00~15:00 새벽근무, B=휴무. 토요일/공휴일 근무자는 파란 칸(B)과 근무시간으로 표시
const BLACK = "FF000000";
const ln = (style) => ({ style, color: { argb: BLACK } });
const patch = (cell, p) => { cell.border = { ...(cell.border || {}), ...p }; };
const SHIFT = { A: "FFE2F0D9", C: "FFBDD7EE", duty: "FF0000FF" };

function addGridSheet(wb, S, y, m, names, satList, dawnList) {
  const H = holSet(S, y, m), nd = ndF(y, m), n = names.length, TC = nd + 4, DAY = (d) => 3 + d;
  const ws = wb.addWorksheet(`${String(y).slice(2)}. ${m + 1}`, { views: [{ showGridLines: false }] });
  ws.getColumn(1).width = 6.5; ws.getColumn(2).width = 12; ws.getColumn(3).width = 9;
  for (let d = 1; d <= nd; d++) ws.getColumn(DAY(d)).width = 4.6;
  ws.getColumn(TC).width = 10.5;
  ws.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1,
    margins: { left: 0.3, right: 0.3, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };
  const last = 6 + 2 * n, f = (a) => ({ name: FONT, size: 11, bold: true, color: { argb: a || BLACK } });
  const center = { vertical: "middle", horizontal: "center", wrapText: true };

  // 기본: 모든 칸 얇은 테두리
  for (let r = 5; r <= last; r++) for (let c = 1; c <= TC; c++) ws.getCell(r, c).border = { top: ln("thin"), left: ln("thin"), bottom: ln("thin"), right: ln("thin") };

  // 제목
  ws.mergeCells(2, 1, 4, TC);
  const t = ws.getCell(2, 1);
  t.value = `${y}년 ${m + 1}월 ${TEAM.title}`; t.font = { name: FONT, size: 20, underline: true, color: { argb: BLACK } }; t.alignment = center;
  ws.getRow(1).height = 17; [2, 3, 4].forEach((r) => { ws.getRow(r).height = 17; });

  // 머리글 (근무지 / 성명 / 날짜·요일 / 총 근무시간)
  const head = (r1, c1, r2, c2, text) => {
    ws.mergeCells(r1, c1, r2, c2);
    const c = ws.getCell(r1, c1); c.value = text; c.font = f(); c.fill = fill("FFFFF2CC"); c.alignment = center;
  };
  head(5, 1, 6, 2, "근무지"); head(5, 3, 6, 3, "성   명"); head(5, TC, 6, TC, "총\n근무시간");
  for (let d = 1; d <= nd; d++) {
    const w = dowF(y, m, d), red = w === 0 || H.has(d), color = red ? "FFFF0000" : w === 6 ? "FF0000FF" : BLACK;
    const a = ws.getCell(5, DAY(d)), b = ws.getCell(6, DAY(d));
    a.value = d; a.font = f(color); a.fill = fill("FFFFF2CC"); a.alignment = center;
    b.value = DN[w]; b.font = f(color); b.alignment = center;
  }
  ws.getRow(5).height = 18; ws.getRow(6).height = 18;

  // 근무 계산
  const duty = names.map(() => ({})), dawn = names.map(() => new Set());
  satList.forEach(({ d, pi }) => { duty[pi][d] = H.has(d) ? "hol" : "sat"; });
  dawnList.forEach(({ days, pi }) => days.forEach((d) => dawn[pi].add(d)));

  // 사람별 2줄 (근무 코드 / 근무시간)
  names.forEach((name, i) => {
    const r1 = 7 + 2 * i, r2 = r1 + 1;
    const c1 = ws.getCell(r1, 3), c2 = ws.getCell(r2, 3);
    c1.value = name; c1.font = f("FF4472C4"); c1.alignment = center;
    c2.value = "근무시간"; c2.font = f(); c2.alignment = center;
    let total = 0;
    for (let d = 1; d <= nd; d++) {
      const w = dowF(y, m, d), a = ws.getCell(r1, DAY(d)), b = ws.getCell(r2, DAY(d));
      let code, hrs, bgA, bgB, fg;
      if (duty[i][d]) { code = "B"; hrs = HOURS[duty[i][d]]; bgA = bgB = SHIFT.duty; fg = "FFFFFFFF"; }
      else if (w === 0 || w === 6 || H.has(d)) { code = "B"; hrs = 0; bgA = SHIFT.A; bgB = "FFFFFFFF"; fg = "FFFF0000"; }
      else if (dawn[i].has(d)) { code = "C"; hrs = HOURS.norm; bgA = bgB = SHIFT.C; fg = BLACK; }
      else { code = "A"; hrs = HOURS.norm; bgA = SHIFT.A; bgB = "FFFFFFFF"; fg = BLACK; }
      total += hrs;
      a.value = code; b.value = hrs;
      [a, b].forEach((c) => { c.font = { name: FONT, size: 14, color: { argb: fg } }; c.alignment = center; });
      a.fill = fill(bgA); b.fill = fill(bgB);
      if (code === "C") { // 새벽근무 연속 구간은 굵은 테두리로 묶음
        const prev = dawn[i].has(d - 1) && !duty[i][d - 1], next = dawn[i].has(d + 1) && !duty[i][d + 1];
        patch(a, { top: ln("thick"), ...(prev ? {} : { left: ln("thick") }), ...(next ? {} : { right: ln("thick") }) });
        patch(b, { bottom: ln("thick"), ...(prev ? {} : { left: ln("thick") }), ...(next ? {} : { right: ln("thick") }) });
      }
    }
    const tt = ws.getCell(r1, TC), t2 = ws.getCell(r2, TC);
    tt.value = { formula: `SUM(${ws.getColumn(DAY(1)).letter}${r2}:${ws.getColumn(DAY(nd)).letter}${r2})`, result: total };
    [tt, t2].forEach((c) => { c.fill = fill("FFFFFF00"); c.font = { name: FONT, size: 11, color: { argb: BLACK } }; c.alignment = center; });
    ws.getRow(r1).height = 21; ws.getRow(r2).height = 21;
  });

  // 근무지 (세로 병합)
  ws.mergeCells(7, 1, last, 2);
  const pl = ws.getCell(7, 1); pl.value = TEAM.place; pl.font = f("FF0070C0"); pl.alignment = center;

  // 범례
  const sats = satList.filter((s) => !H.has(s.d)).sort((a, b) => a.d - b.d), hols = satList.filter((s) => H.has(s.d)).sort((a, b) => a.d - b.d);
  const fmt = (arr) => arr.map((s) => `${m + 1}.${s.d}.(${names[s.pi]})`).join(" / ");
  const holNames = [...new Set(hols.map((s) => HOL_NAME[dkF(y, m, s.d)] || "공휴일"))].join(", ");
  const parts = [{ text: "범례: A-09:00~18:00  C-06:00~15:00  B-휴무", color: BLACK }];
  if (sats.length) parts.push({ text: `- 토요일 휴일근무(6:00~14:00) : ${fmt(sats)}`, color: "FF0000FF" });
  if (hols.length) parts.push({ text: `- 공휴일(${holNames}) 근무(6:00~15:00) : ${fmt(hols)}`, color: "FFFF0000" });
  const L = last + 1, LE = last + 3;
  ws.mergeCells(L, 1, LE, TC);
  const lg = ws.getCell(L, 1);
  lg.value = { richText: parts.map((p, k) => ({ text: p.text + (k < parts.length - 1 ? "\n" : ""), font: { name: FONT, size: 12, bold: true, color: { argb: p.color } } })) };
  lg.alignment = center; [L, L + 1, L + 2].forEach((r) => { ws.getRow(r).height = 26; });

  // 굵은 바깥 테두리 / 머리글 아래 이중선
  const box = (r1, c1, r2, c2) => {
    for (let c = c1; c <= c2; c++) { patch(ws.getCell(r1, c), { top: ln("thick") }); patch(ws.getCell(r2, c), { bottom: ln("thick") }); }
    for (let r = r1; r <= r2; r++) { patch(ws.getCell(r, c1), { left: ln("thick") }); patch(ws.getCell(r, c2), { right: ln("thick") }); }
  };
  for (let c = 1; c <= TC; c++) { patch(ws.getCell(6, c), { bottom: ln("double") }); patch(ws.getCell(7, c), { top: ln("double") }); }
  box(2, 1, 4, TC); box(5, 1, last, TC); box(L, 1, LE, TC);
}

// 확정 배정 / 시나리오 한 개 → 근무표 시트로 변환
function gridFromConfirmed(wb, S, y, m) {
  const D = duties(S, y, m), names = S.people.map((p) => p.name);
  const idx = (nm) => { let i = names.indexOf(nm); if (i < 0) { names.push(nm); i = names.length - 1; } return i; };
  const satList = [], dawnList = [];
  S.confirmed.items.forEach((it) => {
    if (it.t === "sat") satList.push({ d: +it.l.match(/^\d+\/(\d+)/)[1], pi: idx(it.n) });
    else {
      const a = +it.l.match(/^\d+\/(\d+)~/)[1], b = +it.l.match(/~\d+\/(\d+)/)[1], w = D.weeks.find((x) => x.days[0] === a);
      const days = w ? w.days : Array.from({ length: b - a + 1 }, (_, k) => a + k).filter((d) => dowF(y, m, d) >= 1 && dowF(y, m, d) <= 5 && !D.H.has(d));
      dawnList.push({ days, pi: idx(it.n) });
    }
  });
  addGridSheet(wb, S, y, m, names, satList, dawnList);
}

function gridFromScenario(wb, S, res, s) {
  const names = S.people.map((p) => p.name);
  addGridSheet(wb, S, res.y, res.m, names, res.D.sat.map((x, j) => ({ d: x.d, pi: s.sat[j] })), res.D.weeks.map((w, j) => ({ days: w.days, pi: s.dawn[j] })));
}

// ---------- 만들기 / 저장 ----------
export async function newWorkbook() {
  const mod = await import("exceljs"), ExcelJS = mod.default || mod;
  const wb = new ExcelJS.Workbook();
  wb.creator = "근무 일정 시나리오"; wb.created = new Date();
  return wb;
}

export async function buildScenarioWb(S, res, list, single, no) {
  const wb = await newWorkbook();
  if (single) gridFromScenario(wb, S, res, list[0]);
  else addScenarioSheet(wb, res, S, list, single, no);
  addListSheet(wb, S, res.y, res.m);
  addAvailSheet(wb, S, res.y, res.m);
  return wb;
}

export async function buildConfirmedWb(S, y, m) {
  const wb = await newWorkbook();
  gridFromConfirmed(wb, S, y, m);
  addConfirmedSheet(wb, S, y, m);
  addListSheet(wb, S, y, m);
  addAvailSheet(wb, S, y, m);
  return wb;
}

async function download(wb, filename) {
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportXlsx(S, res, list, single, no) {
  await download(await buildScenarioWb(S, res, list, single, no), `근무표_${ymF(res.y, res.m)}${single ? "_안" + no : ""}.xlsx`);
}

export async function exportConfirmed(S, y, m) {
  await download(await buildConfirmedWb(S, y, m), `확정근무표_${ymF(y, m)}.xlsx`);
}
