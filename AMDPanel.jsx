import React, { useState, useEffect, useRef } from "react";
import Chart from "react-apexcharts";
import { API_BASE } from "./config.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt  = v => Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtP = v => `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)}%`;

// ─── Phase badge ──────────────────────────────────────────────────────────────
function PhaseBadge({ phase }) {
  const map = {
    Accumulation: { color: "#3b82f6", bg: "rgba(59,130,246,0.12)" },
    Manipulation: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
    Distribution: { color: "#00e5c0", bg: "rgba(0,229,192,0.12)"  },
    WATCHING:     { color: "#4a5568", bg: "rgba(74,85,104,0.12)"  },
  };
  const s = map[phase] || map.WATCHING;
  return (
    <span className="amd-phase-badge" style={{ color: s.color, background: s.bg, border: `1px solid ${s.color}40` }}>
      {phase}
    </span>
  );
}

// ─── Live signal card ─────────────────────────────────────────────────────────
function LiveSignalCard({ signal, loading }) {
  if (loading) return <div className="amd-signal-loading">Scanning for AMD setup…</div>;
  if (!signal)  return null;

  const isAlert = signal.alert;
  const isLong  = signal.signal === "LONG";
  const color   = signal.signal === "LONG" ? "var(--green)" : signal.signal === "SHORT" ? "var(--red)" : "var(--t3)";

  return (
    <div className={`amd-live-card ${isAlert ? "amd-alert" : "amd-watching"}`}>
      <div className="amd-live-header">
        <div className="amd-live-title">
          <span style={{ color, fontWeight: 700, fontSize: 14 }}>
            {isAlert ? (isLong ? "▲ LONG" : "▼ SHORT") : "👁 WATCHING"}
          </span>
          <PhaseBadge phase={signal.phase || "Accumulation"} />
          {signal.rr_ratio && <span className="amd-rr-badge">RR {signal.rr_ratio}</span>}
        </div>
        <div className="amd-live-ts">{signal.timestamp ? new Date(signal.timestamp).toLocaleTimeString() : ""}</div>
      </div>

      <div className="amd-live-desc">{signal.description}</div>

      {/* Range visualization */}
      {signal.range_high && (
        <div className="amd-range-viz">
          <div className="amd-range-bar">
            <div className="amd-range-label top">
              Range High: <strong>${fmt(signal.range_high)}</strong>
              {signal.signal === "SHORT" && <span className="amd-sweep-tag">← SWEEP</span>}
            </div>
            <div className="amd-range-zone" />
            <div className="amd-range-label bot">
              Range Low: <strong>${fmt(signal.range_low)}</strong>
              {signal.signal === "LONG" && <span className="amd-sweep-tag">← SWEEP</span>}
            </div>
          </div>
          <div className="amd-range-info">
            <span>Width: {signal.range_pct}%</span>
            <span>Price: ${fmt(signal.current_price)}</span>
          </div>
        </div>
      )}

      {/* Trade levels */}
      {isAlert && (
        <div className="amd-trade-levels">
          <div className="amd-level-row">
            <span>📍 Entry</span>
            <strong>${fmt(signal.entry)}</strong>
          </div>
          <div className="amd-level-row">
            <span>🛡 Stop Loss</span>
            <strong className="dn">${fmt(signal.stop_loss)}</strong>
            <span className="amd-level-note">Beyond sweep wick</span>
          </div>
          <div className="amd-level-row">
            <span>🎯 Take Profit</span>
            <strong className="up">${fmt(signal.take_profit)}</strong>
            <span className="amd-level-note">1:2 RR target</span>
          </div>
          <div className="amd-level-row">
            <span>⏱ Timeframe</span>
            <strong>{signal.timeframe} entry</strong>
            <span className="amd-level-note">30m range | 15m entry</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Equity chart ─────────────────────────────────────────────────────────────
function EquityChart({ curve, startCapital }) {
  if (!curve || curve.length < 2) return null;
  const final  = curve[curve.length - 1].y;
  const isUp   = final >= startCapital;

  const options = {
    chart: { type:"area", background:"transparent", toolbar:{show:false}, animations:{enabled:false} },
    stroke: { curve:"smooth", width:2 },
    colors: [isUp ? "#089981" : "#f23645"],
    fill: { type:"gradient", gradient:{ opacityFrom:0.2, opacityTo:0.01 } },
    xaxis: { type:"datetime", labels:{
      datetimeUTC:false,
      style:{colors:"#4a5568",fontSize:"9px",fontFamily:"JetBrains Mono,monospace"}
    }},
    yaxis: { labels:{
      formatter: v => "$"+v.toLocaleString("en-US",{maximumFractionDigits:0}),
      style:{colors:"#4a5568",fontSize:"9px",fontFamily:"JetBrains Mono,monospace"}
    }},
    grid: { borderColor:"#111827", xaxis:{lines:{show:false}} },
    tooltip: { theme:"dark", x:{format:"dd MMM yy HH:mm"},
      y:{formatter: v=>"$"+v.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})} },
    annotations: { yaxis:[{ y:startCapital, borderColor:"#2d3748", borderWidth:1,
      strokeDashArray:3, label:{text:"Start",style:{color:"#4a5568",background:"transparent",fontSize:"9px"}} }] },
  };

  return (
    <div>
      <div className="amd-chart-label">EQUITY CURVE — AMD Strategy</div>
      <div className="amd-equity-summary">
        <span>Start <strong>${fmt(startCapital)}</strong></span>
        <span>→</span>
        <span style={{color:isUp?"var(--green)":"var(--red)"}}>
          End <strong>${fmt(final)}</strong>
          <span style={{marginLeft:6}}>({fmtP((final-startCapital)/startCapital*100)})</span>
        </span>
      </div>
      <Chart options={options} series={[{name:"Portfolio",data:curve}]} type="area" height={160} />
    </div>
  );
}

// ─── Stats grid ───────────────────────────────────────────────────────────────
function StatsGrid({ stats }) {
  if (!stats || stats.total_trades === 0) return (
    <div className="amd-empty">Run backtest to see results</div>
  );
  const items = [
    ["Trades",       stats.total_trades,                null],
    ["Win Rate",     `${stats.win_rate}%`,              stats.win_rate>=50?"var(--green)":"var(--red)"],
    ["Return",       fmtP(stats.total_return),          stats.total_return>=0?"var(--green)":"var(--red)"],
    ["Total PnL",    `${stats.total_pnl>=0?"+":""}$${Math.abs(stats.total_pnl).toFixed(2)}`,
                                                        stats.total_pnl>=0?"var(--green)":"var(--red)"],
    ["Sharpe",       stats.sharpe,                      stats.sharpe>=1?"var(--green)":stats.sharpe>=0?"var(--yellow)":"var(--red)"],
    ["Max DD",       `${stats.max_drawdown}%`,          "var(--red)"],
    ["Profit Factor",stats.profit_factor,               stats.profit_factor>=1.5?"var(--green)":stats.profit_factor>=1?"var(--yellow)":"var(--red)"],
    ["Expectancy",   `$${stats.expectancy}`,            stats.expectancy>=0?"var(--green)":"var(--red)"],
    ["Take Profits", `${stats.take_profits} ✅`,         "var(--green)"],
    ["Stop Losses",  `${stats.stop_losses} ❌`,          "var(--red)"],
    ["Avg Win",      `$${stats.avg_win}`,               "var(--green)"],
    ["Avg Loss",     `$${stats.avg_loss}`,              "var(--red)"],
  ];
  return (
    <div className="amd-stats-grid">
      {items.map(([l,v,c]) => (
        <div key={l} className="amd-stat-card">
          <div className="amd-stat-label">{l}</div>
          <div className="amd-stat-value" style={c?{color:c}:{}}>{v}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Trade log ────────────────────────────────────────────────────────────────
function TradeLog({ trades }) {
  if (!trades || trades.length === 0) return (
    <div className="amd-empty">No trades yet — run backtest first</div>
  );
  return (
    <div className="amd-trade-scroll">
      <table className="amd-trade-table">
        <thead>
          <tr>
            <th>#</th><th>Side</th><th>Entry Time</th><th>Exit Time</th>
            <th>Entry</th><th>Exit</th><th>SL</th><th>TP</th>
            <th>PnL</th><th>Result</th><th>Hrs</th>
          </tr>
        </thead>
        <tbody>
          {trades.map((t,i) => (
            <tr key={i} className={t.win?"tr-win":t.reason==="BREAKEVEN"?"tr-be":"tr-loss"}>
              <td style={{color:"var(--t3)"}}>{t.num}</td>
              <td><span className={`side-badge ${t.side==="LONG"?"long":"short"}`}>{t.side}</span></td>
              <td style={{color:"var(--t2)",fontSize:9}}>{t.entry_time}</td>
              <td style={{color:"var(--t2)",fontSize:9}}>{t.exit_time}</td>
              <td>${fmt(t.entry)}</td>
              <td>${fmt(t.exit)}</td>
              <td className="dn">${fmt(t.sl)}</td>
              <td className="up">${fmt(t.tp)}</td>
              <td className={t.pnl>=0?"up":"dn"} style={{fontWeight:600}}>
                {t.pnl>=0?"+":""}${Math.abs(t.pnl).toFixed(2)}
              </td>
              <td>
                <span className={`bt-reason ${t.reason==="TAKE PROFIT"?"tp":"sl"}`}>
                  {t.reason==="TAKE PROFIT"?"✅ TP":"❌ SL"}
                </span>
              </td>
              <td style={{color:"var(--t3)"}}>{t.duration_h}h</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Main AMD Panel ───────────────────────────────────────────────────────────
export default function AMDPanel({ visible, onClose }) {
  const [tab,          setTab]          = useState("signal");
  const [liveSignal,   setLiveSignal]   = useState(null);
  const [liveLoading,  setLiveLoading]  = useState(false);
  const [btResult,     setBtResult]     = useState(null);
  const [btLoading,    setBtLoading]    = useState(false);
  const [btError,      setBtError]      = useState(null);
  const [paramsChanged, setParamsChanged] = useState(false);   // track stale results
  const signalTimer = useRef(null);

  // Params
  const [symbol,        setSymbol]        = useState("ETHUSDT");
  const markChanged = () => { if (btResult) setParamsChanged(true); };
  const [days,          setDays]          = useState(180);
  const [rangeLookback, setRangeLookback] = useState(20);
  const [maxRangePct,   setMaxRangePct]   = useState(3.0);
  const [sweepBuffer,   setSweepBuffer]   = useState(0.001);
  const [riskPct,       setRiskPct]       = useState(2.0);
  const [rrRatio,       setRrRatio]       = useState(2.0);

  if (!visible) return null;

  // ── Fetch live signal ──────────────────────────────────────────────────────
  const fetchSignal = async () => {
    setLiveLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/amd/signal?symbol=${symbol}&range_lookback=${rangeLookback}&max_range_pct=${maxRangePct}&sweep_buffer=${sweepBuffer}&rr_ratio=${rrRatio}`
      );
      const data = await res.json();
      setLiveSignal(data);
    } catch (e) {
      setLiveSignal({ signal:"ERROR", description: "Cannot reach backend: " + e.message });
    } finally {
      setLiveLoading(false);
    }
  };

  // ── Run backtest ───────────────────────────────────────────────────────────
  const runBacktest = async () => {
    setBtLoading(true);
    setBtError(null);
    setBtResult(null);
    try {
      const params = new URLSearchParams({
        symbol, days, range_lookback: rangeLookback,
        max_range_pct: maxRangePct, sweep_buffer: sweepBuffer,
        risk_per_trade: riskPct / 100,
        rr_ratio: rrRatio,
      });
      const res  = await fetch(`${API_BASE}/api/amd/backtest?${params}`);
      const data = await res.json();
      if (data.error) setBtError(data.error);
      else { setBtResult(data); setParamsChanged(false); }
    } catch (e) {
      setBtError("Backend error: " + e.message);
    } finally {
      setBtLoading(false);
    }
  };

  // Auto-refresh signal every 2 min
  useEffect(() => {
    fetchSignal();
    signalTimer.current = setInterval(fetchSignal, 120_000);
    return () => clearInterval(signalTimer.current);
  }, [symbol]);

  return (
    <div className="amd-panel">
      {/* ── Header ── */}
      <div className="amd-header">
        <div className="amd-header-left">
          <div className="amd-logo">🎯</div>
          <div>
            <div className="amd-title">AMD Strategy</div>
            <div className="amd-sub">Accumulation · Manipulation · Distribution · Smart Money</div>
          </div>
        </div>
        <button className="amd-close" onClick={onClose}>✕</button>
      </div>

      {/* ── Settings bar ── */}
      <div className="amd-settings-bar">
        <div className="amd-setting">
          <span>Pair</span>
          <select className="amd-select" value={symbol} onChange={e=>{setSymbol(e.target.value);setBtResult(null);setParamsChanged(false);}}>
            <option value="ETHUSDT">ETH/USDT</option>
            <option value="BTCUSDT">BTC/USDT</option>
            <option value="SOLUSDT">SOL/USDT</option>
            <option value="BNBUSDT">BNB/USDT</option>
          </select>
        </div>
        <div className="amd-setting">
          <span>Days</span>
          <select className="amd-select" value={days} onChange={e=>{setDays(Number(e.target.value));markChanged();}}>
            <option value={30}>30d</option>
            <option value={90}>90d</option>
            <option value={180}>180d</option>
            <option value={365}>1 year</option>
          </select>
        </div>
        <div className="amd-setting">
          <span>Range%</span>
          <input className="amd-input" type="number" value={maxRangePct} step={0.5} min={1} max={8}
            onChange={e=>{setMaxRangePct(Number(e.target.value));markChanged();}} />
        </div>
        <div className="amd-setting">
          <span>Risk%</span>
          <input className="amd-input" type="number" value={riskPct} step={0.5} min={0.5} max={10}
            onChange={e=>{setRiskPct(Number(e.target.value));markChanged();}} />
        </div>
        <div className="amd-setting">
          <span>R:R</span>
          <select className="amd-select" value={rrRatio} onChange={e=>{setRrRatio(Number(e.target.value));markChanged();}}>
            <option value={1.0}>1:1</option>
            <option value={1.5}>1:1.5</option>
            <option value={2.0}>1:2</option>
            <option value={2.5}>1:2.5</option>
            <option value={3.0}>1:3</option>
            <option value={4.0}>1:4</option>
          </select>
        </div>
        <button className={`amd-run-btn${paramsChanged?" amd-run-stale":""}`} onClick={runBacktest} disabled={btLoading}>
          {btLoading ? "⏳ Running…" : "▶ Run Backtest"}
        </button>
        <button className="amd-signal-btn" onClick={fetchSignal} disabled={liveLoading}>
          {liveLoading ? "⏳" : "🔄 Refresh Signal"}
        </button>
      </div>

      {/* ── Tabs ── */}
      <div className="amd-tabs">
        {[
          {key:"signal",  label:"Live Signal"},
          {key:"stats",   label:`Stats${btResult?` (${btResult.stats?.total_trades} trades)`:""}` },
          {key:"equity",  label:"Equity"},
          {key:"trades",  label:`Trades${btResult?` (${btResult.trades?.length})`:""}` },
          {key:"about",   label:"How It Works"},
        ].map(t=>(
          <div key={t.key} className={`amd-tab ${tab===t.key?"active":""}`} onClick={()=>setTab(t.key)}>
            {t.label}
          </div>
        ))}
      </div>

      {/* ── Content ── */}
      <div className="amd-content">

        {/* Signal tab */}
        {tab==="signal" && (
          <>
            <LiveSignalCard signal={liveSignal} loading={liveLoading} />
            {liveSignal?.signal==="WATCHING" && (
              <div className="amd-phase-guide">
                <div className="amd-phase-step active">
                  <div className="amd-step-num">1</div>
                  <div><strong>Accumulation</strong><p>Price ranging sideways. Smart money accumulating positions quietly.</p></div>
                </div>
                <div className="amd-phase-step">
                  <div className="amd-step-num">2</div>
                  <div><strong>Manipulation</strong><p>Fake breakout — price sweeps stops above/below range to trap retail.</p></div>
                </div>
                <div className="amd-phase-step">
                  <div className="amd-step-num">3</div>
                  <div><strong>Distribution</strong><p>Price moves in true direction. Enter after sweep confirmation.</p></div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Stats tab */}
        {tab==="stats" && (
          <>
            {btError && <div className="amd-error">❌ {btError}</div>}
            {paramsChanged && btResult && !btLoading && (
              <div className="amd-stale-warning">
                ⚠️ Parameters changed — results below are from previous run. Click <strong>▶ Run Backtest</strong> to update.
              </div>
            )}
            {btLoading && <div className="amd-loading">⏳ Fetching {days} days of {symbol} data from Binance…<br/><span style={{fontSize:9,color:"var(--t3)"}}>This may take 10-30 seconds</span></div>}
            {btResult && !btLoading && (
              <>
                <div className="amd-bt-meta">
                  <span>📊 {btResult.symbol} · {btResult.days}d · {btResult.total_ranges} ranges detected</span>
                  <span>30m range detection · 15m entry · RR 1:2</span>
                </div>
                <StatsGrid stats={btResult.stats} />
              </>
            )}
            {!btResult && !btLoading && !btError && (
              <div className="amd-empty">
                Configure params above and click <strong>▶ Run Backtest</strong><br/>
                <span style={{fontSize:9,color:"var(--t3)"}}>Fetches live data from Binance — no CSV needed</span>
              </div>
            )}
          </>
        )}

        {/* Equity tab */}
        {tab==="equity" && (
          <>
            {paramsChanged && btResult && <div className="amd-stale-warning">⚠️ Parameters changed — re-run backtest to update.</div>}
          <>
            {btResult?.equity_curve
              ? <EquityChart curve={btResult.equity_curve} startCapital={10_000} />
              : <div className="amd-empty">Run backtest first to see equity curve</div>
            }
          </>
          </>
        )}

        {/* Trades tab */}
        {tab==="trades" && <TradeLog trades={btResult?.trades} />}

        {/* About tab */}
        {tab==="about" && (
          <div className="amd-about">
            <div className="amd-about-section">
              <div className="amd-about-title">🏗 Phase 1 — Accumulation (30min)</div>
              <p>Identifies sideways consolidation ranges where price moves within a tight band. Uses ATR contraction to confirm low volatility (smart money quietly building positions). Range height must be between {0.5}% and {maxRangePct}% of price.</p>
            </div>
            <div className="amd-about-section">
              <div className="amd-about-title">⚡ Phase 2 — Manipulation (15min)</div>
              <p>Detects liquidity sweeps — fake breakouts beyond the range that trigger retail stop losses. A <strong>bearish sweep</strong> (spike above range high, closes back inside) sets up a SHORT. A <strong>bullish sweep</strong> (spike below range low, closes back inside) sets up a LONG. Entry is on the candle that closes back inside the range.</p>
            </div>
            <div className="amd-about-section">
              <div className="amd-about-title">📤 Phase 3 — Distribution (15min)</div>
              <p>Execute the trade after sweep confirmation. Stop loss is placed <strong>beyond the sweep wick</strong> (0.15% buffer). Take profit is <strong>1:{rrRatio} Risk:Reward</strong>. Position size = 2% capital risk per trade.</p>
            </div>
            <div className="amd-about-params">
              <div className="amd-about-title">⚙ Current Parameters</div>
              <div className="amd-params-list">
                <div><span>Pair</span><strong>{symbol}</strong></div>
                <div><span>Range TF</span><strong>30 min</strong></div>
                <div><span>Entry TF</span><strong>15 min</strong></div>
                <div><span>Max Range</span><strong>{maxRangePct}% of price</strong></div>
                <div><span>Sweep Buffer</span><strong>{(sweepBuffer*100).toFixed(2)}%</strong></div>
                <div><span>RR Ratio</span><strong>1:{rrRatio}</strong></div>
                <div><span>Risk/Trade</span><strong>{riskPct}%</strong></div>
                <div><span>Lookback</span><strong>{rangeLookback} candles</strong></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}