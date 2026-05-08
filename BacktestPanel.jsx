import React, { useState } from "react";
import Chart from "react-apexcharts";

// ── Metric card ────────────────────────────────────────────────────────────────
function MetricCard({ label, value, color }) {
  return (
    <div className="bt-metric-card">
      <div className="bt-metric-label">{label}</div>
      <div className="bt-metric-value" style={{ color: color || "var(--t1)" }}>{value}</div>
    </div>
  );
}

// ── Equity curve chart ─────────────────────────────────────────────────────────
function EquityChart({ equity }) {
  // equity is already [{x: unix_ms, y: capital}, ...]
  if (!equity || equity.length < 2) {
    return <div className="bt-empty">No equity data — run backend with your CSV files</div>;
  }

  const startVal = equity[0]?.y ?? 10000;
  const endVal   = equity[equity.length - 1]?.y ?? 10000;
  const isUp     = endVal >= startVal;

  const series = [{
    name: "Portfolio",
    data: equity   // ✅ direct {x, y} — ApexCharts datetime handles ms natively
  }];

  const options = {
    chart: {
      type: "area",
      background: "transparent",
      toolbar: { show: false },
      animations: { enabled: false },
      zoom: { enabled: true, type: "x" },
    },
    dataLabels: { enabled: false },
    stroke: { curve: "smooth", width: 2 },
    colors: [isUp ? "#00e5c0" : "#f23645"],
    fill: {
      type: "gradient",
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.20,
        opacityTo:   0.01,
        stops: [0, 100],
        colorStops: [{
          offset: 0,
          color: isUp ? "#00e5c0" : "#f23645",
          opacity: 0.20
        }, {
          offset: 100,
          color: isUp ? "#00e5c0" : "#f23645",
          opacity: 0.0
        }]
      }
    },
    // ✅ xaxis type datetime — reads ms timestamps correctly
    xaxis: {
      type: "datetime",
      labels: {
        datetimeUTC: false,
        style: { colors: "#4a5568", fontSize: "10px", fontFamily: "JetBrains Mono, monospace" },
        datetimeFormatter: { year: "yyyy", month: "MMM 'yy", day: "dd MMM", hour: "dd MMM" },
      },
      axisBorder: { color: "#1a1f2e" },
      axisTicks:  { color: "#1a1f2e" },
    },
    yaxis: {
      labels: {
        style: { colors: "#4a5568", fontSize: "10px", fontFamily: "JetBrains Mono, monospace" },
        formatter: v => "$" + Number(v).toLocaleString("en-US", { maximumFractionDigits: 0 }),
        offsetX: -4,
      },
    },
    grid: {
      borderColor: "#111827",
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    // ✅ Single clean tooltip — no stacking, no duplicate series
    tooltip: {
      theme: "dark",
      shared: false,
      intersect: false,
      x: { format: "dd MMM yyyy HH:mm" },
      y: {
        formatter: v => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      },
      custom: ({ series, seriesIndex, dataPointIndex, w }) => {
        const val  = series[seriesIndex][dataPointIndex];
        const pt   = w.globals.initialSeries[seriesIndex].data[dataPointIndex];
        const ts   = pt?.x ? new Date(pt.x).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "";
        const pnl  = val - startVal;
        const pct  = ((val - startVal) / startVal * 100).toFixed(2);
        const c    = pnl >= 0 ? "#00e5c0" : "#f23645";
        return `
          <div style="background:#0b0d12;border:1px solid #1a1f2e;padding:10px 14px;font-family:JetBrains Mono,monospace;font-size:11px;">
            <div style="color:#4a5568;font-size:9px;margin-bottom:6px;">${ts}</div>
            <div style="color:#d1d4dc;font-size:13px;font-weight:600;">$${Number(val).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</div>
            <div style="color:${c};font-size:10px;margin-top:3px;">${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)} (${pnl >= 0 ? "+" : ""}${pct}%)</div>
          </div>`;
      }
    },
    // ✅ $10,000 baseline annotation
    annotations: {
      yaxis: [{
        y: startVal,
        borderColor: "#2d3748",
        borderWidth: 1,
        strokeDashArray: 4,
        label: {
          text: `Start $${startVal.toLocaleString("en-US")}`,
          style: { color: "#4a5568", background: "transparent", fontSize: "9px", fontFamily: "JetBrains Mono, monospace" },
          position: "left",
          offsetX: 8,
        }
      }]
    },
    markers: { size: 0 },
    legend: { show: false },
  };

  return (
    <div style={{ marginTop: 8 }}>
      <div className="bt-section-label">EQUITY CURVE — Portfolio Growth Over Time</div>
      <div className="bt-equity-summary">
        <span style={{ color: "#4a5568" }}>Start</span>
        <span>${startVal.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
        <span style={{ color: "#4a5568", margin: "0 12px" }}>→</span>
        <span>End</span>
        <span style={{ color: isUp ? "var(--green)" : "var(--red)", fontWeight: 600 }}>
          ${endVal.toLocaleString("en-US", { minimumFractionDigits: 2 })}
        </span>
        <span style={{ color: isUp ? "var(--green)" : "var(--red)", marginLeft: 8 }}>
          ({isUp ? "+" : ""}{((endVal - startVal) / startVal * 100).toFixed(2)}%)
        </span>
        <span style={{ color: "#4a5568", marginLeft: 16, fontSize: 10 }}>
          {equity.length} data points
        </span>
      </div>
      <Chart options={options} series={series} type="area" height={200} />
    </div>
  );
}

// ── Trade log table ────────────────────────────────────────────────────────────
function TradeTable({ trades }) {
  if (!trades || trades.length === 0) {
    return <div className="bt-empty">No trades — check ADX / spread filter thresholds</div>;
  }

  const totalPnl = trades.reduce((s, t) => s + t.pnl, 0);

  return (
    <div style={{ marginTop: 8 }}>
      <div className="bt-section-label" style={{ display: "flex", justifyContent: "space-between" }}>
        <span>TRADE LOG — V2 Strategy · Death Cross SHORT Only</span>
        <span style={{ color: totalPnl >= 0 ? "var(--green)" : "var(--red)", fontWeight: 600 }}>
          {trades.length} trades · {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)} total
        </span>
      </div>
      <div className="bt-trade-scroll">
        <table className="bt-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Side</th>
              <th>Entry Time</th>
              <th>Exit Time</th>
              <th>Entry $</th>
              <th>Exit $</th>
              <th>SL</th>
              <th>TP</th>
              <th>PnL</th>
              <th>Result</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t, i) => (
              <tr key={i} className={t.reason === "TAKE PROFIT" ? "tr-win" : t.reason === "BREAKEVEN" ? "tr-be" : "tr-loss"}>
                <td style={{ color: "var(--t3)" }}>{t.num}</td>
                <td><span className="side-badge short">SHORT</span></td>
                <td style={{ color: "var(--t2)", fontSize: 9 }}>{t.entry_time}</td>
                <td style={{ color: "var(--t2)", fontSize: 9 }}>{t.exit_time}</td>
                <td>${t.entry.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
                <td>${t.exit.toLocaleString("en-US",  { minimumFractionDigits: 2 })}</td>
                <td className="dn">${t.sl.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
                <td className="up">${t.tp.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
                <td className={t.pnl > 0 ? "up" : t.pnl === 0 ? "" : "dn"} style={{ fontWeight: 600 }}>
                  {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                </td>
                <td>
                  <span className={`bt-reason ${t.reason === "TAKE PROFIT" ? "tp" : t.reason === "BREAKEVEN" ? "be" : "sl"}`}>
                    {t.reason === "TAKE PROFIT" ? "✅ TP" : t.reason === "BREAKEVEN" ? "🔒 BE" : "❌ SL"}
                  </span>
                </td>
                <td style={{ color: "var(--t3)" }}>{t.duration_h}h</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: "1px solid var(--border2)" }}>
              <td colSpan={8} style={{ padding: "6px 10px", color: "var(--t3)", fontSize: 9 }}>TOTAL</td>
              <td className={totalPnl >= 0 ? "up" : "dn"} style={{ fontWeight: 700, padding: "6px 10px" }}>
                {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)}
              </td>
              <td colSpan={2} style={{ padding: "6px 10px", color: "var(--t3)", fontSize: 9 }}>
                {trades.filter(t => t.reason === "TAKE PROFIT").length} TP ·
                {" "}{trades.filter(t => t.reason === "STOP LOSS").length} SL ·
                {" "}{trades.filter(t => t.reason === "BREAKEVEN").length} BE
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ── Main BacktestPanel ─────────────────────────────────────────────────────────
export default function BacktestPanel({ stats, trades, equity, debug }) {
  const [tab, setTab] = useState("stats");

  if (!stats) {
    return (
      <div className="bt-panel">
        <div className="bt-section-label">BACKTEST RESULTS</div>
        <div className="bt-empty" style={{ padding: "20px 0" }}>
          Waiting for backend data… make sure the backend is running on port 8000
        </div>
      </div>
    );
  }

  const isProfit = stats.total_pnl >= 0;
  const retColor = isProfit ? "var(--green)" : "var(--red)";

  return (
    <div className="bt-panel">
      {/* ── Header ── */}
      <div className="bt-header">
        <div>
          <div className="bt-title">
            EMA 50/200 Backtest
            <span className="bt-badge">V2 · LIVE</span>
          </div>
          <div className="bt-sub">
            Death Cross SHORT · ATR 3.5x · RR 2:1 ·
            ADX&gt;{debug?.calibrated_adx ?? 25} ·
            Spread&gt;{debug?.calibrated_spread_pct ?? 0.5}% ·
            Trail@66%
            {debug && (
              <span style={{ marginLeft: 12, color: "var(--t3)" }}>
                · {debug.total_candles?.toLocaleString()} candles · {debug.trades_found} trades found
              </span>
            )}
          </div>
        </div>
        <div className="bt-pnl" style={{ color: retColor }}>
          {isProfit ? "+" : ""}${stats.total_pnl.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          <span className="bt-ret" style={{ color: retColor }}>
            {" "}({isProfit ? "+" : ""}{stats.total_return}%)
          </span>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="bt-tabs">
        {["stats", "equity", "trades"].map(t => (
          <div key={t} className={`bt-tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>
            {t.toUpperCase()}
            {t === "trades" && trades?.length ? <span className="bt-tab-count">{trades.length}</span> : null}
          </div>
        ))}
      </div>

      {/* ── Stats tab ── */}
      {tab === "stats" && (
        <div>
          <div className="bt-metrics-grid">
            <MetricCard label="Total Trades"   value={stats.total_trades} />
            <MetricCard label="Win Rate"        value={`${stats.win_rate}%`}
              color={stats.win_rate >= 50 ? "var(--green)" : stats.win_rate >= 35 ? "var(--yellow)" : "var(--red)"} />
            <MetricCard label="Total Return"    value={`${isProfit ? "+" : ""}${stats.total_return}%`} color={retColor} />
            <MetricCard label="Final Capital"   value={`$${stats.final_capital.toLocaleString("en-US", { minimumFractionDigits: 2 })}`} color={retColor} />
            <MetricCard label="Sharpe Ratio"    value={stats.sharpe}
              color={stats.sharpe > 1.5 ? "var(--green)" : stats.sharpe > 0 ? "var(--yellow)" : "var(--red)"} />
            <MetricCard label="Max Drawdown"    value={`${stats.max_drawdown}%`} color="var(--red)" />
            <MetricCard label="Profit Factor"   value={stats.profit_factor}
              color={stats.profit_factor >= 1.5 ? "var(--green)" : stats.profit_factor >= 1 ? "var(--yellow)" : "var(--red)"} />
            <MetricCard label="Expectancy"      value={`$${stats.expectancy}`}
              color={stats.expectancy > 0 ? "var(--green)" : "var(--red)"} />
            <MetricCard label="Take Profits"    value={`${stats.take_profits} ✅`} color="var(--green)" />
            <MetricCard label="Stop Losses"     value={`${stats.stop_losses} ❌`}  color="var(--red)"   />
            <MetricCard label="Avg Win"         value={`$${stats.avg_win}`}  color="var(--green)" />
            <MetricCard label="Avg Loss"        value={`$${stats.avg_loss}`} color="var(--red)"   />
          </div>

          <div className="bt-strategy-row">
            <div className="bt-strat-item">
              <span>Strategy</span><span>EMA 50/200 Death Cross SHORT</span>
            </div>
            <div className="bt-strat-item">
              <span>Data Range</span><span>Sep 2025 → Feb 2026 · 4,344 candles</span>
            </div>
            <div className="bt-strat-item">
              <span>Capital</span><span>$10,000 · 2% risk per trade</span>
            </div>
            <div className="bt-strat-item">
              <span>Filters (auto-calibrated)</span>
              <span>ADX &gt; {debug?.calibrated_adx ?? 25} · Spread &gt; {debug?.calibrated_spread_pct ?? 0.5}% · Trail@66%</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Equity tab ── */}
      {tab === "equity" && <EquityChart equity={equity} />}

      {/* ── Trades tab ── */}
      {tab === "trades" && <TradeTable trades={trades} />}
    </div>
  );
}