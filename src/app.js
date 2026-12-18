/* Dispatch Duel: GUI for the transportation problem (initial solution only). */
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = v => Number(v).toLocaleString("en-US", { maximumFractionDigits: 4 });
  const showCost = c => c >= TP.BIG ? "M" : num(c);

  const METHODS = [
    { key: "northwest", who: "the rookie", name: "Northwest Corner", short: "NW", color: "var(--nw)",
      rule: "Fill the top-left open cell, then move right or down." },
    { key: "leastcost", who: "the bargain hunter", name: "Least Cost", short: "LC", color: "var(--lc)",
      rule: "Fill the cheapest open cell." },
    { key: "vogel", who: "the strategist", name: "Vogel's Approximation", short: "VAM", color: "var(--vam)",
      rule: "Find the line with the largest penalty, fill its cheapest cell." }
  ];

  // ---------- state ----------
  let state = null;      // { problem:{sources,dests,supply,demand,cost(strings)}, method, step, sample }
  let solved = null;     // last valid solveAll() output
  let timer = null;

  function fromSample(s) {
    return { sources: s.sources.slice(), dests: s.dests.slice(), supply: s.supply.map(String),
             demand: s.demand.map(String), cost: s.cost.map(r => r.map(String)) };
  }

  // ---------- parsing ----------
  function parse(p) {
    const bad = [];
    const n0 = (v, id) => { const t = String(v).trim(); const x = Number(t);
      if (t === "" || !isFinite(x) || x < 0) { bad.push(id); return 0; } return x; };
    const c0 = (v, id) => { const t = String(v).trim().toUpperCase();
      if (t === "M") return TP.BIG; const x = Number(t);
      if (t === "" || !isFinite(x)) { bad.push(id); return 0; } return x; };
    const out = {
      sources: p.sources.map((s, i) => s.trim() || "S" + (i + 1)),
      dests: p.dests.map((s, j) => s.trim() || "D" + (j + 1)),
      supply: p.supply.map((v, i) => n0(v, "s" + i)),
      demand: p.demand.map((v, j) => n0(v, "d" + j)),
      cost: p.cost.map((r, i) => r.map((v, j) => c0(v, "c" + i + "_" + j)))
    };
    const S = out.supply.reduce((a, b) => a + b, 0), D = out.demand.reduce((a, b) => a + b, 0);
    if (!bad.length && (S === 0 || D === 0)) bad.push("total");
    return { out, bad };
  }

  // ---------- solve + render everything ----------
  function solve() {
    const { out, bad } = parse(state.problem);
    document.querySelectorAll(".grid input.bad").forEach(e => e.classList.remove("bad"));
    bad.forEach(id => { const e = $("in-" + id); if (e) e.classList.add("bad"); });
    $("err").textContent = bad.length ? (bad[0] === "total" ? "Supply and demand must be more than zero."
      : "Fix the red cells: use numbers 0 or more (M for a blocked route).") : "";
    if (!bad.length) solved = TP.solveAll(out);
    renderBalance();
    if (!solved) return;
    const steps = cur().steps.length;
    if (state.step > steps) state.step = steps;
    renderCrew(); renderStep(); renderDuel(); save();
  }
  const cur = () => solved[state.method];

  function renderBalance() {
    if (!solved) return;
    const b = solved.balanced, pill = $("balance");
    pill.className = "pill" + (b.dummy ? " warn" : "");
    pill.textContent = b.dummy
      ? `${num(b.totalSupply)} ≠ ${num(b.totalDemand)} · dummy ${b.dummy.kind === "col" ? "destination" : "source"} of ${num(b.dummy.amount)} added`
      : `Balanced · ${num(b.totalSupply)} = ${num(b.totalDemand)}`;
  }

  function winners() {
    const t = METHODS.map(m => solved[m.key].total), min = Math.min(...t);
    return METHODS.filter(m => solved[m.key].total === min).map(m => m.key);
  }

  function renderCrew() {
    const w = winners();
    $("crew").innerHTML = METHODS.map(m => `
      <button class="who" role="tab" type="button" data-m="${m.key}" aria-selected="${state.method === m.key}">
        <span class="dot" style="background:${m.color}"></span><b>${m.name}</b>
        <span class="cost">${showCost(solved[m.key].total)}${w.includes(m.key) ? '<span class="crown">' + (w.length > 1 ? "tied best" : "cheapest") + "</span>" : ""}</span>
        <small>${m.who}</small>
      </button>`).join("");
  }

  // ---------- step view ----------
  function snapshot() {
    // What the table looks like after `state.step` allocations.
    const b = solved.balanced, r = cur();
    if (state.step === 0) return { x: b.supply.map(() => b.demand.map(() => null)), s: b.supply.slice(), d: b.demand.slice(),
      rowDone: b.supply.map(() => false), colDone: b.demand.map(() => false), step: null };
    const st = r.steps[state.step - 1];
    return { x: st.x, s: st.supplyLeft, d: st.demandLeft, rowDone: st.rowDone, colDone: st.colDone, step: st };
  }

  function renderStep() {
    const b = solved.balanced, r = cur(), snap = snapshot(), st = snap.step, m = METHODS.find(k => k.key === state.method);
    const total = r.steps.length;
    $("stepno").textContent = state.step === 0 ? `${m.name} · ready` : `Step ${state.step} of ${total}`;
    let move, why;
    if (!st) { move = "Press ▶ to start"; why = "Rule: " + m.rule; }
    else {
      const from = esc(b.sources[st.i]), to = esc(b.dests[st.j]);
      const sBefore = st.supplyLeft[st.i] + st.qty, dBefore = st.demandLeft[st.j] + st.qty;
      move = `${from} → ${to} <b>${num(st.qty)}</b> × ${showCost(st.cost)} = <b>${showCost(st.qty * st.cost)}</b>`;
      const reason = state.method === "northwest" ? "top-left open cell"
        : state.method === "leastcost" ? `cheapest open cell (${showCost(st.cost)})`
        : st.penalties ? `largest penalty ${showCost(st.penalties.pick.kind === "row" ? st.penalties.row[st.penalties.pick.idx] : st.penalties.col[st.penalties.pick.idx])} on ${esc(st.penalties.pick.kind === "row" ? b.sources[st.penalties.pick.idx] : b.dests[st.penalties.pick.idx])}, its cheapest cell`
        : "one line left, cheapest cell first";
      const out = st.crossed.length === 2 ? "all done" : st.crossed[0] === "row" ? `${from} empty` : `${to} full`;
      why = `Why: ${reason} · min(${num(sBefore)}, ${num(dBefore)}) = ${num(st.qty)} · ${out}` +
        (st.degenerate ? " · both ran out, 0 kept as a basic cell" : "");
      if (state.step === total) why += ` · <b>total ${showCost(r.total)}</b>`;
    }
    $("move").innerHTML = move; $("why").innerHTML = why;
    $("tabinfo").textContent = state.step === total ? `Total ${showCost(r.total)}` : `So far ${showCost(costSoFar(snap.x))}`;
    $("log").innerHTML = ['<li><button type="button" data-s="0"' + (state.step === 0 ? ' aria-current="step"' : "") + ">Start</button></li>"]
      .concat(r.steps.map((s, k) => `<li><button type="button" data-s="${k + 1}"${state.step === k + 1 ? ' aria-current="step"' : ""} title="${esc(b.sources[s.i])} → ${esc(b.dests[s.j])}">${k + 1}. ${esc(b.sources[s.i])} → ${esc(b.dests[s.j])}: ${num(s.qty)}</button></li>`)).join("");
    const curBtn = $("log").querySelector("[aria-current]");
    if (curBtn) curBtn.parentElement.parentElement.scrollLeft = curBtn.parentElement.offsetLeft - 40;
    renderTableau(snap);
    drawMap();
    $("playicon").innerHTML = timer ? '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>' : '<path d="M7 5v14l12-7z"/>';
    $("play").setAttribute("aria-label", timer ? "Pause" : "Play");
  }

  function costSoFar(x) {
    const c = solved.balanced.cost; let t = 0;
    x.forEach((row, i) => row.forEach((q, j) => { if (q) t += q * c[i][j]; }));
    return t;
  }

  function renderTableau(snap) {
    const b = solved.balanced, st = snap.step, pen = st && st.penalties, isV = state.method === "vogel";
    // Vogel: show the penalties that chose the step on screen (at the start, those for step 1).
    const nextSt = cur().steps[state.step], showPen = !isV ? null : st ? st.penalties : (nextSt && nextSt.penalties) || null;
    $("penkey").hidden = !showPen;
    const dr = b.dummy && b.dummy.kind === "row" ? b.dummy.index : -1, dc = b.dummy && b.dummy.kind === "col" ? b.dummy.index : -1;
    let h = "<thead><tr><th></th>" + b.dests.map((d, j) => `<th class="${j === dc ? "dummy" : ""}">${esc(d)}</th>`).join("") +
      "<th>Supply</th>" + (showPen ? "<th>Penalty</th>" : "") + "</tr></thead><tbody>";
    b.sources.forEach((s, i) => {
      h += `<tr><th class="name ${i === dr ? "dummy" : ""}">${esc(s)}</th>`;
      b.dests.forEach((_, j) => {
        const q = snap.x[i][j], done = snap.rowDone[i] || snap.colDone[j], now = st && st.i === i && st.j === j;
        const cls = [q !== null ? (q === 0 ? "zero" : "x") : "", done && q === null ? "done" : "", now ? "now" : ""].join(" ");
        h += `<td class="${cls}"><span class="c">${showCost(b.cost[i][j])}</span>${q !== null ? num(q) : ""}</td>`;
      });
      h += `<td class="side">${snap.s[i] !== b.supply[i] ? "<s>" + num(b.supply[i]) + "</s>" : ""}${num(snap.s[i])}</td>`;
      if (showPen) h += `<td class="pen ${showPen.pick.kind === "row" && showPen.pick.idx === i ? "pick" : ""}">${showPen.row[i] === null ? "" : showCost(showPen.row[i])}</td>`;
      h += "</tr>";
    });
    h += "<tr><th class='name'>Demand</th>" + b.dests.map((_, j) => `<td class="side">${snap.d[j] !== b.demand[j] ? "<s>" + num(b.demand[j]) + "</s>" : ""}${num(snap.d[j])}</td>`).join("") + "<td></td>" + (showPen ? "<td></td>" : "") + "</tr>";
    if (showPen) h += "<tr><th class='name'>Penalty</th>" + b.dests.map((_, j) => `<td class="pen ${showPen.pick.kind === "col" && showPen.pick.idx === j ? "pick" : ""}">${showPen.col[j] === null ? "" : showCost(showPen.col[j])}</td>`).join("") + "<td></td><td></td></tr>";
    $("tableau").innerHTML = h + "</tbody>";
  }

  // ---------- route map (SVG drawn at its real width) ----------
  function drawMap() {
    const svg = $("map"); if (!solved) return;
    const W = svg.clientWidth || 500, b = solved.balanced, snap = snapshot(), st = snap.step;
    const m = b.supply.length, n = b.demand.length, rows = Math.max(m, n);
    const H = Math.max(320, rows * 64 + 40); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px";
    const nodeW = Math.min(150, W * 0.3), narrow = nodeW < 135, nodeH = 50;
    const py = (k, cnt) => 20 + (H - 40) * (k + 0.5) / cnt;
    const sx = 8 + nodeW, dx = W - 8 - nodeW;
    const col = METHODS.find(k => k.key === state.method).color;
    let maxQ = 1; snap.x.forEach(r => r.forEach(q => { if (q) maxQ = Math.max(maxQ, q); }));
    let edges = "", flows = "", labels = "";
    snap.x.forEach((r, i) => r.forEach((q, j) => {
      if (q === null) return;
      const y1 = py(i, m), y2 = py(j, n), now = st && st.i === i && st.j === j;
      const w = q === 0 ? 2 : 3 + 14 * q / maxQ, mid = (sx + dx) / 2;
      const d = `M${sx} ${y1} C${mid} ${y1} ${mid} ${y2} ${dx} ${y2}`;
      edges += `<path class="edge${now ? " now" : ""}" d="${d}" stroke="${now ? "" : col}" stroke-width="${w}" stroke-opacity="${now ? 1 : 0.75}"${q === 0 ? ' stroke-dasharray="4 6"' : ""}/>`;
      if (now && q > 0) flows += `<path class="flow" d="${d}" stroke-width="${Math.max(2, w / 3)}"/>`;
      const lx = mid, ly = (y1 + y2) / 2;
      labels += `<g><rect x="${lx - 34}" y="${ly - 11}" width="68" height="22" rx="11" fill="${now ? "var(--coral)" : "var(--bg)"}" stroke="${now ? "none" : "var(--line)"}"/><text x="${lx}" y="${ly + 5}" text-anchor="middle" font-size="12" font-weight="600" fill="${now ? "#fff" : "currentColor"}">${num(q)} × ${showCost(b.cost[i][j])}</text></g>`;
    }));
    const node = (x, y, name, left, orig, done, dummy, isSrc) => {
      const frac = orig ? left / orig : 0;
      return `<g opacity="${done ? 0.45 : 1}">
        <rect x="${x}" y="${y - nodeH / 2}" width="${nodeW}" height="${nodeH}" rx="12" fill="${dummy ? "none" : "var(--deep)"}" stroke="${dummy ? "currentColor" : "none"}" stroke-dasharray="${dummy ? "5 4" : ""}"/>
        <rect x="${x + 8}" y="${y + 13}" width="${(nodeW - 16) * frac}" height="5" rx="2.5" fill="var(--lime)"/>
        <text x="${x + 10}" y="${y - (narrow ? 6 : 3)}" font-size="13" font-weight="600" fill="${dummy ? "currentColor" : "#fff"}">${esc(clip(name, narrow ? nodeW + 40 : nodeW))}</text>
        <text x="${narrow ? x + 10 : x + nodeW - 10}" y="${narrow ? y + 9 : y - 3}" font-size="12" text-anchor="${narrow ? "start" : "end"}" fill="${dummy ? "currentColor" : "#cfe3d8"}">${num(left)}/${num(orig)}${narrow ? " left" : ""}</text>
        <circle cx="${isSrc ? x + nodeW : x}" cy="${y}" r="5" fill="var(--lime)" stroke="var(--deep)" stroke-width="2"/></g>`;
    };
    const dr = b.dummy && b.dummy.kind === "row" ? b.dummy.index : -1, dc = b.dummy && b.dummy.kind === "col" ? b.dummy.index : -1;
    let nodes = b.sources.map((s, i) => node(8, py(i, m), s, snap.s[i], b.supply[i], snap.rowDone[i], i === dr, true)).join("") +
      b.dests.map((d, j) => node(W - 8 - nodeW, py(j, n), d, snap.d[j], b.demand[j], snap.colDone[j], j === dc, false)).join("");
    svg.innerHTML = edges + flows + labels + nodes;
  }
  function clip(s, w) { const max = Math.max(6, Math.floor((w - 60) / 7.5)); return s.length > max ? s.slice(0, max - 1) + "…" : s; }
  const ro = new ResizeObserver(() => drawMap()); ro.observe($("map"));

  // ---------- duel ----------
  function renderDuel() {
    const b = solved.balanced, w = winners(), totals = METHODS.map(m => solved[m.key].total), max = Math.max(...totals);
    const best = METHODS.find(m => m.key === w[0]), nw = solved.northwest.total, bt = solved[w[0]].total;
    $("duelhead").textContent = w.length === 3 ? `All three tie at ${showCost(bt)}` : w.length === 2
      ? `${METHODS.filter(m => w.includes(m.key)).map(m => m.short).join(" and ")} tie at ${showCost(bt)}`
      : `${best.name} wins: ${showCost(bt)}`;
    $("saving").hidden = !(bt < nw);
    $("saving").textContent = bt < nw ? `saves ${showCost(nw - bt)} (${Math.round(100 * (nw - bt) / nw)}%) vs Northwest Corner` : "";
    $("bars").innerHTML = METHODS.map(m => { const t = solved[m.key].total;
      return `<div class="bar${w.includes(m.key) ? " win" : ""}"><div class="lbl">${m.name}</div>
        <div class="track"><div class="fill" style="width:${Math.max(18, 100 * t / max)}%;background:${m.color}">${showCost(t)}</div></div></div>`; }).join("");
    $("plans").innerHTML = METHODS.map(m => { const r = solved[m.key];
      const expr = r.terms.map(t => `${num(t.q)}×${showCost(t.c)}`).join(" + ");
      let t = "<table class='mini'><tr><th></th>" + b.dests.map(d => `<th>${esc(d)}</th>`).join("") + "</tr>" +
        b.sources.map((s, i) => `<tr><th>${esc(s)}</th>` + r.x[i].map(q => `<td class="${q !== null ? "x" : ""}">${q !== null ? num(q) : ""}</td>`).join("") + "</tr>").join("") + "</table>";
      return `<div class="plan"><h3><i style="background:${m.color}"></i>${m.name}</h3>
        <p>${expr} = <b>${showCost(r.total)}</b>${r.usesForbidden ? " · uses a blocked (M) route" : ""}</p><div class="scroll">${t}</div></div>`; }).join("");
  }

  // ---------- editor ----------
  function renderGrid() {
    const p = state.problem, m = p.sources.length, n = p.dests.length;
    $("mval").textContent = m; $("nval").textContent = n;
    let h = "<tr><th></th>" + p.dests.map((d, j) => `<th><input class="nm" id="in-dn${j}" data-k="dn" data-j="${j}" value="${esc(d)}" aria-label="Destination ${j + 1} name"></th>`).join("") + "<th>Supply</th></tr>";
    p.sources.forEach((s, i) => {
      h += `<tr><th><input class="nm" id="in-sn${i}" data-k="sn" data-i="${i}" value="${esc(s)}" aria-label="Source ${i + 1} name"></th>` +
        p.cost[i].map((c, j) => `<td><input id="in-c${i}_${j}" data-k="c" data-i="${i}" data-j="${j}" value="${esc(c)}" inputmode="decimal" aria-label="Cost from ${esc(s)} to ${esc(p.dests[j])}"></td>`).join("") +
        `<td><input id="in-s${i}" data-k="s" data-i="${i}" value="${esc(p.supply[i])}" inputmode="decimal" aria-label="Supply of ${esc(s)}"></td></tr>`;
    });
    h += "<tr><th>Demand</th>" + p.demand.map((d, j) => `<td><input id="in-d${j}" data-k="d" data-j="${j}" value="${esc(d)}" inputmode="decimal" aria-label="Demand of ${esc(p.dests[j])}"></td>`).join("") + "<td></td></tr>";
    $("grid").innerHTML = h;
  }

  $("grid").addEventListener("input", e => {
    const t = e.target, k = t.dataset.k, i = +t.dataset.i, j = +t.dataset.j, p = state.problem;
    if (k === "c") p.cost[i][j] = t.value; else if (k === "s") p.supply[i] = t.value; else if (k === "d") p.demand[j] = t.value;
    else if (k === "sn") p.sources[i] = t.value; else if (k === "dn") p.dests[j] = t.value;
    state.sample = "custom"; $("sample").value = "custom"; stop(); state.step = Math.min(state.step, 999);
    solve();
  });

  document.querySelector(".sizes").addEventListener("click", e => {
    const d = e.target.closest("button")?.dataset.d; if (!d) return;
    const p = state.problem;
    if (d === "m+1" && p.sources.length < 8) { p.sources.push("S" + (p.sources.length + 1)); p.supply.push("10"); p.cost.push(p.dests.map(() => "5")); }
    if (d === "m-1" && p.sources.length > 2) { p.sources.pop(); p.supply.pop(); p.cost.pop(); }
    if (d === "n+1" && p.dests.length < 8) { p.dests.push("D" + (p.dests.length + 1)); p.demand.push("10"); p.cost.forEach(r => r.push("5")); }
    if (d === "n-1" && p.dests.length > 2) { p.dests.pop(); p.demand.pop(); p.cost.forEach(r => r.pop()); }
    state.sample = "custom"; $("sample").value = "custom"; stop(); state.step = 0; renderGrid(); solve();
  });

  // ---------- controls ----------
  function go(s) { const total = cur().steps.length; state.step = Math.max(0, Math.min(total, s)); renderStep(); save(); }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function play() {
    if (timer) { stop(); renderStep(); return; }
    if (state.step >= cur().steps.length) state.step = 0;
    const ms = [1800, 1300, 900, 550, 300][+$("speed").value - 1];
    timer = setInterval(() => { if (state.step >= cur().steps.length) { stop(); renderStep(); return; } go(state.step + 1); }, ms);
    go(state.step + 1);
  }
  function setEditor(open) { $("editor").hidden = !open; $("edit").setAttribute("aria-expanded", open);
    if (open) $("grid").querySelector("input:not(.nm)")?.focus(); }
  $("edit").onclick = () => setEditor($("editor").hidden);
  $("done").onclick = () => { setEditor(false); $("edit").focus(); };
  $("first").onclick = () => { stop(); go(0); };
  $("prev").onclick = () => { stop(); go(state.step - 1); };
  $("next").onclick = () => { stop(); go(state.step + 1); };
  $("last").onclick = () => { stop(); go(cur().steps.length); };
  $("play").onclick = play;
  $("speed").oninput = () => { if (timer) { stop(); play(); } };
  $("log").addEventListener("click", e => { const s = e.target.closest("button")?.dataset.s; if (s !== undefined) { stop(); go(+s); } });
  $("crew").addEventListener("click", e => { const k = e.target.closest("button")?.dataset.m; if (!k) return;
    stop(); state.method = k; state.step = 0; renderCrew(); renderStep(); save(); });
  document.addEventListener("keydown", e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (/BUTTON/.test(document.activeElement.tagName) && e.key === " ") return;
    if (e.key === "ArrowRight") { stop(); go(state.step + 1); } if (e.key === "ArrowLeft") { stop(); go(state.step - 1); }
    if (e.key === " ") { e.preventDefault(); play(); }
  });

  $("sample").innerHTML = SAMPLES.map(s => `<option value="${s.id}">${esc(s.title)}</option>`).join("") + '<option value="custom">My own problem</option>';
  $("sample").onchange = e => { const s = SAMPLES.find(x => x.id === e.target.value); if (!s) return;
    stop(); state.problem = fromSample(s); state.sample = s.id; state.step = 0; renderGrid(); solve(); };
  $("random").onclick = () => {
    const m = 3 + Math.floor(Math.random() * 2), n = 3 + Math.floor(Math.random() * 3), r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const supply = Array.from({ length: m }, () => r(2, 9) * 10);
    const S = supply.reduce((a, b) => a + b, 0), cuts = Array.from({ length: n - 1 }, () => r(1, S / 10 - 1)).sort((a, b) => a - b);
    let prev = 0; const demand = cuts.concat([S / 10]).map(c => { const d = (c - prev) * 10; prev = c; return d; }).map(d => Math.max(10, d));
    stop();
    state.problem = { sources: Array.from({ length: m }, (_, i) => "S" + (i + 1)), dests: Array.from({ length: n }, (_, j) => "D" + (j + 1)),
      supply: supply.map(String), demand: demand.map(String), cost: supply.map(() => demand.map(() => String(r(2, 20)))) };
    state.sample = "custom"; $("sample").value = "custom"; state.step = 0; renderGrid(); solve();
  };
  $("copy").onclick = async () => {
    const b = solved.balanced;
    const lines = METHODS.map(m => { const r = solved[m.key];
      return `${m.name}: total cost ${showCost(r.total)}\n` + r.terms.map(t => `  ${b.sources[t.i]} -> ${b.dests[t.j]}: ${num(t.q)} units x ${showCost(t.c)}`).join("\n"); });
    try { await navigator.clipboard.writeText(lines.join("\n\n")); $("copied").textContent = "Copied"; }
    catch { $("copied").textContent = "Your browser blocked copying here"; }
    setTimeout(() => $("copied").textContent = "", 2500);
  };

  // ---------- keep the person's work across reloads ----------
  function save() {
    try { localStorage.setItem("dispatch-duel", JSON.stringify(state)); } catch (e) {}
  }
  window.claude?.hot?.snapshot?.(() => state);
  function start(data) {
    let saved = data && data.problem ? data : null;
    if (!saved) try { saved = JSON.parse(localStorage.getItem("dispatch-duel")); } catch (e) {}
    // Opens mid-use: the story problem, Vogel, two steps in.
    state = saved && saved.problem ? saved : { problem: fromSample(SAMPLES[0]), method: "vogel", step: 2, sample: SAMPLES[0].id };
    // A link such as #p=unbal&m=northwest&s=3&edit opens that problem, method and step.
    const h = new URLSearchParams(location.hash.slice(1)), hs = SAMPLES.find(x => x.id === h.get("p"));
    if (hs) { state.problem = fromSample(hs); state.sample = hs.id; }
    if (METHODS.some(k => k.key === h.get("m"))) state.method = h.get("m");
    if (h.has("s")) state.step = h.get("s") === "end" ? 999 : +h.get("s") || 0;
    if (/^(light|dark)$/.test(h.get("theme"))) document.documentElement.dataset.theme = h.get("theme");
    if (h.has("edit")) $("editor").hidden = false, $("edit").setAttribute("aria-expanded", true);
    $("sample").value = state.sample || "custom";
    renderGrid(); solve();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
