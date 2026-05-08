/**
 * paperTrading.js — Paper Trading Engine
 *
 * Features:
 *  - Auto mode: executes trades automatically when EMA 50/200 signal fires
 *  - Manual mode: shows signal alert, waits for user to approve/reject
 *  - Tracks open positions with live P&L
 *  - Computes portfolio equity curve in real time
 *  - Persists everything to localStorage
 *  - ATR-based stops + trailing stop to breakeven (same as backtest)
 */

const STORAGE_KEY  = "algotrade_paper";
const DEFAULT_STATE = {
  enabled:       false,
  mode:          "manual",        // "auto" | "manual"
  capital:       10_000,          // starting capital
  balance:       10_000,          // current free cash
  risk_pct:      0.02,            // 2% risk per trade
  positions:     [],              // open positions
  trades:        [],              // closed trade history
  equity_curve:  [],              // [{ts, equity}]
  stats: {
    total_trades: 0,
    wins:         0,
    losses:       0,
    breakevens:   0,
    total_pnl:    0,
    win_rate:     0,
    profit_factor:0,
    sharpe:       0,
    max_drawdown: 0,
  },
  pending_signal: null,           // signal waiting for manual approval
};

// ─── Persistence ──────────────────────────────────────────────────────────────
export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const saved = JSON.parse(raw);
    return { ...DEFAULT_STATE, ...saved };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Paper trading: localStorage save failed", e);
  }
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  return { ...DEFAULT_STATE };
}

// ─── Position sizing (same formula as backtest) ───────────────────────────────
function calcPositionSize(capital, riskPct, slDist, price) {
  const riskAmt = capital * riskPct;
  const size    = Math.min(riskAmt / slDist, (capital * 0.95) / price);
  return Math.max(0, size);
}

// ─── Open a new paper trade ───────────────────────────────────────────────────
export function openTrade(state, signal, currentPrice) {
  if (!state.enabled) return state;
  if (state.positions.some(p => p.symbol === signal.symbol)) {
    // Already in a trade for this symbol
    return state;
  }

  const entry   = currentPrice;
  const sl      = signal.stop_loss;
  const tp      = signal.take_profit;
  const slDist  = Math.abs(entry - sl);
  const size    = calcPositionSize(state.balance, state.risk_pct, slDist, entry);
  const cost    = signal.signal === "LONG"
    ? size * entry * 1.001          // commission 0.1%
    : size * entry * 0.001;         // short: only commission upfront

  if (size <= 0 || cost > state.balance) return state;

  const position = {
    id:            Date.now(),
    symbol:        signal.symbol || "BTCUSDT",
    pair:          signal.symbol?.replace("USDT", "/USDT") || "BTC/USDT",
    side:          signal.signal,   // "LONG" | "SHORT"
    entry:         round2(entry),
    sl:            round2(sl),
    tp:            round2(tp),
    orig_sl:       round2(sl),
    size:          round6(size),
    cost:          round2(cost),
    trail_trigger: round2(signal.signal === "LONG"
      ? entry + (tp - entry) * 0.66
      : entry - (entry - tp) * 0.66),
    breakeven_hit: false,
    open_time:     new Date().toISOString(),
    strategy:      "EMA 50/200",
    signal_type:   signal.alert_type || "MANUAL",
    live_pnl:      0,
    live_pnl_pct:  0,
  };

  const newBalance = state.balance - cost;

  // Add equity snapshot
  const equity = calcEquity(state.positions, currentPrice, newBalance);
  const eq_curve = [...state.equity_curve, { ts: Date.now(), equity }];

  return {
    ...state,
    balance:      round2(newBalance),
    positions:    [...state.positions, position],
    equity_curve: eq_curve,
    pending_signal: null,
  };
}

// ─── Close a paper trade ──────────────────────────────────────────────────────
export function closeTrade(state, positionId, exitPrice, reason = "MANUAL") {
  const pos = state.positions.find(p => p.id === positionId);
  if (!pos) return state;

  const exit  = round2(exitPrice);
  const pnl   = pos.side === "LONG"
    ? round2((exit - pos.entry) * pos.size)
    : round2((pos.entry - exit) * pos.size);
  const comm  = round2(exit * pos.size * 0.001);
  const netPnl = round2(pnl - comm);

  const closedTrade = {
    ...pos,
    exit:       exit,
    exit_time:  new Date().toISOString(),
    pnl:        netPnl,
    reason,
    win:        netPnl > 0,
    duration_h: round2((Date.now() - new Date(pos.open_time).getTime()) / 3_600_000),
  };

  const newPositions = state.positions.filter(p => p.id !== positionId);
  const refundCost   = reason !== "STOP LOSS" && reason !== "BREAKEVEN" ? 0 : 0;
  const newBalance   = round2(state.balance + pos.cost + netPnl);
  const newTrades    = [closedTrade, ...state.trades].slice(0, 100); // keep last 100

  const newStats = recalcStats([...newTrades], state.capital);
  const equity   = calcEquity(newPositions, exit, newBalance);
  const eq_curve = [...state.equity_curve, { ts: Date.now(), equity }];

  return {
    ...state,
    balance:      newBalance,
    positions:    newPositions,
    trades:       newTrades,
    stats:        newStats,
    equity_curve: eq_curve,
  };
}

