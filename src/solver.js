/* Transportation problem: initial basic feasible solution.
   Northwest Corner, Least (Minimum) Cost and Vogel's Approximation Method.
   Every method records each allocation as a "step" so the GUI can replay it.
   Works in the browser (window.TP) and in Node (require). */
(function (root) {
  "use strict";
  var BIG = 1e6; // cost used for a forbidden route, typed as "M"

  // Make the problem balanced by adding a dummy source or destination with zero cost.
  function balance(p) {
    var supply = p.supply.slice(), demand = p.demand.slice();
    var cost = p.cost.map(function (r) { return r.slice(); });
    var sources = p.sources.slice(), dests = p.dests.slice();
    var S = sum(supply), D = sum(demand), dummy = null;
    if (S > D) {
      dests.push("Dummy"); demand.push(S - D);
      cost.forEach(function (r) { r.push(0); });
      dummy = { kind: "col", index: dests.length - 1, amount: S - D };
    } else if (D > S) {
      sources.push("Dummy"); supply.push(D - S);
      cost.push(demand.map(function () { return 0; }));
      dummy = { kind: "row", index: sources.length - 1, amount: D - S };
    }
    return { sources: sources, dests: dests, supply: supply, demand: demand, cost: cost,
             dummy: dummy, totalSupply: S, totalDemand: D };
  }

  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

  // Shared bookkeeping for all three methods.
  function State(b) {
    this.b = b; this.m = b.supply.length; this.n = b.demand.length;
    this.s = b.supply.slice(); this.d = b.demand.slice();
    this.rowDone = b.supply.map(function () { return false; });
    this.colDone = b.demand.map(function () { return false; });
    var n = this.n;
    this.x = b.supply.map(function () { var r = []; for (var j = 0; j < n; j++) r.push(null); return r; });
    this.steps = [];
  }
  State.prototype.rowsLeft = function () { var r = []; for (var i = 0; i < this.m; i++) if (!this.rowDone[i]) r.push(i); return r; };
  State.prototype.colsLeft = function () { var c = []; for (var j = 0; j < this.n; j++) if (!this.colDone[j]) c.push(j); return c; };
  // Allocate at (i,j) and cross out exactly one line, except on the very last cell where both go.
  // When supply and demand run out together (degeneracy), only the row is crossed out, so the
  // column stays open with 0 demand and later receives a 0 allocation: m+n-1 basic cells always.
  State.prototype.allocate = function (i, j, note, extra) {
    var q = Math.min(this.s[i], this.d[j]);
    this.x[i][j] = (this.x[i][j] || 0) + q;
    this.s[i] -= q; this.d[j] -= q;
    var rl = this.rowsLeft().length, cl = this.colsLeft().length, crossed = [], degenerate = false;
    if (rl === 1 && cl === 1) { this.rowDone[i] = true; this.colDone[j] = true; crossed = ["row", "col"]; }
    else if (this.s[i] === 0 && this.d[j] === 0) {
      degenerate = true;
      if (rl > 1) { this.rowDone[i] = true; crossed = ["row"]; } else { this.colDone[j] = true; crossed = ["col"]; }
    } else if (this.s[i] === 0) { this.rowDone[i] = true; crossed = ["row"]; }
    else { this.colDone[j] = true; crossed = ["col"]; }
    var step = { i: i, j: j, qty: q, cost: this.b.cost[i][j], crossed: crossed, degenerate: degenerate,
      note: note, supplyLeft: this.s.slice(), demandLeft: this.d.slice(),
      rowDone: this.rowDone.slice(), colDone: this.colDone.slice(),
      x: this.x.map(function (r) { return r.slice(); }) };
    if (extra) for (var k in extra) step[k] = extra[k];
    this.steps.push(step);
    return step;
  };
  State.prototype.result = function (method) {
    var c = this.b.cost, total = 0, terms = [], basic = 0;
    for (var i = 0; i < this.m; i++) for (var j = 0; j < this.n; j++) if (this.x[i][j] !== null) {
      basic++; total += this.x[i][j] * c[i][j];
      if (this.x[i][j] > 0) terms.push({ i: i, j: j, q: this.x[i][j], c: c[i][j] });
    }
    return { method: method, steps: this.steps, x: this.x, total: total, terms: terms, basic: basic,
      needed: this.m + this.n - 1, usesForbidden: terms.some(function (t) { return t.c >= BIG; }) };
  };

  function northwest(b) {
    var st = new State(b), i = 0, j = 0;
    while (st.rowsLeft().length && st.colsLeft().length) {
      while (st.rowDone[i]) i++;
      while (st.colDone[j]) j++;
      st.allocate(i, j, "Northwest corner of the remaining table is cell (" + b.sources[i] + ", " + b.dests[j] + ").");
    }
    return st.result("northwest");
  }

  function leastCost(b) {
    var st = new State(b);
    while (st.rowsLeft().length && st.colsLeft().length) {
      var best = null, R = st.rowsLeft(), C = st.colsLeft();
      R.forEach(function (i) { C.forEach(function (j) {
        var c = b.cost[i][j], q = Math.min(st.s[i], st.d[j]);
        // Ties: cheapest cost first, then the cell that can ship the most, then top-left order.
        if (!best || c < best.c || (c === best.c && q > best.q)) best = { i: i, j: j, c: c, q: q };
      }); });
      var tie = 0;
      R.forEach(function (i) { C.forEach(function (j) { if (b.cost[i][j] === best.c) tie++; }); });
      st.allocate(best.i, best.j, "Cheapest open route costs " + fmt(best.c) +
        (tie > 1 ? " (" + tie + " cells tie, so pick the one that can ship the most)" : "") +
        ": cell (" + b.sources[best.i] + ", " + b.dests[best.j] + ").");
    }
    return st.result("leastcost");
  }

  // Penalty of a line = second smallest cost minus smallest cost among its open cells.
  function penaltyOf(costs) {
    var s = costs.slice().sort(function (a, b) { return a - b; });
    return s.length > 1 ? s[1] - s[0] : s[0];
  }

  function vogel(b) {
    var st = new State(b);
    while (st.rowsLeft().length && st.colsLeft().length) {
      var R = st.rowsLeft(), C = st.colsLeft();
      if (R.length === 1 || C.length === 1) {
        // Only one line left: it must take everything, cheapest cell first.
        var cells = [];
        R.forEach(function (i) { C.forEach(function (j) { cells.push({ i: i, j: j, c: b.cost[i][j] }); }); });
        cells.sort(function (a, z) { return a.c - z.c; });
        var cl = cells[0];
        st.allocate(cl.i, cl.j, "Only one " + (R.length === 1 ? "source" : "destination") +
          " is left, so it fills the remaining cells, cheapest first: (" + b.sources[cl.i] + ", " + b.dests[cl.j] + ").",
          { penalties: null });
        continue;
      }
      var rowPen = b.supply.map(function () { return null; }), colPen = b.demand.map(function () { return null; });
      var cand = [];
      R.forEach(function (i) {
        var cs = C.map(function (j) { return b.cost[i][j]; });
        rowPen[i] = penaltyOf(cs);
        cand.push({ kind: "row", idx: i, p: rowPen[i], min: Math.min.apply(null, cs) });
      });
      C.forEach(function (j) {
        var cs = R.map(function (i) { return b.cost[i][j]; });
        colPen[j] = penaltyOf(cs);
        cand.push({ kind: "col", idx: j, p: colPen[j], min: Math.min.apply(null, cs) });
      });
      // For each candidate line, find its cheapest open cell (ties: the one that can ship the most).
      cand.forEach(function (k) {
        var best = null;
        (k.kind === "row" ? C : R).forEach(function (t) {
          var i = k.kind === "row" ? k.idx : t, j = k.kind === "row" ? t : k.idx;
          var c = b.cost[i][j], q = Math.min(st.s[i], st.d[j]);
          if (!best || c < best.c || (c === best.c && q > best.q)) best = { i: i, j: j, c: c, q: q };
        });
        k.cell = best;
      });
      // Highest penalty wins. Ties: the line with the lowest cost cell, then the larger shipment.
      var pick = cand[0];
      cand.forEach(function (k) {
        if (k.p > pick.p || (k.p === pick.p && (k.cell.c < pick.cell.c ||
            (k.cell.c === pick.cell.c && k.cell.q > pick.cell.q)))) pick = k;
      });
      var ties = cand.filter(function (k) { return k.p === pick.p; }).length;
      var name = pick.kind === "row" ? b.sources[pick.idx] : b.dests[pick.idx];
      st.allocate(pick.cell.i, pick.cell.j,
        "Largest penalty is " + fmt(pick.p) + " on " + (pick.kind === "row" ? "source " : "destination ") + name +
        (ties > 1 ? " (tie broken by the cheaper cell)" : "") + ". Its cheapest open cell is (" +
        b.sources[pick.cell.i] + ", " + b.dests[pick.cell.j] + ") at cost " + fmt(pick.cell.c) + ".",
        { penalties: { row: rowPen, col: colPen, pick: { kind: pick.kind, idx: pick.idx } } });
    }
    return st.result("vogel");
  }

  function fmt(c) { return c >= BIG ? "M" : String(c); }

  function solveAll(p) {
    var b = balance(p);
    return { balanced: b, northwest: northwest(b), leastcost: leastCost(b), vogel: vogel(b) };
  }

  var TP = { BIG: BIG, balance: balance, northwest: northwest, leastCost: leastCost, vogel: vogel,
             solveAll: solveAll, fmt: fmt };
  if (typeof module !== "undefined" && module.exports) module.exports = TP; else root.TP = TP;
})(this);
