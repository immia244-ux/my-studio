// 내 제작실: 화면
const FIELDS = {
  char: [["name", "이름"], ["description", "설명"], ["personality", "성격"], ["scenario", "시나리오"], ["first_mes", "첫 메시지"], ["mes_example", "메시지 예시"], ["system_prompt", "시스템 프롬프트"], ["post_history_instructions", "대화 기록 후 지침"], ["creator_notes", "제작자 메모"]],
  persona: [["name", "이름"], ["title", "한 줄 소개"], ["description", "설명"]],
  book: [["name", "로어북 이름"], ["description", "로어북 설명"]],
};
const KINDS = [["char", "캐릭터"], ["persona", "페르소나"], ["book", "로어북"]];
const KN = Object.fromEntries(KINDS);
const WORDS = {
  장르: ["달달", "로코", "코미디", "일상", "힐링", "청춘", "슬로우번", "성장", "모험", "액션", "미스터리", "스릴러", "느와르", "공포", "시리어스", "다크", "회귀", "빙의"],
  배경: ["현대", "캠퍼스", "스포츠", "연예계", "오피스", "재벌가", "뒷세계", "판타지", "이세계", "시대극", "동양풍", "서양풍", "무협", "SF", "아포칼립스", "히어로와 빌런"],
  관계: ["초면", "친구", "소꿉친구", "연인", "전애인", "짝사랑", "첫사랑", "재회", "라이벌", "혐관", "계약", "구원", "오해", "신분 차이", "삼각관계", "BL", "GL", "HL"],
  성격: ["다정", "햇살", "순진", "플러팅", "능글", "직진", "대형견", "너드", "소심", "냉정", "까칠", "츤데레", "무뚝뚝", "오만", "계략", "집착", "소유욕", "갭모에", "상처"],
};
const norm = (s) => String(s || "").toLowerCase().replace(/[\s_.\-#]+/g, "");
const copy = (v) => JSON.parse(JSON.stringify(v));
const lid = () => "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 찾을 글을 바꾼다. 띄어쓰기나 줄바꿈만 다르면 같은 글로 본다.
export function swapText(text, pairs) {
  let t = text, miss = 0;
  for (const [a, b] of pairs) {
    const i = t.indexOf(a);
    if (i >= 0) { t = t.slice(0, i) + b + t.slice(i + a.length); continue; }
    const m = new RegExp(a.trim().split(/\s+/).map(esc).join("\\s+")).exec(t);
    if (m) t = t.slice(0, m.index) + b.trim() + t.slice(m.index + m[0].length); else miss++;
  }
  return { text: t, miss };
}
export function applyChange(kind, draft, c) {
  const d = copy(draft), find = (n) => d.entries.find((e) => norm(e.comment) === norm(n));
  if (typeof c.key === "string" && c.key.startsWith("alt:")) {
    const i = Number(c.key.slice(4));
    if (c.type === "set") { if (i >= 0 && i < d.alts.length) d.alts[i] = c.text; else d.alts.push(c.text); return { draft: d, miss: 0 }; }
    if (d.alts[i] == null) return { draft: d, miss: c.pairs.length };
    const r = swapText(d.alts[i], c.pairs); d.alts[i] = r.text; return { draft: d, miss: r.miss };
  }
  if (c.type === "set") { d[c.key] = c.text; return { draft: d, miss: 0 }; }
  if (c.type === "patch" && c.key) { const r = swapText(d[c.key], c.pairs); d[c.key] = r.text; return { draft: d, miss: r.miss }; }
  if (c.type === "patch") { const e = find(c.entry); if (!e) return { draft: d, miss: c.pairs.length }; const r = swapText(e.content, c.pairs); e.content = r.text; return { draft: d, miss: r.miss }; }
  if (c.type === "drop") { const n = d.entries.length; d.entries = d.entries.filter((e) => norm(e.comment) !== norm(c.name)); return { draft: d, miss: n === d.entries.length ? 1 : 0 }; }
  if (c.type === "entry") {
    let e = find(c.name); if (!e) { e = { id: lid(), src: null, comment: c.name, key: [], content: "", constant: false, disabled: false }; d.entries.push(e); }
    if (c.key) e.key = c.key; if (c.content) e.content = c.content; if (c.constant !== undefined) e.constant = c.constant; if (c.rename) e.comment = c.rename;
    return { draft: d, miss: 0 };
  }
  return { draft: d, miss: 1 };
}
export function changed(kind, a, b) {
  const J = JSON.stringify, out = FIELDS[kind].filter(([k]) => a[k] !== b[k]).map(([k, l]) => ({ label: l, op: "바뀜", from: a[k], to: b[k] }));
  if (kind === "char" && J(a.alts) !== J(b.alts)) out.push({ label: "대체 첫인사", op: "바뀜", from: a.alts.join("\n\n---\n\n"), to: b.alts.join("\n\n---\n\n") });
  if (kind === "book") {
    const old = new Map(a.entries.map((e) => [e.src, e])), show = (e) => `키워드: ${e.key.join(", ")}\n${e.constant ? "항상 켜기\n" : ""}${e.disabled ? "꺼짐\n" : ""}${e.content}`;
    for (const e of b.entries) { const o = e.src && old.get(e.src); if (!o) out.push({ label: e.comment || "이름 없는 항목", op: "새로 추가", from: "", to: show(e) }); else { old.delete(e.src); if (show(o) !== show(e) || o.comment !== e.comment) out.push({ label: e.comment, op: "바뀜", from: show(o), to: show(e) }); } }
    for (const e of old.values()) out.push({ label: e.comment, op: "삭제", from: show(e), to: "" });
  }
  return out;
}
// 바뀐 줄만 추린다. [" " 그대로 | "-" 전 | "+" 후 | "…" 생략, 글]
export function lineDiff(from, to) {
  const a = from.split("\n"), b = to.split("\n"); let s = 0, x = a.length, y = b.length;
  while (s < x && s < y && a[s] === b[s]) s++;
  while (x > s && y > s && a[x - 1] === b[y - 1]) { x--; y--; }
  const A = a.slice(s, x), B = b.slice(s, y), out = [];
  if (A.length * B.length > 250000) out.push(...A.map((l) => ["-", l]), ...B.map((l) => ["+", l]));
  else {
    const t = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1));
    for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) t[i][j] = A[i] === B[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    let i = 0, j = 0;
    while (i < A.length || j < B.length) { if (i < A.length && j < B.length && A[i] === B[j]) { out.push([" ", A[i]]); i++; j++; } else if (j >= B.length || (i < A.length && t[i + 1][j] >= t[i][j + 1])) out.push(["-", A[i++]]); else out.push(["+", B[j++]]); }
  }
  const all = [...a.slice(0, s).map((l) => [" ", l]), ...out, ...a.slice(x).map((l) => [" ", l])], near = (n) => all.slice(Math.max(0, n - 1), n + 2).some(([o]) => o !== " "), res = [];
  all.forEach((l, n) => { if (l[0] !== " " || near(n)) res.push(l); else if (res.at(-1)?.[0] !== "…") res.push(["…", ""]); });
  return res;
}
export function brief(kind, f) {
  const L = [];
  if (f.name) L.push(`${kind === "book" ? "로어북 이름" : "이름"}: ${f.name}`);
  if (f.gender) L.push(`성별: ${f.gender}`); if (f.age) L.push(`나이: ${f.age}`);
  if (f.words?.length) L.push(`키워드: ${f.words.join(", ")}`);
  if (f.idea) L.push(`구상: ${f.idea}`); if (f.want) L.push(`추가 요청: ${f.want}`);
  return `새 ${KN[kind]}를 만들고 싶어.\n${L.join("\n")}\n\n먼저 이걸 어떻게 잡으면 좋을지 짧게 정리해 주고, 꼭 정해야 할 게 있으면 물어봐 줘. 내가 써 달라고 하기 전에는 칸을 채우지 마.`.replace("로어북를", "로어북을").replace("캐릭터를", "캐릭터를");
}
export function plainCopy(kind, d) {
  const out = FIELDS[kind].filter(([k]) => d[k]?.trim()).map(([k, l]) => `[${l}]\n${d[k]}`);
  (d.alts || []).forEach((t, i) => out.push(`[대체 첫인사 ${i + 1}]\n${t}`));
  (d.entries || []).forEach((e) => out.push(`[항목: ${e.comment}]\n키워드: ${e.key.join(", ")}\n${e.content}`));
  return out.join("\n\n");
}

