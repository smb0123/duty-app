export const DN = "일월화수목금토", PG = 300, EMPTY = { people: [], prefs: {}, hol: null, confirmed: null };
import { HOL } from "./holidays.js";
const pad = n => String(n).padStart(2, "0"), dowF = (y, m, d) => new Date(y, m, d).getDay(), ndF = (y, m) => new Date(y, m + 1, 0).getDate();
const ymF = (y, m) => y + "-" + pad(m + 1), dkF = (y, m, d) => ymF(y, m) + "-" + pad(d);
const ST = { w: "희망", x: "불가", b: "비선호" };
function holSet(S, y, m) { if (Array.isArray(S.hol)) return new Set(S.hol); const s = new Set(); for (let d = 1; d <= ndF(y, m); d++)if (HOL.has(dkF(y, m, d))) s.add(d); return s }
const pref = (S, pid, y, m, d) => (S.prefs[pid] || {})[dkF(y, m, d)] || "";
function duties(S, y, m) {
    const H = holSet(S, y, m), sat = [], dw = {};
    for (let d = 1; d <= ndF(y, m); d++) {
        const w = dowF(y, m, d); if (w === 0) continue; const wk = d - ((w + 6) % 7);
        if (w === 6 || H.has(d)) sat.push({ d, wk });
        if (w >= 1 && w <= 5 && !H.has(d)) (dw[wk] = dw[wk] || []).push(d)
    }
    const weeks = Object.keys(dw).map(k => ({ wk: +k, days: dw[k] })).sort((a, b) => a.wk - b.wk); return { sat, weeks, H }
}
const satLabel = (y, m, s, H) => `${m + 1}/${s.d}(${DN[dowF(y, m, s.d)]})${H.has(s.d) ? " 공휴일" : ""}`;
const wkLabel = (m, w) => `${m + 1}/${w.days[0]}~${m + 1}/${w.days[w.days.length - 1]}`;
function solve(c, K, rep) {
    const multi = rep != null, n = c.length; if (!n) return { top: [{ cost: 0, asg: [] }], total: 1 };
    const order = [...Array(n).keys()].sort((a, b) => c[a].length - c[b].length), suf = Array(n + 1).fill(0);
    for (let i = n - 1; i >= 0; i--)suf[i] = suf[i + 1] + (c[order[i]][0] ? c[order[i]][0].c : 0);
    let r = [], worst = Infinity, nodes = 0; const used = {}, asg = Array(n);
    (function dfs(i, cost) {
        if (++nodes > 3000000) return;
        if (i === n) { r.push({ cost, asg: asg.slice() }); if (r.length >= K * 2) { r.sort((a, b) => a.cost - b.cost); r.length = K; worst = r[K - 1].cost } return }
        const s = order[i];
        for (const x of c[s]) { const u = used[x.pi] || 0; if (!multi && u) continue; const nc = cost + x.c + (multi ? rep * u : 0); if (nc + suf[i + 1] >= worst) { if (multi) continue; break } used[x.pi] = u + 1; asg[s] = x.pi; dfs(i + 1, nc); used[x.pi] = u }
    })(0, 0);
    r.sort((a, b) => a.cost - b.cost); r.length = Math.min(r.length, K);
    if (multi) return { top: r, total: c.reduce((a, x) => a * x.length, 1) };
    const memo = new Map();
    const cnt = (i, mask) => {
        if (i === n) return 1; const k = i * 4294967296 + (mask >>> 0); if (memo.has(k)) return memo.get(k);
        let t = 0; for (const x of c[order[i]]) if (!(mask & (1 << x.pi))) t += cnt(i + 1, mask | (1 << x.pi)); memo.set(k, t); return t
    };
    return { top: r, total: cnt(0, 0) }
}


function generate(S, y, m) {
    const D = duties(S, y, m), P = S.people, probs = [], pf = (p, d) => pref(S, p.id, y, m, d);
    const cs = D.sat.map(s => P.map((p, pi) => { const st = pf(p, s.d); return st === "x" ? null : { pi, c: st === "w" ? -3 : st === "b" ? 4 : 0 } }).filter(Boolean).sort((a, b) => a.c - b.c));
    const cd = D.weeks.map(w => P.map((p, pi) => { const t = w.days.map(d => pf(p, d)); if (t.includes("x")) return null; return { pi, c: t.includes("w") ? -5 : t.includes("b") ? 10 : 0 } }).filter(Boolean).sort((a, b) => a.c - b.c));
    cs.forEach((c, i) => { if (!c.length) probs.push(`${satLabel(y, m, D.sat[i], D.H)} 근무 가능한 인원이 없어요.`) });
    cd.forEach((c, i) => { if (!c.length) probs.push(`새벽근무 ${wkLabel(m, D.weeks[i])} 주는 월~금 전체가 가능한 인원이 없어요.`) });
    if (P.length > 30) probs.push("인원이 30명을 넘으면 계산할 수 없어요.");
    if (!probs.length) { if (D.sat.length > P.length) probs.push(`토요일/공휴일이 ${D.sat.length}일인데 인원은 ${P.length}명이라 1인 월 1회 제한으로 배정할 수 없어요.`); }
    if (probs.length) return { D, y, m, probs };
    const A = solve(cs, PG), B = solve(cd, PG, 8), total = A.total * B.total, list = [];
    if (!total) return { D, y, m, probs: ["불가 날짜 때문에 1인 월 1회 조건을 만족하는 조합이 없어요."] };
    for (const a of A.top) for (const b of B.top) {
        let conf = 0, hope = 0, bad = 0;
        a.asg.forEach((pi, j) => {
            const s = D.sat[j], st = pf(P[pi], s.d); if (st === "w") hope++; if (st === "b") bad++;
            if (b.asg.some((q, x) => q === pi && D.weeks[x].wk === s.wk)) conf++
        });
        b.asg.forEach((pi, j) => { const t = D.weeks[j].days.map(d => pf(P[pi], d)); if (t.includes("w")) hope++; else if (t.includes("b")) bad++ });
        list.push({ cost: a.cost + b.cost + conf * 10, sat: a.asg, dawn: b.asg, conf, hope, bad })
    }
    list.sort((a, b) => a.cost - b.cost);
    return { D, y, m, total, list: list.slice(0, PG), names: P.map(p => p.name) }
}


export { pad, dowF, ndF, ymF, dkF, ST, holSet, pref, duties, satLabel, wkLabel, solve, generate };