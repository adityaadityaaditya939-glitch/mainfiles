import React, { useState, useEffect, useReducer, useCallback } from "react";
import {
  loadState, saveState, resetState,
  openTrade, closeTrade, updatePositions, handleSignal,
  fmtPnl, fmtPct,
} from "./paperTrading.js";
import Chart from "react-apexcharts";

// ─── Reducer ──────────────────────────────────────────────────────────────────
function paperReducer(state, action) {
  let next;
  switch (action.type) {
    case "TOGGLE_ENABLED":
      next = { ...state, enabled: !state.enabled };
      break;
    case "SET_MODE":
      next = { ...state, mode: action.mode };
      break;
    case "OPEN_TRADE":
      next = openTrade(state, action.signal, action.price);
      break;
    case "CLOSE_TRADE":
      next = closeTrade(state, action.id, action.price, action.reason);
      break;
    case "UPDATE_POSITIONS":
      next = updatePositions(state, action.prices);
      break;
    case "SET_PENDING":
      next = { ...state, pending_signal: action.signal };
      break;
    case "CLEAR_PENDING":
      next = { ...state, pending_signal: null };
      break;
    case "SET_CAPITAL":
      next = { ...state, capital: action.capital, balance: action.capital };
      break;
    case "SET_RISK":
      next = { ...state, risk_pct: action.risk_pct };
      break;
    case "RESET":
      next = resetState();
      break;
    default:
      return state;
  }
  saveState(next);
  return next;
}

// ─── Mini equity sparkline ────────────────────────────────────────────────────
function EquitySparkline({ curve, capital }) {
  if (!curve || curve.length < 2) return null;
  const isUp = curve[curve.length-1].equity >= capital;
  const series = [{ name:"Equity", data: curve.map(p => ({ x: p.ts, y: p.equity })) }];
  const options = {
    chart: { type:"area", background:"transparent", toolbar:{show:false}, animations:{enabled:false}, sparkline:{enabled:false} },
    stroke: { curve:"smooth", width:1.5 },
    colors: [isUp ? "#089981" : "#f23645"],
    fill: { type:"gradient", gradient:{ opacityFrom:0.2, opacityTo:0.01 } },
    xaxis: { type:"datetime", labels:{show:false}, axisBorder:{show:false}, axisTicks:{show:false} },
    yaxis: { labels:{ formatter: v => "$"+v.toLocaleString("en-US",{maximumFractionDigits:0}), style:{colors:"#4a5568",fontSize:"9px",fontFamily:"JetBrains Mono,monospace"} } },
    grid: { borderColor:"#111827", xaxis:{lines:{show:false}} },
    tooltip: { theme:"dark", x:{format:"dd MMM HH:mm"}, y:{formatter: v => "$"+v.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})} },
    annotations: { yaxis:[{ y:capital, borderColor:"#2d3748", borderWidth:1, strokeDashArray:3 }] },
  };
  return <Chart options={options} series={series} type="area" height={100} />;
}

// ─── Signal approval card ──────────────────────────────────────────────────────
function SignalApprovalCard({ signal, currentPrice, onApprove, onReject }) {
  if (!signal) return null;
  const isLong  = signal.signal === "LONG";
  const color   = isLong ? "var(--green)" : "var(--red)";

  return (
    <div className="pt-approval-card">
      <div className="pt-approval-header" style={{ borderColor: color }}>
        <div className="pt-approval-badge" style={{ background: isLong?"rgba(8,153,129,0.15)":"rgba(242,54,69,0.15)", color }}>
          {isLong ? "▲ LONG" : "▼ SHORT"} SIGNAL
        </div>
        <div className="pt-approval-type">{signal.alert_type?.replace("_"," ")} · {signal.strength}</div>
      </div>

      <div className="pt-approval-levels">
        <div className="pt-level"><span>Entry</span><strong>${(currentPrice||signal.entry)?.toLocaleString()}</strong></div>
        <div className="pt-level"><span>Stop Loss</span><strong className="dn">${signal.stop_loss?.toLocaleString()}</strong></div>
        <div className="pt-level"><span>Take Profit</span><strong className="up">${signal.take_profit?.toLocaleString()}</strong></div>
        <div className="pt-level"><span>RSI</span><strong>{signal.rsi}</strong></div>
        <div className="pt-level"><span>ADX</span><strong>{signal.adx}</strong></div>
        <div className="pt-level"><span>Spread</span><strong>{signal.spread_pct?.toFixed(3)}%</strong></div>
      </div>

      <div className="pt-approval-btns">
        <button className="pt-btn-reject" onClick={onReject}>✕ Reject</button>
        <button className="pt-btn-approve" style={{ background: isLong?"linear-gradient(90deg,#089981,#00e5c0)":"linear-gradient(90deg,#f23645,#ff6b85)" }}
          onClick={() => onApprove(currentPrice || signal.entry)}>
          ✓ Execute {isLong?"LONG":"SHORT"}
        </button>
      </div>
    </div>
  );
}