const CSS = `
.stu{color:var(--lumiverse-text);font-size:calc(15px*var(--lumiverse-font-scale,1));line-height:1.6;word-break:keep-all;overflow-wrap:anywhere;container-type:inline-size}
.stu *{box-sizing:border-box}
.stu button,.stu select,.stu input,.stu textarea{font:inherit;color:inherit}
.stu button{min-height:40px;border:1px solid var(--lumiverse-border);background:var(--lumiverse-fill-subtle);border-radius:var(--lumiverse-radius,8px);padding:6px 12px;cursor:pointer}
.stu button:hover{border-color:var(--lumiverse-primary)}
.stu button:disabled{opacity:.45;cursor:default}
.stu :focus-visible{outline:2px solid var(--lumiverse-primary);outline-offset:1px}
.stu .go{background:var(--lumiverse-primary);color:var(--lumiverse-primary-contrast,#fff);border-color:transparent;font-weight:600}
.stu .bare{background:none;border-color:transparent}
.stu .red{color:var(--lumiverse-danger)}
.stu input:not([type=checkbox]),.stu select,.stu textarea{width:100%;min-height:42px;font-size:16px;background:var(--lumiverse-input-bg,var(--lumiverse-fill));border:1px solid var(--lumiverse-border);border-radius:var(--lumiverse-radius,8px);padding:8px 10px}
.stu select option{color:#222;background:#fff}
.stu textarea{resize:vertical;line-height:1.65;display:block}
.stu h3{margin:0;font-size:1.05em;font-weight:700}
.stu p{margin:0}
.stu .dim{color:var(--lumiverse-text-muted);font-size:.88em}
.stu .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.stu .no{flex-wrap:nowrap}
.stu .g{flex:1;min-width:0}
.stu .cut{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.stu .stack{display:grid;gap:12px}
.stu .gap{display:grid;gap:22px}
.stu .seg{display:flex;border-bottom:1px solid var(--lumiverse-border);margin-bottom:14px}
.stu .seg button{flex:1;border:0;background:none;border-radius:0;border-bottom:3px solid transparent;color:var(--lumiverse-text-muted);padding:8px 4px}
.stu .seg [aria-selected=true]{color:var(--lumiverse-text);border-bottom-color:var(--lumiverse-primary);font-weight:700}
.stu .list{border-top:1px solid var(--lumiverse-border)}
.stu .it{display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--lumiverse-border)}
.stu .it>.g{border:0;background:none;border-radius:0;text-align:left;padding:10px 2px}
.stu .chips{display:flex;flex-wrap:wrap;gap:6px}
.stu .chips button{min-height:36px;padding:4px 11px;border-radius:18px;font-size:.92em}
.stu .chips [aria-pressed=true]{background:var(--lumiverse-primary);color:var(--lumiverse-primary-contrast,#fff);border-color:transparent}
.stu .top{position:sticky;top:0;z-index:3;background:var(--lumiverse-bg);padding:4px 0 8px;box-shadow:0 -18px 0 var(--lumiverse-bg)}
.stu .me{justify-self:end;max-width:88%;background:var(--lumiverse-primary-soft,var(--lumiverse-fill-medium));border-radius:16px 16px 4px 16px;padding:9px 13px;white-space:pre-wrap}
.stu .ai{white-space:pre-wrap}
.stu .chg{border:1px solid var(--lumiverse-border);border-radius:var(--lumiverse-radius-lg,12px);overflow:hidden}
.stu .chg .hd{display:flex;gap:8px;align-items:center;padding:8px 10px 8px 12px;flex-wrap:wrap}
.stu .chg .bx{white-space:pre-wrap;border-top:1px solid var(--lumiverse-border);padding:10px 12px;max-height:180px;overflow:hidden;font-size:.94em}
.stu .chg .bx.all{max-height:none}
.stu .chg.done .bx,.stu .chg.skip .bx{display:none}
.stu .chg button{min-height:36px;padding:4px 12px}
.stu .chg .more{width:100%;border:0;border-top:1px solid var(--lumiverse-border);border-radius:0;background:none;color:var(--lumiverse-text-muted)}
.stu del{color:var(--lumiverse-text-muted);background:var(--lumiverse-danger-015);text-decoration:line-through}
.stu ins{background:var(--lumiverse-success-015);text-decoration:none}
.stu .send{position:sticky;bottom:0;background:var(--lumiverse-bg);padding:10px 0 calc(6px + env(safe-area-inset-bottom));display:grid;grid-template-columns:minmax(0,1fr);gap:8px;z-index:3;box-shadow:0 18px 0 var(--lumiverse-bg)}
.stu .send .chips:not(.open){flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:2px}
.stu .send .chips button{flex:none;white-space:nowrap}
.stu .send .chips.open button{white-space:normal;flex:0 1 auto;text-align:left}
.stu .note{border-radius:var(--lumiverse-radius,8px);background:var(--lumiverse-fill);padding:9px 12px}
.stu .err{background:var(--lumiverse-danger-015)}
.stu .fld{display:grid;gap:6px;border-bottom:1px solid var(--lumiverse-border);padding-bottom:14px}
.stu .fld>.row button{min-height:34px;padding:3px 10px;font-size:.88em}
.stu label.ck{display:flex;gap:10px;align-items:flex-start;padding:8px 0;cursor:pointer}
.stu label.ck input{width:20px;height:20px;margin:3px 0 0;flex:none;accent-color:var(--lumiverse-primary)}
.stu .lb{display:grid;gap:5px;font-weight:600}
.stu .lb>*{font-weight:400}
.stu .wide{display:grid;grid-template-columns:1fr 1fr;gap:26px;align-items:start}
.stu .wide>div{max-height:calc(var(--app-scaled-viewport-height,100dvh) - 210px);overflow:auto;padding:0 6px 0 2px}
.stu .toast{position:sticky;bottom:8px;z-index:5;display:flex;gap:10px;align-items:center;justify-content:space-between;background:var(--lumiverse-text);color:var(--lumiverse-bg);border-radius:12px;padding:6px 8px 6px 14px;margin-top:10px}
.stu .toast button{background:none;border:0;color:inherit;text-decoration:underline;font-weight:700}
@container (max-width:340px){.stu .seg button{font-size:.9em}}
`;
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4M13 20h7"/></svg>';