// ─── Update open position P&L with current price ──────────────────────────────
export function updatePositions(state, prices) {
  if (state.positions.length === 0) return state;

  let changed     = false;
  let newState    = { ...state };
  let newPositions = state.positions.map(pos => {
    const sym   = pos.symbol;
    const price = prices[sym]?.price;
    if (!price) return pos;

    // Calculate live P&L
    const livePnl = pos.side === "LONG"
      ? round2((price - pos.entry) * pos.size)
      : round2((pos.entry - price) * pos.size);
    const livePct = round2(livePnl / (pos.entry * pos.size) * 100);

    let updatedPos = { ...pos, live_pnl: livePnl, live_pnl_pct: livePct };

    // Trail stop → move to breakeven
    if (!pos.breakeven_hit) {
      const hitTrail = pos.side === "LONG"  ? price >= pos.trail_trigger
                     : pos.side === "SHORT" ? price <= pos.trail_trigger
                     : false;
      if (hitTrail) {
        updatedPos = { ...updatedPos, sl: pos.entry, breakeven_hit: true };
        changed = true;
      }
    }

    if (livePnl !== pos.live_pnl) changed = true;
    return updatedPos;
  });

  if (!changed) return state;

  // Check for auto SL/TP hits
  for (const pos of newPositions) {
    const sym   = pos.symbol;
    const price = prices[sym]?.price;
    if (!price) continue;

    const slHit = pos.side === "LONG"  ? price <= pos.sl  : price >= pos.sl;
    const tpHit = pos.side === "LONG"  ? price >= pos.tp  : price <= pos.tp;

    if (slHit || tpHit) {
      const reason = tpHit ? "TAKE PROFIT" : pos.breakeven_hit ? "BREAKEVEN" : "STOP LOSS";
      newState  = closeTrade(
        { ...newState, positions: newPositions },
        pos.id, price, reason
      );
      newPositions = newState.positions;
    }
  }

  const equity   = calcEquity(newPositions, null, newState.balance);
  const eq_curve = newState.equity_curve.length > 0
    ? [...newState.equity_curve.slice(-999), { ts: Date.now(), equity }]
    : [{ ts: Date.now(), equity }];

  return { ...newState, positions: newPositions, equity_curve: eq_curve };
}

// ─── Handle incoming live signal ──────────────────────────────────────────────
export function handleSignal(state, signal) {
  if (!state.enabled || !signal?.alert) return { state, action: "none" };

  // Already in trade for this symbol
  if (state.positions.some(p => p.symbol === signal.symbol)) {
    return { state, action: "already_in_trade" };
  }

  if (state.mode === "auto") {
    // Auto mode — execute immediately
    return { state, action: "auto_execute", signal };
  } else {
    // Manual mode — queue for approval
    const newState = { ...state, pending_signal: signal };
    return { state: newState, action: "pending_approval", signal };
  }
}

// ─── Stats recalculation ──────────────────────────────────────────────────────
function recalcStats(trades, startCapital) {
  if (!trades.length) return DEFAULT_STATE.stats;

  const pnls    = trades.map(t => t.pnl);
  const wins    = trades.filter(t => t.win);
  const losses  = trades.filter(t => !t.win && t.reason !== "BREAKEVEN");
  const bes     = trades.filter(t => t.reason === "BREAKEVEN");
  const totalPnl = round2(pnls.reduce((a, b) => a + b, 0));
  const winRate  = round2(wins.length / trades.length * 100);
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const pf = grossLoss > 0 ? round2(grossWin / grossLoss) : 0;

  return {
    total_trades:  trades.length,
    wins:          wins.length,
    losses:        losses.length,
    breakevens:    bes.length,
    total_pnl:     totalPnl,
    win_rate:      winRate,
    profit_factor: pf,
    sharpe:        0,    // computed separately from equity curve
    max_drawdown:  0,
  };
}

// ─── Equity calculator ────────────────────────────────────────────────────────
function calcEquity(positions, currentPrice, balance) {
  let unrealised = 0;
  for (const pos of positions) {
    if (pos.live_pnl) unrealised += pos.live_pnl;
  }
  return round2(balance + unrealised);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function round2(n) { return Math.round(n * 100)   / 100; }
function round6(n) { return Math.round(n * 1e6)   / 1e6; }

// ─── Format helpers for UI ────────────────────────────────────────────────────
export function fmtPnl(pnl) {
  const s = pnl >= 0 ? "+" : "";
  return `${s}$${Math.abs(pnl).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtPct(pct) {
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}