// ─── Open position row ────────────────────────────────────────────────────────
function PositionRow({ pos, onClose, currentPrice }) {
  const isLong  = pos.side === "LONG";
  const pnl     = pos.live_pnl ?? 0;
  const pnlPct  = pos.live_pnl_pct ?? 0;
  const price   = currentPrice ?? pos.entry;

  return (
    <div className={`pt-pos-row ${pnl >= 0 ? "pos-profit" : "pos-loss"}`}>
      <div className="pt-pos-top">
        <span className={`side-badge ${isLong?"long":"short"}`}>{pos.side}</span>
        <span className="pt-pos-pair">{pos.pair}</span>
        <span className="pt-pos-strategy">{pos.strategy}</span>
        <span className={`pt-pos-pnl ${pnl>=0?"up":"dn"}`}>{fmtPnl(pnl)} ({fmtPct(pnlPct)})</span>
      </div>
      <div className="pt-pos-levels">
        <div><span>Entry</span><strong>${pos.entry.toLocaleString()}</strong></div>
        <div><span>Now</span><strong style={{color:pnl>=0?"var(--green)":"var(--red)"}}>${price.toLocaleString?.() ?? price}</strong></div>
        <div><span>SL</span><strong className="dn">${pos.sl.toLocaleString()}</strong>
          {pos.breakeven_hit && <span className="pt-be-tag">🔒BE</span>}</div>
        <div><span>TP</span><strong className="up">${pos.tp.toLocaleString()}</strong></div>
        <div><span>Size</span><strong>{pos.size.toFixed(4)}</strong></div>
      </div>
      <button className="pt-close-btn" onClick={() => onClose(pos.id, price, "MANUAL")}>
        Close @ Market
      </button>
    </div>
  );
}

// ─── Closed trade row ─────────────────────────────────────────────────────────
function TradeRow({ trade }) {
  const isWin = trade.win;
  return (
    <div className="pt-trade-row">
      <span className={`side-badge ${trade.side==="LONG"?"long":"short"}`}>{trade.side}</span>
      <span className="pt-trade-pair">{trade.pair}</span>
      <span className="pt-trade-entry">${trade.entry?.toLocaleString()}</span>
      <span className="pt-trade-arrow">→</span>
      <span className="pt-trade-exit">${trade.exit?.toLocaleString()}</span>
      <span className={`pt-trade-pnl ${isWin?"up":"dn"}`}>{fmtPnl(trade.pnl)}</span>
      <span className={`pt-trade-reason ${trade.reason==="TAKE PROFIT"?"tp":trade.reason==="BREAKEVEN"?"be":"sl"}`}>
        {trade.reason==="TAKE PROFIT"?"✅ TP":trade.reason==="BREAKEVEN"?"🔒 BE":"❌ SL"}
      </span>
      <span className="pt-trade-dur">{trade.duration_h?.toFixed(1)}h</span>
    </div>
  );
}