export function setup(ctx) {
  ctx.dom.addStyle(CSS);
  const root = document.createElement("div"); root.className = "stu";
  const tab = ctx.ui.registerDrawerTab({ id: "studio", title: "내 제작실", shortName: "제작실", description: "AI와 대화하며 캐릭터, 페르소나, 로어북 만들기", keywords: ["제작실", "캐릭터", "페르소나", "로어북"], iconSvg: ICON });
  tab.root.appendChild(root);
  const S = { view: "home", kind: "char", tab: "talk", side: "body", job: null, jobs: null, conns: [], conn: "", need: "", err: "", busy: false, live: null, say: "", open: {}, undo: [], redo: [], toast: null, big: false, form: {}, find: "", rows: null, pick: null, saved: null };
  function el(tag, a, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (k === "value" || k === "checked") n[k] = v; else if (k === "class") n.className = v; else n.setAttribute(k, v === true ? "" : v); }
    n.append(...kids.flat(9).filter((x) => x != null && x !== false && x !== "")); return n;
  }
  const btn = (t, on, cls, x) => el("button", { type: "button", class: cls, onclick: on, ...x }, t);

  /* 서버와 주고받기 */
  let seq = 0; const waits = new Map();
  const call = (msg, ms = 60000) => new Promise((ok, no) => { const req = `r${++seq}${Math.random().toString(36).slice(2, 6)}`, t = setTimeout(() => { waits.delete(req); no(new Error("대답이 없어요. 확장 기능이 켜져 있는지 봐 주세요.")); }, ms); waits.set(req, (m) => { clearTimeout(t); waits.delete(req); m.ok ? ok(m) : no(new Error(m.message)); }); ctx.sendToBackend({ ...msg, req }); });
  const run = async (fn) => { S.err = ""; try { await fn(); } catch (e) { S.err = e.message; draw(); } };
  const offMsg = ctx.onBackendMessage((m) => {
    if (m?.type === "reply") { waits.get(m.req)?.(m); return; }
    if (!S.job) return;
    if (m?.type === "job" && m.job.id === S.job.id) { S.job = { ...m.job, draft: S.job.draft, refs: S.job.refs, opts: S.job.opts }; if (m.fresh) S.live = null; draw(); if (m.fresh) down(); }
    else if (m?.type === "writing" && m.id === S.job.id) { S.live = { text: m.text, think: m.think }; S.busy = true; const n = root.querySelector("#stu-live"); if (n) n.replaceChildren(...liveView()); else draw(); }
    else if (m?.type === "idle" && m.id === S.job.id) { S.live = null; S.busy = false; draw(); }
    else if (m?.type === "error") { S.err = m.message; draw(); }
  });
  let tries = 0, helloT = 0;
  function hello() {
    clearTimeout(helloT);
    call({ type: "home" }, 2500).then((m) => { S.jobs = m.jobs; S.conns = m.connections; S.conn = m.connections.some((c) => c.id === m.prefs.connection) ? m.prefs.connection : ""; S.err = ""; draw(); }).catch((e) => { if (++tries < 12) helloT = setTimeout(hello, 1000); else { S.err = e.message; draw(); } });
    perms();
  }
  const NEED = ["generation", "characters", "personas", "world_books"];
  async function perms() { try { const g = await ctx.permissions.getGranted(); S.need = NEED.filter((p) => !g.includes(p)); } catch { S.need = []; } draw(); }
  async function allow() { try { await ctx.permissions.request(NEED, { reason: "AI에게 글을 부탁하고, 캐릭터·페르소나·로어북을 읽고 저장하기 위해 필요해요. 저장은 저장 버튼을 누를 때만 해요." }); } catch { /* 거절하면 안내를 그대로 둔다 */ } tries = 0; hello(); }

  /* 초안 고치기 */
  let saveT = 0, lastKey = "", lastAt = 0;
  const flush = () => { clearTimeout(saveT); saveT = 0; const j = S.job; if (j) return call({ type: "save", id: j.id, draft: j.draft, refs: j.refs, opts: j.opts }).catch((e) => { S.err = "작업을 저장하지 못했어요. " + e.message; draw(); }); };
  const later = () => { clearTimeout(saveT); saveT = setTimeout(flush, 700); };
  function edit(fn, key) {
    const before = JSON.stringify(S.job.draft); fn(S.job.draft); if (JSON.stringify(S.job.draft) === before) return;
    if (!key || key !== lastKey || Date.now() - lastAt > 1500) { S.undo.push(before); if (S.undo.length > 60) S.undo.shift(); }
    lastKey = key || ""; lastAt = Date.now(); S.redo = []; S.saved = null; later(); marks();
  }
  function step(a, b) { if (!S[a].length) return; S[b].push(JSON.stringify(S.job.draft)); S.job.draft = JSON.parse(S[a].pop()); lastKey = ""; later(); draw(); }
  const marks = () => { const u = root.querySelector("#stu-undo"), r = root.querySelector("#stu-redo"); if (u) u.disabled = !S.undo.length; if (r) r.disabled = !S.redo.length; };
  function use(list) {
    const before = JSON.stringify(S.job.draft), states = {}; let miss = 0, n = 0;
    for (const c of list) { const r = applyChange(S.job.kind, S.job.draft, c); if (r.miss && (c.type !== "patch" || r.miss === c.pairs.length)) { miss++; c.miss = true; continue; } if (r.miss) { miss++; c.miss = true; } S.job.draft = r.draft; c.state = states[c.id] = "done"; n++; }
    if (n) { S.undo.push(before); S.redo = []; S.saved = null; lastKey = ""; clearTimeout(saveT); call({ type: "save", id: S.job.id, draft: S.job.draft, states }).catch((e) => { S.err = e.message; draw(); }); }
    toast(miss ? "바꿀 자리를 못 찾은 곳이 있어요. \"그 칸을 통째로 다시 써 줘\"라고 해 보세요." : `${n > 1 ? n + "곳을" : `"${list[0].label}"을(를)`} 넣었어요`, n ? "되돌리기" : "", () => { step("undo", "redo"); for (const c of list) if (states[c.id]) c.state = "new"; call({ type: "save", id: S.job.id, draft: S.job.draft, states: Object.fromEntries(Object.keys(states).map((k) => [k, "new"])) }).catch(() => {}); draw(); });
  }
  function skip(c) { c.state = "skip"; call({ type: "save", id: S.job.id, states: { [c.id]: "skip" } }).catch(() => {}); draw(); }
  let toastT = 0;
  function toast(text, act, fn) { S.toast = { text, act, fn }; clearTimeout(toastT); toastT = setTimeout(() => { S.toast = null; draw(); }, act ? 8000 : 4500); draw(); }

  /* 이동 */
  async function openJob(id) { await run(async () => { const m = await call({ type: "job", id }); enter(m.job, m.busy); }); }
  function enter(job, busy) { Object.assign(S, { job, view: "job", kind: job.kind, tab: "talk", side: "body", undo: [], redo: [], busy: !!busy, live: busy ? { text: "", think: true } : null, say: "", open: {}, saved: null, err: "", toast: null }); draw(); down(); }
  async function goHome() { if (saveT) await flush(); S.job = null; S.view = "home"; draw(); tries = 0; hello(); }
  function pickFrom(kind, title, on, skipIds = []) { S.pick = { kind, title, on, back: S.view, skipIds }; S.find = ""; S.rows = null; S.view = "pick"; draw(); run(async () => { S.rows = (await call({ type: "library", kind })).rows; draw(); }); }
  async function start(kind, source, extra) { await run(async () => { const m = await call({ type: "create", kind, source, ...extra }); enter(m.job); }); }
  const box = () => { let n = root.parentElement; while (n && n !== document.body) { const o = getComputedStyle(n).overflowY; if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight + 2) return n; n = n.parentElement; } return null; };
  const down = () => requestAnimationFrame(() => { const w = root.querySelector(".wide>div"); const b = w || box(); if (b && S.view === "job" && (S.tab === "talk" || w)) b.scrollTop = b.scrollHeight; });
  function send(text) {
    text = text.trim(); if (!text || S.busy) return; clearTimeout(saveT); S.say = ""; S.busy = true; S.live = { text: "", think: false }; S.tab = "talk";
    run(async () => { try { await call({ type: "save", id: S.job.id, draft: S.job.draft, refs: S.job.refs, opts: S.job.opts }); await call({ type: "ask", id: S.job.id, text, connection: S.conn }); } catch (e) { S.busy = false; S.live = null; S.say = text; throw e; } }); draw(); down();
  }

  /* 첫 화면 */
  const segs = (list, now, on, label) => el("div", { class: "seg", role: "tablist", "aria-label": label }, list.map(([k, t]) => el("button", { type: "button", role: "tab", id: "stu-s-" + k, "aria-selected": String(k === now), onclick: () => on(k) }, t)));
  function home() {
    const jobs = (S.jobs || []).filter((j) => j.kind === S.kind), nm = KN[S.kind];
    return [segs(KINDS, S.kind, (k) => { S.kind = k; draw(); }, "무엇을 만들까요"),
      el("div", { class: "gap" },
        el("div", { class: "stack" }, btn(`새 ${nm} 만들기`, () => { S.form = { words: [] }; S.view = "form"; draw(); }, "go"), btn(`있는 ${nm} 고치기`, () => pickFrom(S.kind, `어떤 ${nm}를 고칠까요?`.replace("로어북를", "로어북을"), (r) => start(S.kind, r.id)))),
        el("div", {}, el("h3", {}, "하던 작업"), S.jobs == null ? el("p", { class: "dim" }, "불러오는 중이에요.") : jobs.length ? el("div", { class: "list" }, jobs.map((j) => el("div", { class: "it" }, el("button", { type: "button", class: "g", onclick: () => openJob(j.id) }, el("b", { class: "cut" }, j.name), el("span", { class: "dim" }, `${j.source ? "저장된 것 고치는 중" : "아직 등록 안 함"}, ${ago(j.at)}`)), sure("del" + j.id, "지우기", () => run(async () => { await call({ type: "delete", id: j.id }); S.jobs = S.jobs.filter((x) => x.id !== j.id); draw(); }))))) : el("p", { class: "dim" }, "아직 없어요. 만들던 것은 여기에 저절로 남아요."), jobs.length ? el("p", { class: "dim" }, `여기서 지워도 루미버스에 저장된 ${nm}는 그대로예요.`.replace("로어북는", "로어북은")) : null),
        el("div", { class: "lb" }, "쓸 AI", conn()))];
  }
  const conn = () => el("select", { id: "stu-conn", "aria-label": "쓸 AI", onchange: (e) => { S.conn = e.target.value; call({ type: "prefs", connection: S.conn }).catch(() => {}); } }, [["", `기본 연결${S.conns.find((c) => c.main) ? ` (${S.conns.find((c) => c.main).name})` : ""}`], ...S.conns.map((c) => [c.id, c.name])].map(([v, t]) => { const o = el("option", { value: v }, t); o.selected = v === S.conn; return o; }));
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "방금" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };
  function sure(key, text, on) { const ask = S.sure === key; return btn(ask ? "정말 지우기" : text, () => { if (ask) { S.sure = ""; on(); } else { S.sure = key; draw(); setTimeout(() => { if (S.sure === key) { S.sure = ""; draw(); } }, 4000); } }, "bare red", { id: "stu-" + key }); }
  function form() {
    const f = S.form, k = S.kind, inp = (key, label, ph, rows) => el("label", { class: "lb" }, label, el(rows ? "textarea" : "input", { id: "stu-f-" + key, rows, placeholder: ph, value: f[key] || "", oninput: (e) => { f[key] = e.target.value; } }));
    const go = async (talk) => { const opts = f.count ? { count: f.count } : undefined; await start(k, null, { name: f.name || "", opts }); if (S.view === "job" && talk) send(brief(k, f)); };
    return [head(`새 ${KN[k]}`, () => { S.view = "home"; draw(); }), el("div", { class: "stack" },
      el("p", { class: "dim" }, "아는 것만 적어도 돼요. 나머지는 AI랑 얘기하면서 정해요."),
      inp("name", k === "book" ? "로어북 이름" : "이름", "나중에 정해도 돼요"),
      k === "book" ? el("div", { class: "lb" }, "항목 수", chips(["5개 이하", "5~10개", "10개 이상"], f.count || "5~10개", (v) => { f.count = v; draw(); }, "count")) : [
        el("div", { class: "lb" }, "성별", chips(["여자", "남자", "그 외"], f.gender, (v) => { f.gender = f.gender === v ? "" : v; draw(); }, "gen")), inp("age", "나이", "예: 22세, 대학교 4학년"),
        el("div", { class: "lb" }, "키워드", Object.entries(WORDS).map(([g, w]) => { const n = f.words.filter((x) => w.includes(x)).length, o = S.open["w" + g]; return el("div", { class: "stack" }, btn(`${o ? "▾" : "▸"} ${g}${n ? ` (${n})` : ""}`, () => { S.open["w" + g] = !o; draw(); }, "bare", { "aria-expanded": String(!!o), style: "text-align:left;padding-left:2px", id: "stu-w-" + g }), o ? chips(w, f.words, (v) => { f.words = f.words.includes(v) ? f.words.filter((x) => x !== v) : [...f.words, v]; draw(); }, g) : null); }))],
      inp("idea", k === "book" ? "어떤 세계관인가요" : "구상", k === "char" ? "예: 말 많고 능글맞은 러닝백. 사실은 거절에 약하다." : k === "persona" ? "예: 뉴욕에서 온 편입생. 겉은 차분한데 할 말은 다 한다." : "예: 미식축구부와 치어리딩부가 중심인 대학교", 4),
      inp("want", "추가 요청", "예: 말투를 특히 살려 줘", 2),
      btn("AI와 시작하기", () => go(true), "go"), btn("빈 채로 시작하기", () => go(false)))];
  }
  const chips = (list, now, on, id) => el("div", { class: "chips" }, list.map((v, i) => btn(v, () => on(v), "", { id: `stu-c-${id}-${i}`, "aria-pressed": String(Array.isArray(now) ? now.includes(v) : now === v) })));
  const head = (t, back, ...x) => el("div", { class: "row no top" }, btn("←", back, "", { "aria-label": "뒤로", id: "stu-back" }), el("h3", { class: "g cut" }, t), x);
  function picker() {
    const p = S.pick, q = S.find.trim().toLowerCase(), rows = (S.rows || []).filter((r) => !p.skipIds.includes(r.id) && (!q || r.name.toLowerCase().includes(q)));
    return [head(p.title, () => { S.view = p.back; draw(); }), el("input", { type: "search", id: "stu-find", placeholder: "이름으로 찾기", "aria-label": "이름으로 찾기", value: S.find, oninput: (e) => { S.find = e.target.value; if (!e.isComposing) draw(); }, oncompositionend: (e) => { S.find = e.target.value; draw(); } }),
      S.rows == null ? el("p", { class: "dim" }, S.err ? "" : "불러오는 중이에요.") : rows.length ? el("div", { class: "list" }, rows.slice(0, 200).map((r) => el("div", { class: "it" }, el("button", { type: "button", class: "g", onclick: () => { S.view = p.back; p.on(r); } }, el("b", { class: "cut" }, r.name), r.sub ? el("span", { class: "dim cut" }, r.sub) : null)))) : el("p", { class: "dim" }, "찾는 이름이 없어요.")];
  }

  /* 대화 */
  const rich = (t) => String(t).split(/(\*\*[^*\n]+\*\*)/).map((x) => (/^\*\*[^*]+\*\*$/.test(x) ? el("b", {}, x.slice(2, -2)) : x));
  function liveView() {
    const t = S.live?.text || ""; if (!t) return [el("span", { class: "dim" }, S.live?.think ? "생각하고 있어요…" : "AI에게 보냈어요…")];
    const out = []; let on = "";
    for (const l of t.split("\n")) { const m = /\[\[\s*(칸|고치기|항목|삭제)\s*[:：]\s*(.+?)\s*\]\]/.exec(l); if (m) { on = m[2]; continue; } if (/\[\[\s*끝\s*\]\]/.test(l)) { out.push(`✓ ${on}`); on = ""; continue; } if (!on) out.push(l); }
    if (on) out.push(`✎ ${on} 쓰는 중… (${t.length.toLocaleString()}자)`);
    return [out.join("\n").trim()];
  }
  function changeCard(c) {
    const body = c.type === "patch" ? c.pairs.flatMap(([a, b], i) => [i ? "\n\n" : "", el("del", {}, a), b ? "\n" : "", b ? el("ins", {}, b) : ""]) : c.type === "drop" ? ["이 항목을 지워요."] : c.type === "entry" ? [`${c.rename ? `새 이름: ${c.rename}\n` : ""}${c.key ? `키워드: ${c.key.join(", ")}\n` : ""}${c.constant ? "항상 켜기\n" : ""}${c.content || ""}`] : [c.text];
    const long = c.type !== "drop" && (c.text || c.content || JSON.stringify(c.pairs || "")).length > 260, all = S.open[c.id], kindT = c.type === "drop" ? "삭제" : c.type === "patch" ? "일부 고침" : c.type === "entry" ? "항목" : "새 글";
    return el("div", { class: `chg ${c.state}` }, el("div", { class: "hd" }, el("span", { class: "g" }, el("b", {}, c.label), " ", el("span", { class: "dim" }, c.state === "done" ? "넣었어요" : c.state === "skip" ? "안 쓰기로 했어요" : kindT)), c.state === "new" ? [btn("안 쓰기", () => skip(c), "bare", { id: "stu-no-" + c.id }), btn("넣기", () => use([c]), "go", { id: "stu-ok-" + c.id })] : btn("다시 넣기", () => use([c]), "bare", { id: "stu-ok-" + c.id })),
      c.cut ? el("div", { class: "bx all red" }, "글이 중간에 끊긴 것 같아요. 넣기 전에 끝부분을 확인해 주세요.") : null, c.miss && c.state === "new" ? el("div", { class: "bx all red" }, "지금 글에서 바꿀 자리를 못 찾았어요.") : null,
      el("div", { class: "bx" + (all || !long ? " all" : "") }, body), long && c.state === "new" ? btn(all ? "접기" : "전체 보기", () => { S.open[c.id] = !all; draw(); }, "more", { id: "stu-more-" + c.id }) : null);
  }
  const TIPS = {
    char: ["지금까지 얘기한 걸로 전부 써 줘", "빠진 설정을 물어봐 줘", "설정끼리 부딪히는 곳을 찾아 줘", "첫 메시지를 써 줘", "말투 예시 대사 5개만 보여 줘", "이 캐릭터에 맞는 상태창 항목을 만들어 줘", "그림 그릴 때 쓸 변하지 않는 외모만 영어 태그로 뽑아 줘", "여러 상황의 그림 태그를 10개 만들어 줘", "목소리를 고를 때 쓸 음색과 말하는 방식을 설명해 줘"],
    persona: ["지금까지 얘기한 걸로 전부 써 줘", "빠진 설정을 물어봐 줘", "설정끼리 부딪히는 곳을 찾아 줘", "더 짧게 줄여 줘"],
    book: ["지금까지 얘기한 걸로 항목을 만들어 줘", "더 필요한 항목이 있는지 봐 줘", "키워드를 다시 골라 줘", "겹치는 항목을 찾아 줘"],
  };
  function talk() {
    const j = S.job, fine = matchMedia("(pointer:fine)").matches;
    const last = [...j.chat].reverse().find((m) => !m.me);
    return el("div", { class: "stack" },
      j.chat.length ? null : el("p", { class: "dim" }, j.source ? "무엇을 고칠까요? 그냥 말하듯이 적으면 돼요. 바뀐 글은 확인하고 넣기를 눌러야 들어가요." : "만들고 싶은 걸 편하게 말해 보세요. AI가 쓴 글은 넣기를 눌러야 들어가요."),
      j.chat.map((m) => m.me ? el("div", { class: "me" }, m.text) : el("div", { class: "stack" }, m.text ? el("div", { class: "ai" }, rich(m.text)) : null, (m.changes || []).map(changeCard), (m.changes || []).filter((c) => c.state === "new").length > 1 ? btn(`${m.changes.filter((c) => c.state === "new").length}개 모두 넣기`, () => use(m.changes.filter((c) => c.state === "new")), "go", { id: "stu-all-" + m.id }) : null, m.note ? el("p", { class: "dim" }, m.note) : null, m.error ? el("div", { class: "note err" }, m.error) : null, m === last && m.error && !S.busy ? btn("다시 보내기", () => { const i = j.chat.indexOf(m), me = j.chat.slice(0, i).reverse().find((x) => x.me); if (me) send(me.text); }) : null)),
      S.busy ? el("div", { class: "ai", id: "stu-live", role: "status" }, liveView()) : null,
      el("div", { class: "send" }, S.busy ? null : el("div", { class: "chips" + (S.open.tips ? " open" : "") }, btn(S.open.tips ? "접기" : "예시 모두", () => { S.open.tips = !S.open.tips; draw(); }, "bare", { id: "stu-tips" }), TIPS[j.kind].map((t, i) => btn(t, () => { S.say = t; draw(); root.querySelector("#stu-say")?.focus(); }, "", { id: "stu-tip-" + i }))),
        el("div", { class: "row no", style: "align-items:flex-end" }, el("textarea", { id: "stu-say", rows: 2, "aria-label": "AI에게 할 말", placeholder: "AI에게 할 말", value: S.say, oninput: (e) => { S.say = e.target.value; }, onkeydown: (e) => { if (fine && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(S.say); } } }), S.busy ? btn("멈추기", () => call({ type: "stop", id: j.id }).catch(() => {}), "", { id: "stu-stop", style: "flex:none" }) : btn("보내기", () => send(S.say), "go", { id: "stu-send", style: "flex:none" }))));
  }

  /* 내용 */
  const askFor = (t) => { S.say = t; S.tab = "talk"; draw(); root.querySelector("#stu-say")?.focus(); };
  function area(id, label, val, on, rows, askText, extra) {
    const n = el("span", { class: "dim" }, `${val.length.toLocaleString()}자`);
    return el("div", { class: "fld" }, el("div", { class: "row" }, el("label", { for: id, class: "g" }, el("b", {}, label), " ", n), extra, askText ? btn("AI에게 부탁", () => askFor(askText), "bare", { id: id + "-ask" }) : null), el(rows ? "textarea" : "input", { id, rows, value: val, oninput: (e) => { on(e.target.value); n.textContent = `${e.target.value.length.toLocaleString()}자`; } }));
  }
  const ROWS = { description: 14, first_mes: 9, mes_example: 7, system_prompt: 7, post_history_instructions: 6 };
  function body() {
    const j = S.job, d = j.draft, k = j.kind;
    return el("div", { class: "stack" }, FIELDS[k].map(([f, l]) => area("stu-d-" + f, l, d[f], (v) => edit((x) => { x[f] = v; }, f), f === "name" || f === "title" ? 0 : k === "book" ? 2 : ROWS[f] || 4, f === "name" || k === "book" ? "" : `${l} 칸을 `)),
      k === "char" ? [d.alts.map((t, i) => area("stu-a-" + i, `대체 첫인사 ${i + 1}`, t, (v) => edit((x) => { x.alts[i] = v; }, "a" + i), 7, `대체 첫인사 ${i + 1}을 `, btn("빼기", () => { edit((x) => { x.alts.splice(i, 1); }); toast("대체 첫인사를 뺐어요", "되돌리기", () => step("undo", "redo")); }, "bare red", { id: "stu-ax-" + i }))), btn("대체 첫인사 추가", () => { edit((x) => { x.alts.push(""); }); draw(); }, "", { id: "stu-aadd" })] : null,
      k === "book" ? [el("h3", {}, `항목 ${d.entries.length}개`), el("div", { class: "list" }, d.entries.map(entry)), btn("항목 추가", () => { const e = { id: lid(), src: null, comment: "", key: [], content: "", constant: false, disabled: false }; edit((x) => { x.entries.push(e); }); S.open[e.id] = true; draw(); root.querySelector(`#stu-e-${e.id}-n`)?.focus(); }, "", { id: "stu-eadd" })] : null);
  }
  function entry(e) {
    const o = S.open[e.id], id = "stu-e-" + e.id, set = (k, v, key) => edit((x) => { const t = x.entries.find((y) => y.id === e.id); if (t) t[k] = v; }, key);
    return el("div", { style: "border-bottom:1px solid var(--lumiverse-border)" }, el("div", { class: "it", style: "border:0" }, el("button", { type: "button", class: "g", id, "aria-expanded": String(!!o), onclick: () => { S.open[e.id] = !o; draw(); } }, el("b", { class: "cut" }, `${o ? "▾" : "▸"} ${e.comment || "이름 없는 항목"}`), o ? null : el("span", { class: "dim cut" }, `${e.disabled ? "꺼짐, " : ""}${e.constant ? "항상 켜기" : e.key.join(", ") || "키워드 없음"}`))),
      o ? el("div", { class: "stack", style: "padding:0 0 14px" }, el("label", { class: "lb" }, "이름", el("input", { id: id + "-n", value: e.comment, oninput: (x) => set("comment", x.target.value, e.id + "n") })), el("label", { class: "lb" }, "키워드 (쉼표로 구분)", el("input", { id: id + "-k", value: e.key.join(", "), onchange: (x) => set("key", x.target.value.split(",").map((y) => y.trim()).filter(Boolean)) })), el("label", { class: "lb" }, "내용", el("textarea", { id: id + "-c", rows: 7, value: e.content, oninput: (x) => set("content", x.target.value, e.id + "c") })),
        el("div", { class: "row" }, el("label", { class: "ck" }, el("input", { type: "checkbox", id: id + "-a", checked: e.constant, onchange: (x) => set("constant", x.target.checked) }), "항상 켜기"), el("label", { class: "ck" }, el("input", { type: "checkbox", id: id + "-o", checked: !e.disabled, onchange: (x) => set("disabled", !x.target.checked) }), "사용"), el("span", { class: "g" }), btn("AI에게 부탁", () => askFor(`"${e.comment}" 항목을 `), "bare"), btn("빼기", () => { edit((x) => { x.entries = x.entries.filter((y) => y.id !== e.id); }); toast(`"${e.comment || "이름 없는 항목"}"을(를) 뺐어요`, "되돌리기", () => step("undo", "redo")); }, "bare red"))) : null);
  }

  /* 참고와 방식 */
  function refs() {
    const j = S.job, o = j.opts, setO = (k, v) => { o[k] = v; later(); draw(); };
    const addRef = (kind) => pickFrom(kind, `참고할 ${KN[kind]}`, (r) => { j.refs.push({ rid: lid(), type: kind, id: r.id, name: r.name }); later(); draw(); }, [...j.refs.filter((r) => r.type === kind).map((r) => r.id), ...(kind === j.kind && j.source ? [j.source] : [])]);
    return el("div", { class: "gap" },
      el("div", { class: "stack" }, el("h3", {}, "참고 자료"), el("p", { class: "dim" }, "켜 둔 자료는 AI가 답할 때마다 같이 읽어요. 많을수록 값이 올라가고, 원본은 안 바뀌어요."),
        j.refs.length ? el("div", { class: "list" }, j.refs.map((r, i) => { const key = r.rid || r.id || i, op = S.open["r" + key]; return el("div", { style: "border-bottom:1px solid var(--lumiverse-border)" }, el("div", { class: "it", style: "border:0" }, el("label", { class: "ck g" }, el("input", { type: "checkbox", id: "stu-r-" + key, checked: r.on !== false, onchange: (e) => { r.on = e.target.checked; later(); } }), el("span", {}, r.name || "메모", " ", el("span", { class: "dim" }, r.type === "text" ? "붙여넣은 글" : KN[r.type] + (r.entries ? ` 항목 ${r.entries.length}개만` : "")))), r.type === "text" || r.type === "book" ? btn(op ? "접기" : r.type === "book" ? "항목 고르기" : "열기", () => { S.open["r" + key] = !op; draw(); if (!op && r.type === "book" && !S["re" + r.id]) run(async () => { S["re" + r.id] = (await call({ type: "entries", book: r.id })).rows; draw(); }); }, "bare", { id: "stu-ro-" + key }) : null, btn("빼기", () => { j.refs.splice(i, 1); later(); draw(); }, "bare red", { id: "stu-rx-" + key })),
          op && r.type === "text" ? el("div", { class: "stack", style: "padding:0 0 12px" }, el("input", { id: "stu-rn-" + key, "aria-label": "자료 이름", placeholder: "자료 이름", value: r.name, oninput: (e) => { r.name = e.target.value; later(); } }), el("textarea", { id: "stu-rt-" + key, "aria-label": "자료 내용", placeholder: "위키나 메모를 여기에 붙여넣어요", rows: 8, value: r.text || "", oninput: (e) => { r.text = e.target.value; later(); } })) : null,
          op && r.type === "book" ? el("div", { style: "padding:0 0 10px 8px" }, S["re" + r.id] ? S["re" + r.id].map((e) => { const on = r.entries ? r.entries.includes(e.id) : !e.off; return el("label", { class: "ck" }, el("input", { type: "checkbox", id: `stu-re-${key}-${e.id}`, checked: on, onchange: (x) => { r.entries ||= S["re" + r.id].filter((y) => !y.off).map((y) => y.id); r.entries = x.target.checked ? [...r.entries, e.id] : r.entries.filter((y) => y !== e.id); later(); draw(); } }), e.name); }) : el("p", { class: "dim" }, "불러오는 중이에요.")) : null); })) : null,
        el("div", { class: "chips" }, KINDS.map(([k, n]) => btn("+ " + n, () => addRef(k), "", { id: "stu-add-" + k })), btn("+ 글 붙여넣기", () => { const rid = lid(); j.refs.push({ rid, type: "text", name: "", text: "" }); S.open["r" + rid] = true; later(); draw(); root.querySelector("#stu-rt-" + rid)?.focus(); }, "", { id: "stu-add-text" }))),
      el("div", { class: "stack" }, el("h3", {}, "쓰는 방식"),
        el("label", { class: "ck" }, el("input", { type: "checkbox", id: "stu-inv", checked: !o.invent, onchange: (e) => setO("invent", !e.target.checked) }), el("span", {}, "내가 말하지 않은 설정은 지어내지 않기", el("span", { class: "dim", style: "display:block" }, "짐작한 건 (추측)이라고 표시해요."))),
        el("div", { class: "lb" }, "분량", chips(["짧게", "보통", "자세히"], o.size, (v) => setO("size", v), "size")), el("div", { class: "lb" }, "모양", chips(["목록형", "서술형"], o.form || "목록형", (v) => setO("form", v), "form")),
        j.kind === "book" ? el("div", { class: "lb" }, "항목 수", chips(["5개 이하", "5~10개", "10개 이상"], o.count || "5~10개", (v) => setO("count", v), "cnt")) : j.kind === "char" ? el("div", { class: "lb" }, "대사", chips(["영어와 한국어 뜻", "한국어", "영어"], o.talk, (v) => setO("talk", v), "talk")) : null,
        el("div", { class: "lb" }, "쓸 AI", conn())),
      j.chat.length ? el("div", {}, S.sure === "chat" ? btn("정말 대화 비우기", () => { S.sure = ""; run(async () => { await call({ type: "clear_chat", id: j.id }); j.chat = []; draw(); }); }, "bare red", { id: "stu-chat" }) : btn("대화 비우기", () => { S.sure = "chat"; draw(); }, "bare red", { id: "stu-chat" }), el("p", { class: "dim" }, "만든 내용은 그대로 남아요. 대화가 길어져 엉뚱한 답을 할 때 써요.")) : null);
  }

  /* 저장 */
  async function save(x = {}) {
    if (S.saving) return; S.saving = true; S.ask = null; S.toast = null; draw(); clearTimeout(saveT);
    try { const m = await call({ type: "publish", id: S.job.id, draft: S.job.draft, ...x }, 180000); if (m.conflict) S.ask = { conflict: m.conflict }; else if (m.gone) S.ask = { gone: true }; else { S.job = { ...m.job, refs: S.job.refs, opts: S.job.opts }; S.saved = m.none ? null : { made: !!m.job.saved?.made }; if (m.none) S.err = "바뀐 곳이 없어요."; else S.err = ""; } }
    catch (e) { S.err = "저장하다가 멈췄어요. " + e.message + " 만든 글은 여기에 그대로 있어요."; try { const m = await call({ type: "job", id: S.job.id }); S.job = { ...m.job, refs: S.job.refs, opts: S.job.opts }; } catch { /* 지금 화면의 글을 그대로 둔다 */ } }
    S.saving = false; draw();
  }
  function store() {
    const j = S.job, nm = KN[j.kind], to = nm === "로어북" ? "로어북을" : nm + "를", list = j.source && j.base ? changed(j.kind, j.base, j.draft) : [], made = S.saved;
    return el("div", { class: "stack" },
      made ? el("div", { class: "note", role: "status" }, el("b", {}, made.made ? `새 ${to} 등록했어요` : "원본에 저장했어요"), el("p", { class: "dim" }, made.made ? `루미버스의 ${nm} 목록에 있어요.` : "이미 시작한 채팅에도 다음 답장부터 새 글이 쓰여요. 첫 메시지는 새 채팅부터 바뀌어요.")) : null,
      S.ask?.conflict ? el("div", { class: "note err stack" }, el("b", {}, "그사이 루미버스에서 바뀐 곳이 있어요"), el("p", {}, `${S.ask.conflict.join(", ")}: 저장하면 지금 여기 있는 글로 바뀌어요.`), el("div", { class: "row" }, btn("여기 글로 저장", () => save({ force: true }), "go", { id: "stu-force" }), btn("그만두기", () => { S.ask = null; draw(); }))) : null,
      S.ask?.gone ? el("div", { class: "note err stack" }, el("b", {}, "원본이 지워졌어요"), btn(`새 ${nm}로 등록`.replace("로어북로", "로어북으로"), () => save({ asNew: true }), "go")) : null,
      j.source ? [el("h3", {}, list.length ? `바뀐 곳 ${list.length}개` : "바뀐 곳이 없어요"), list.length ? el("div", { class: "list" }, list.map((c, i) => { const o = S.open["c" + i]; return el("div", { style: "border-bottom:1px solid var(--lumiverse-border)" }, el("div", { class: "it", style: "border:0" }, el("button", { type: "button", class: "g", id: "stu-c" + i, "aria-expanded": String(!!o), onclick: () => { S.open["c" + i] = !o; draw(); } }, `${o ? "▾" : "▸"} `, el("b", {}, c.label), " ", el("span", { class: "dim" + (c.op === "삭제" ? " red" : "") }, c.op))), o ? el("div", { style: "padding:0 0 12px;white-space:pre-wrap;font-size:.94em" }, lineDiff(c.from, c.to).map(([op, l]) => el("div", { class: op === "…" ? "dim" : "" }, op === "-" ? el("del", {}, l || " ") : op === "+" ? el("ins", {}, l || " ") : op === "…" ? "…" : l || " "))) : null); })) : null,
        btn(S.saving ? "저장하는 중이에요" : `원본 ${nm}에 저장`, () => save(), "go", { id: "stu-save", disabled: S.saving || !list.length }),
        j.backup ? el("div", {}, btn("마지막 저장 되돌리기", () => run(async () => { S.saving = true; draw(); try { const m = await call({ type: "undo_save", id: j.id }, 180000); S.job = { ...m.job, refs: j.refs, opts: j.opts }; S.saved = null; toast("저장하기 전으로 되돌렸어요"); } finally { S.saving = false; draw(); } }), "", { id: "stu-unsave", disabled: S.saving }), el("p", { class: "dim" }, "원본을 저장 직전 글로 되돌려요.")) : null,
        el("div", {}, btn(`복사본으로 새로 등록`, () => save({ asNew: true }), "bare", { id: "stu-copynew", disabled: S.saving }), j.kind === "char" ? el("p", { class: "dim" }, "복사본에는 프로필 사진과 정규식, 연결된 로어북이 안 따라가요.") : null)]
        : [el("p", { class: "dim" }, `지금은 이 작업실에만 있어요. 등록하면 루미버스 ${nm} 목록에 새로 생겨요.`), el("div", {}, FIELDS[j.kind].map(([k, l]) => el("div", { class: "row no" }, el("span", { class: "g" }, l), el("span", { class: "dim" }, j.draft[k].trim() ? `${j.draft[k].length.toLocaleString()}자` : "비어 있음"))), j.kind === "book" ? el("div", { class: "row no" }, el("span", { class: "g" }, "항목"), el("span", { class: "dim" }, `${j.draft.entries.length}개`)) : null), btn(S.saving ? "등록하는 중이에요" : `새 ${nm}로 등록`.replace("로어북로", "로어북으로"), () => save(), "go", { id: "stu-save", disabled: S.saving || !j.draft.name.trim() }), j.draft.name.trim() ? null : el("p", { class: "dim" }, "먼저 내용에서 이름을 적어 주세요.")],
      j.kind === "book" && j.source ? el("div", { class: "stack" }, btn("캐릭터에 연결하기", () => pickFrom("char", "어느 캐릭터에 연결할까요?", (r) => run(async () => { draw(); const m = await call({ type: "attach", book: j.source, character: r.id }); toast(`${m.name}에 연결했어요`); })), "", { id: "stu-attach" }), el("p", { class: "dim" }, "연결하면 그 캐릭터와 채팅할 때 이 로어북이 쓰여요.")) : null,
      btn("글 전체 복사", () => navigator.clipboard.writeText(plainCopy(j.kind, j.draft)).then(() => toast("복사했어요"), () => toast("복사하지 못했어요")), "bare", { id: "stu-copy" }));
  }
  let modal = null;
  function bigger() { if (modal) { modal.dismiss(); return; } modal = ctx.ui.showModal({ title: "내 제작실", width: 1180, maxHeight: 960, persistent: true }); modal.root.appendChild(root); S.big = true; modal.onDismiss(() => { modal = null; S.big = false; tab.root.appendChild(root); draw(); }); draw(); down(); }
  function work() {
    const j = S.job, wide = root.clientWidth >= 760, tabs = [["body", "내용"], ["refs", "참고"], ["store", "저장"]], V = { talk, body, refs, store };
    const bar = head(j.draft.name || `새 ${KN[j.kind]}`, goHome, btn("↶", () => step("undo", "redo"), "", { id: "stu-undo", "aria-label": "되돌리기", title: "되돌리기", disabled: !S.undo.length }), btn("↷", () => step("redo", "undo"), "", { id: "stu-redo", "aria-label": "다시 하기", title: "다시 하기", disabled: !S.redo.length }));
    if (wide) return [bar, el("div", { class: "wide" }, el("div", {}, talk()), el("div", {}, segs(tabs, S.side, (k) => { S.side = k; draw(); }, "보기"), V[S.side]()))];
    return [bar, segs([["talk", "대화"], ...tabs], S.tab, (k) => { S.tab = k; draw(); if (k === "talk") down(); }, "보기"), V[S.tab]()];
  }
  let composing = false, waiting = false;
  root.addEventListener("compositionstart", () => { composing = true; }); root.addEventListener("compositionend", () => { composing = false; if (waiting) { waiting = false; setTimeout(draw, 0); } });
  function draw() {
    if (composing) { waiting = true; return; } // 한글을 조합하는 동안에는 다시 그리지 않는다
    const a = document.activeElement, id = root.contains(a) ? a.id : "", sel = id && "selectionStart" in a ? [a.selectionStart, a.selectionEnd] : null, b = box(), y = b?.scrollTop, panes = [...root.querySelectorAll(".wide>div")].map((n) => n.scrollTop);
    const small = innerWidth < 860;
    const page = S.view === "home" ? home() : S.view === "form" ? form() : S.view === "pick" ? picker() : work();
    root.replaceChildren(...[S.need?.length ? el("div", { class: "note stack", style: "margin-bottom:14px" }, el("b", {}, "처음 한 번 허용이 필요해요"), el("p", { class: "dim" }, "AI에게 부탁하고, 캐릭터·페르소나·로어북을 읽고 저장하는 데 써요."), btn("허용하기", allow, "go", { id: "stu-allow" })) : null,
      small && !S.big ? null : el("div", { class: "row", style: "justify-content:flex-end;position:relative;z-index:4" }, btn(S.big ? "작게 보기" : "크게 보기", bigger, "bare", { id: "stu-big" })), S.err ? el("div", { class: "note err", role: "alert", style: "margin-bottom:12px" }, S.err) : null, ...page.flat(), S.toast ? el("div", { class: "toast", role: "status" }, el("span", {}, S.toast.text), S.toast.act ? btn(S.toast.act, () => { const f = S.toast.fn; S.toast = null; clearTimeout(toastT); f(); draw(); }, "", { id: "stu-toast" }) : null) : null].filter(Boolean));
    root.querySelectorAll(".wide>div").forEach((n, i) => { n.scrollTop = panes[i] || 0; });
    const nb = box(); if (nb && y != null) nb.scrollTop = y;
    if (id) { const n = root.querySelector("#" + CSS_ESC(id)); if (n) { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) try { n.setSelectionRange(...sel); } catch { /* 숫자 칸 */ } } }
  }
  const CSS_ESC = (s) => (window.CSS?.escape ? window.CSS.escape(s) : s);
  let w0 = 0; const ro = new ResizeObserver(() => { const w = root.clientWidth >= 760; if (w !== w0) { w0 = w; if (S.view === "job") draw(); } }); ro.observe(root);
  const offTab = tab.onActivate(() => { if (S.view === "home") { tries = 0; hello(); } });
  let menu = null; try { menu = ctx.ui.registerInputBarAction({ id: "studio", label: "제작실", iconSvg: ICON }); menu.onClick(() => tab.activate()); } catch { /* 옆 메뉴로도 열 수 있다 */ }
  draw(); hello();
  return () => { if (saveT) flush(); clearTimeout(helloT); clearTimeout(toastT); offMsg?.(); offTab?.(); ro.disconnect(); modal?.dismiss(); menu?.destroy?.(); tab.destroy(); };
}