// ─── Main PaperTradingPanel ───────────────────────────────────────────────────
export default function PaperTradingPanel({ liveSignal, livePrices, visible, onClose }) {
  const [state, dispatch] = useReducer(paperReducer, null, loadState);
  const [tab, setTab]     = useState("positions");
  const [showSettings, setShowSettings] = useState(false);
  const [capitalInput,  setCapitalInput]  = useState(String(state.capital));
  const [riskInput,     setRiskInput]     = useState(String(state.risk_pct * 100));

  // ── Update positions with live prices every second ─────────────────────────
  useEffect(() => {
    if (!livePrices || Object.keys(livePrices).length === 0) return;
    dispatch({ type: "UPDATE_POSITIONS", prices: livePrices });
  }, [livePrices]);

  // ── Handle incoming live signals ───────────────────────────────────────────
  useEffect(() => {
    if (!liveSignal?.alert || !state.enabled) return;
    const { state: newState, action, signal } = handleSignal(state, liveSignal);
    if (action === "auto_execute") {
      const sym   = signal.symbol;
      const price = livePrices[sym]?.price ?? signal.entry;
      dispatch({ type: "OPEN_TRADE", signal, price });
    } else if (action === "pending_approval") {
      dispatch({ type: "SET_PENDING", signal });
    }
  }, [liveSignal?.timestamp]);   // only trigger on new signal

  const currentPrice = (sym) => livePrices[sym]?.price;

  const handleApprove = useCallback((price) => {
    if (!state.pending_signal) return;
    dispatch({ type: "OPEN_TRADE", signal: state.pending_signal, price });
  }, [state.pending_signal]);

  const handleReject = useCallback(() => {
    dispatch({ type: "CLEAR_PENDING" });
  }, []);

  const handleClose = useCallback((id, price, reason) => {
    dispatch({ type: "CLOSE_TRADE", id, price, reason });
  }, []);

  const saveSettings = () => {
    const cap  = parseFloat(capitalInput);
    const risk = parseFloat(riskInput) / 100;
    if (cap  > 0) dispatch({ type: "SET_CAPITAL", capital: cap });
    if (risk > 0) dispatch({ type: "SET_RISK", risk_pct: risk });
    setShowSettings(false);
  };

  if (!visible) return null;

  const equity     = state.balance + state.positions.reduce((s,p) => s + (p.live_pnl||0), 0);
  const totalPnl   = equity - state.capital;
  const totalPct   = (totalPnl / state.capital * 100);
  const isProfit   = totalPnl >= 0;

  return (
    <div className="pt-panel">
      {/* ── Header ── */}
      <div className="pt-header">
        <div className="pt-header-left">
          <div className="pt-logo">📋</div>
          <div>
            <div className="pt-title">Paper Trading</div>
            <div className="pt-sub">EMA 50/200 Strategy · Risk {(state.risk_pct*100).toFixed(0)}%/trade</div>
          </div>
        </div>
        <div className="pt-header-right">
          <button className="pt-settings-btn" onClick={() => setShowSettings(s=>!s)}>⚙</button>
          <button className="pt-close-btn-header" onClick={onClose}>✕</button>
        </div>
      </div>

      {/* ── Enable toggle + mode switch ── */}
      <div className="pt-controls">
        <div className="pt-enable-row">
          <span>Paper Trading</span>
          <div className={`pt-toggle ${state.enabled?"on":""}`}
            onClick={() => dispatch({ type:"TOGGLE_ENABLED" })}>
            <div className="pt-toggle-thumb" />
          </div>
          <span className={state.enabled?"up":"pt-off"}>{state.enabled?"ACTIVE":"OFF"}</span>
        </div>

        <div className="pt-mode-row">
          <span>Mode</span>
          <div className="pt-mode-tabs">
            <button className={`pt-mode-tab ${state.mode==="manual"?"active":""}`}
              onClick={() => dispatch({ type:"SET_MODE", mode:"manual" })}>
              ✋ Manual
            </button>
            <button className={`pt-mode-tab ${state.mode==="auto"?"active auto":""}`}
              onClick={() => dispatch({ type:"SET_MODE", mode:"auto" })}>
              🤖 Auto
            </button>
          </div>
        </div>
      </div>

      {/* ── Portfolio summary ── */}
      <div className="pt-summary">
        <div className="pt-sum-item">
          <span>Portfolio</span>
          <strong>${equity.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</strong>
        </div>
        <div className="pt-sum-item">
          <span>P&amp;L</span>
          <strong style={{color:isProfit?"var(--green)":"var(--red)"}}>{fmtPnl(totalPnl)}</strong>
        </div>
        <div className="pt-sum-item">
          <span>Return</span>
          <strong style={{color:isProfit?"var(--green)":"var(--red)"}}>{fmtPct(totalPct)}</strong>
        </div>
        <div className="pt-sum-item">
          <span>Cash</span>
          <strong>${state.balance.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</strong>
        </div>
        <div className="pt-sum-item">
          <span>Trades</span>
          <strong>{state.stats.total_trades}</strong>
        </div>
        <div className="pt-sum-item">
          <span>Win Rate</span>
          <strong style={{color:state.stats.win_rate>=50?"var(--green)":"var(--red)"}}>{state.stats.win_rate.toFixed(1)}%</strong>
        </div>
        <div className="pt-sum-item">
          <span>Profit Factor</span>
          <strong style={{color:state.stats.profit_factor>=1?"var(--green)":"var(--red)"}}>{state.stats.profit_factor.toFixed(2)}</strong>
        </div>
        <div className="pt-sum-item">
          <span>Total PnL</span>
          <strong style={{color:state.stats.total_pnl>=0?"var(--green)":"var(--red)"}}>{fmtPnl(state.stats.total_pnl)}</strong>
        </div>
      </div>

      {/* ── Settings panel ── */}
      {showSettings && (
        <div className="pt-settings">
          <div className="pt-settings-title">Settings</div>
          <div className="pt-settings-row">
            <span>Starting Capital ($)</span>
            <input className="pt-settings-input" value={capitalInput}
              onChange={e=>setCapitalInput(e.target.value)} placeholder="10000" />
          </div>
          <div className="pt-settings-row">
            <span>Risk per Trade (%)</span>
            <input className="pt-settings-input" value={riskInput}
              onChange={e=>setRiskInput(e.target.value)} placeholder="2" />
          </div>
          <div className="pt-settings-btns">
            <button className="pt-btn-save" onClick={saveSettings}>Save</button>
            <button className="pt-btn-reset" onClick={() => { if(window.confirm("Reset all paper trading data?")) dispatch({type:"RESET"}); }}>
              Reset All
            </button>
          </div>
        </div>
      )}

      {/* ── Pending signal approval ── */}
      {state.pending_signal && state.mode === "manual" && (
        <SignalApprovalCard
          signal={state.pending_signal}
          currentPrice={currentPrice(state.pending_signal?.symbol)}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}

      {/* ── Auto mode info ── */}
      {state.mode === "auto" && state.enabled && (
        <div className="pt-auto-banner">
          🤖 Auto mode active — trades execute automatically when EMA 50/200 signal fires
        </div>
      )}

      {/* ── Tab navigation ── */}
      <div className="pt-tabs">
        {[
          {key:"positions", label:`Positions (${state.positions.length})`},
          {key:"trades",    label:`History (${state.trades.length})`},
          {key:"equity",    label:"Equity"},
        ].map(t => (
          <div key={t.key} className={`pt-tab ${tab===t.key?"active":""}`} onClick={()=>setTab(t.key)}>
            {t.label}
          </div>
        ))}
      </div>

      {/* ── Positions tab ── */}
      {tab === "positions" && (
        <div className="pt-content">
          {state.positions.length === 0 ? (
            <div className="pt-empty">
              {state.enabled
                ? state.mode==="auto"
                  ? "Waiting for EMA 50/200 signal to auto-execute…"
                  : "Waiting for signal to approve…"
                : "Enable paper trading to start"}
            </div>
          ) : (
            state.positions.map(pos => (
              <PositionRow key={pos.id} pos={pos}
                currentPrice={currentPrice(pos.symbol)}
                onClose={handleClose} />
            ))
          )}
        </div>
      )}

      {/* ── Trade history tab ── */}
      {tab === "trades" && (
        <div className="pt-content">
          {state.trades.length === 0 ? (
            <div className="pt-empty">No closed trades yet</div>
          ) : (
            <>
              <div className="pt-trade-header">
                <span>Side</span><span>Pair</span><span>Entry</span>
                <span></span><span>Exit</span><span>PnL</span>
                <span>Result</span><span>Hrs</span>
              </div>
              {state.trades.map((t,i) => <TradeRow key={i} trade={t} />)}
            </>
          )}
        </div>
      )}

      {/* ── Equity tab ── */}
      {tab === "equity" && (
        <div className="pt-content">
          <div className="pt-equity-labels">
            <span>Start: ${state.capital.toLocaleString()}</span>
            <span style={{color:isProfit?"var(--green)":"var(--red)"}}>
              Now: ${equity.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}
            </span>
          </div>
          <EquitySparkline curve={state.equity_curve} capital={state.capital} />
          {state.equity_curve.length < 2 && (
            <div className="pt-empty">Equity curve builds as you trade</div>
          )}
        </div>
      )}
    </div>
  );
}