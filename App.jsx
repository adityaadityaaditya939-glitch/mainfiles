import React, { useState, useEffect, useRef } from "react";
import "./global.css";
import LoginPage     from "./LoginPage";
import PriceChart    from "./PriceChart";
import OrderPanel    from "./OrderPanel";
import BacktestPanel from "./BacktestPanel";
import AIAssistant   from "./AIAssistant";
import { useLiveData }      from "./useLiveData.js";
import PaperTradingPanel   from "./PaperTradingPanel.jsx";
import StrategiesPage       from "./StrategiesPage.jsx";
import AMDPanel             from "./AMDPanel.jsx";
import { PAIRS, PAIR_CHANGES, INITIAL_PRICES, STRATEGIES, TRADES, NAV_ITEMS } from "./constants.js";
import { API_BASE } from "./config.js";

// ─── Auth helpers ─────────────────────────────────────────────────────────────
function getStoredAuth() {
  try {
    const token = localStorage.getItem("algotrade_token");
    const user  = JSON.parse(localStorage.getItem("algotrade_user") || "null");
    return token && user ? { token, user } : null;
  } catch { return null; }
}
function clearAuth() {
  localStorage.removeItem("algotrade_token");
  localStorage.removeItem("algotrade_user");
}

const fmtPrice = v => {
  if (!v && v !== 0) return "—";
  return Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 900);
  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth <= 900);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);
  return isMobile;
}

// ─── SVG icons ────────────────────────────────────────────────────────────────
const Icons = {
  chart:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  watchlist:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
  order:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  backtest: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
  ai:       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
};

// ─── Signal Alert Banner ──────────────────────────────────────────────────────
function SignalAlertBanner({ alert, onDismiss }) {
  if (!alert) return null;
  const isLong = alert.signal === "LONG";
  const color  = isLong ? "var(--green)" : "var(--red)";
  const bg     = isLong ? "rgba(8,153,129,0.12)" : "rgba(242,54,69,0.12)";
  return (
    <div className="signal-alert-banner" style={{ background: bg, borderColor: color }}>
      <div className="signal-alert-icon" style={{ color }}>
        {isLong ? "▲" : "▼"}
      </div>
      <div className="signal-alert-body">
        <div className="signal-alert-title" style={{ color }}>
          🚨 {alert.signal} SIGNAL — {alert.symbol}
          <span className="signal-alert-strength"> {alert.strength}</span>
        </div>
        <div className="signal-alert-details">
          Entry: <strong>${alert.entry?.toLocaleString()}</strong>
          &nbsp;·&nbsp;SL: <strong style={{color:"var(--red)"}}>${alert.stop_loss?.toLocaleString()}</strong>
          &nbsp;·&nbsp;TP: <strong style={{color:"var(--green)"}}>${alert.take_profit?.toLocaleString()}</strong>
          &nbsp;·&nbsp;RSI: {alert.rsi} · ADX: {alert.adx}
        </div>
      </div>
      <button className="signal-alert-close" onClick={onDismiss}>✕</button>
    </div>
  );
}

// ─── Live signal badge for pair row ───────────────────────────────────────────
function SignalBadge({ signal }) {
  if (!signal?.signal || signal.signal === "NEUTRAL") return null;
  const s = signal.signal;
  if (s === "SHORT" || s === "SHORT_BIAS") return <span className="sig-badge short">▼</span>;
  if (s === "LONG"  || s === "LONG_BIAS")  return <span className="sig-badge long">▲</span>;
  return null;
}

// ─── User menu ────────────────────────────────────────────────────────────────
function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div className="user-menu-wrap" ref={ref}>
      <div className="user-avatar" onClick={() => setOpen(o => !o)}>
        <div className="user-avatar-circle">{(user.username?.[0] ?? user.email[0]).toUpperCase()}</div>
        <span className="user-name">{user.username ?? user.email.split("@")[0]}</span>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      {open && (
        <div className="user-dropdown">
          <div className="user-dropdown-header">
            <div className="user-dropdown-name">{user.username}</div>
            <div className="user-dropdown-email">{user.email}</div>
          </div>
          <div className="user-dropdown-divider" />
          <div className="user-dropdown-item danger" onClick={() => { setOpen(false); onLogout(); }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            Sign Out
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Watchlist content ─────────────────────────────────────────────────────────
function WatchlistContent({ livePrices, allSignals, selected, onSelect, onClose }) {
  const cryptoPairs = ["BTC/USDT","ETH/USDT","SOL/USDT","BNB/USDT"];
  const metalsPairs = ["XAU/USD","XAG/USD"];

  const PairRow = ({ pair }) => {
    const meta   = PAIRS[pair];
    const sym    = pair.replace("/","");
    const live   = livePrices[sym];
    const price  = live?.price ?? INITIAL_PRICES[pair];
    const chg    = live?.change_pct ?? parseFloat(PAIR_CHANGES[pair]);
    const signal = allSignals[sym];
    return (
      <div className={`pair-row${pair===selected?" active":""}`} onClick={() => { onSelect(pair); onClose?.(); }}>
        <div className="pair-icon" style={{background:meta.bg,color:meta.color}}>{meta.icon}</div>
        <div className="pair-info">
          <div className="pair-name">{pair} <SignalBadge signal={signal} /></div>
          <div className="pair-sub">{meta.sub}</div>
        </div>
        <div className="pair-price">
          <div className="pair-val">{fmtPrice(price)}</div>
          <div className={`pair-chg ${chg>=0?"up":"dn"}`}>{chg>=0?"+":""}{Number(chg).toFixed(2)}%</div>
        </div>
      </div>
    );
  };
  return (
    <>
      <div className="sidebar-section"><div className="sidebar-title">Crypto Pairs</div>{cryptoPairs.map(p=><PairRow key={p} pair={p}/>)}</div>
      <div className="sidebar-section"><div className="sidebar-title">Precious Metals</div>{metalsPairs.map(p=><PairRow key={p} pair={p}/>)}</div>
      <div className="sidebar-section"><div className="sidebar-title">Watchlist</div><div className="add-pair">+ Add pair</div></div>
      <div className="sidebar-section perf-strip">
        <div className="sidebar-title">Today's P&amp;L</div>
        <div className="perf-row"><span>Total PnL</span><span className="up">+$2,798</span></div>
        <div className="perf-row"><span>Win Rate</span><span>68.4%</span></div>
        <div className="perf-row"><span>Trades</span><span>47</span></div>
        <div className="perf-row"><span>Sharpe</span><span>2.14</span></div>
      </div>
    </>
  );
}

// ─── Chart header ─────────────────────────────────────────────────────────────
function ChartHeader({ pair, livePrice, isConnected, liveSignal }) {
  const meta   = PAIRS[pair];
  const price  = livePrice?.price;
  const chg    = livePrice?.change_pct ?? parseFloat(PAIR_CHANGES[pair]);
  const high   = livePrice?.high_24h   ?? meta.h;
  const low    = livePrice?.low_24h    ?? meta.l;
  const vol    = livePrice?.volume_24h;
  const sig    = liveSignal;

  return (
    <div className="chart-header">
      <div className="chart-pair-block">
        <div className="chart-pair-icon" style={{background:meta.bg,color:meta.color}}>{meta.icon}</div>
        <div>
          <div className="chart-pair">{pair}</div>
          <div className="chart-exchange">{meta.ex}</div>
        </div>
      </div>
      <div className="chart-price-block">
        <div className="chart-price">${fmtPrice(price)}</div>
        <div className={`chart-chg ${chg>=0?"up":"dn"}`}>{chg>=0?"+":""}{Number(chg).toFixed(2)}%</div>
      </div>
      <div className="chart-stats">
        <div className="stat"><div className="stat-label">24H High</div><div className="stat-val up">{fmtPrice(high)}</div></div>
        <div className="stat"><div className="stat-label">24H Low</div><div className="stat-val dn">{fmtPrice(low)}</div></div>
        {vol && <div className="stat"><div className="stat-label">Volume</div><div className="stat-val">{Number(vol).toLocaleString("en-US",{maximumFractionDigits:0})}</div></div>}
        {sig && <>
          <div className="stat"><div className="stat-label">RSI(14)</div>
            <div className="stat-val" style={{color:sig.rsi>70?"var(--red)":sig.rsi<30?"var(--green)":"var(--t1)"}}>{sig.rsi}</div>
          </div>
          <div className="stat"><div className="stat-label">Signal</div>
            <div className="stat-val" style={{color:sig.signal?.includes("SHORT")?"var(--red)":sig.signal?.includes("LONG")?"var(--green)":"var(--t2)",fontSize:10,fontWeight:600}}>
              {sig.signal || "—"}
            </div>
          </div>
        </>}
      </div>
      {/* Live connection indicator */}
      <div className="backend-badge">
        <div className={`status-dot ${isConnected?"live":"dead"}`}></div>
        {isConnected ? "Live" : "Connecting…"}
      </div>
    </div>
  );
}

// ─── Right sidebar ─────────────────────────────────────────────────────────────
function RightSidebarContent({ pair, livePrice, onOrder, backtestStats }) {
  const price = livePrice?.price;
  return (
    <>
      <OrderPanel pair={pair} price={price} onOrder={onOrder} />
      {backtestStats && (
        <div className="panel-section bt-sidebar-strip">
          <div className="panel-head">Backtest V2 · Results<span className="bt-live-dot"/></div>
          <div className="bt-strip-grid">
            {[["Return",`${backtestStats.total_return>=0?"+":""}${backtestStats.total_return}%`,backtestStats.total_return>=0?"var(--green)":"var(--red)"],
              ["PnL",`${backtestStats.total_pnl>=0?"+":""}$${backtestStats.total_pnl.toFixed(2)}`,backtestStats.total_pnl>=0?"var(--green)":"var(--red)"],
              ["Trades",backtestStats.total_trades,null],["Win Rate",`${backtestStats.win_rate}%`,null],
              ["Sharpe",backtestStats.sharpe,null],["Max DD",`${backtestStats.max_drawdown}%`,"var(--red)"],
              ["TPs",`${backtestStats.take_profits} ✅`,"var(--green)"],["SLs",`${backtestStats.stop_losses} ❌`,"var(--red)"],
            ].map(([l,v,c])=>(
              <div key={l} className="bt-strip-item"><span>{l}</span><span style={c?{color:c}:{}}>{v}</span></div>
            ))}
          </div>
        </div>
      )}
      <div className="panel-section">
        <div className="panel-head">Open Positions</div>
        <table className="pos-table"><thead><tr><th>Pair</th><th>Size</th><th>PnL</th></tr></thead>
          <tbody>
            <tr><td><span className="side-badge long">LONG</span> BTC</td><td>0.074</td><td className="up">+$148</td></tr>
            <tr><td><span className="side-badge short">SHORT</span> ETH</td><td>1.42</td><td className="dn">-$32</td></tr>
            <tr><td><span className="side-badge long">LONG</span> XAU</td><td>0.5</td><td className="up">+$18</td></tr>
          </tbody>
        </table>
      </div>
      <div className="panel-section">
        <div className="panel-head">Algo Strategies</div>
        <div className="algo-config">
          {STRATEGIES.map(s=>(
            <div key={s.name} className="config-card">
              <div className="config-name">{s.name}</div>
              <div className="config-desc">{s.desc}</div>
              <div className={`config-badge ${s.cls}`}>{s.badge}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="panel-section trade-log-panel">
        <div className="panel-head">Recent Trades</div>
        <div className="trade-log">
          {TRADES.map((t,i)=>(
            <div key={i} className="trade-row">
              <span className={`side-badge ${t.side==="buy"?"long":"short"}`}>{t.side.toUpperCase()}</span>
              <span className="trade-pair">{t.pair}</span>
              <span className="trade-price">{t.price}</span>
              <span className="trade-time">{t.time}</span>
              <span className={`trade-pnl ${t.pnl.startsWith("+")?"up":"dn"}`}>{t.pnl}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ─── Mobile slide panel ────────────────────────────────────────────────────────
function MobileSlidePanel({ onClose, children }) {
  return (
    <>
      <div className="mobile-panel-overlay" onClick={onClose} />
      <div className="mobile-panel-slide">
        <div className="mobile-panel-handle" />
        <div style={{padding:"8px 0 16px"}}>{children}</div>
      </div>
    </>
  );
}

// ─── Mobile bottom nav ─────────────────────────────────────────────────────────
function MobileBottomNav({ active, onTab, btPnl }) {
  const tabs = [
    {key:"chart",     label:"Chart",    icon:Icons.chart},
    {key:"watchlist", label:"Pairs",    icon:Icons.watchlist},
    {key:"order",     label:"Order",    icon:Icons.order},
    {key:"backtest",  label:"Backtest", icon:Icons.backtest},
    {key:"ai",        label:"AI",       icon:Icons.ai},
  ];
  return (
    <nav className="mobile-bottomnav">
      {tabs.map(t => (
        <div key={t.key} className={`mobile-bottomnav-item${active===t.key?" active":""}${t.key==="ai"?" ai-btn-mob":""}`}
          onClick={() => onTab(t.key)}>
          {t.icon}
          <span>{t.key==="backtest" && btPnl != null ? `${btPnl>=0?"+":""}$${Math.abs(btPnl).toFixed(0)}` : t.label}</span>
        </div>
      ))}
    </nav>
  );
}

// ─── Dashboard ─────────────────────────────────────────────────────────────────
function Dashboard({ user, token, onLogout }) {
  const [selectedPair, setSelectedPair] = useState("BTC/USDT");
  const [showBacktest,  setShowBacktest]  = useState(false);
  const [activePage,    setActivePage]    = useState("dashboard");
  const [showAMD,       setShowAMD]       = useState(false); // "dashboard"|"strategies"
  const [showPaper,     setShowPaper]      = useState(false);
  const [showAI,        setShowAI]        = useState(false);
  const [mobilePanel,   setMobilePanel]   = useState(null);
  const [mobileTab,     setMobileTab]     = useState("chart");
  const [backtestData,  setBacktestData]  = useState({ stats:null, trades:[], equity:[], debug:null });
  const isMobile = useIsMobile();

  // ── Real-time data hook ──────────────────────────────────────────────────────
  const {
    livePrice, livePrices, liveSignal, allSignals,
    chartData, isConnected, signalAlert, dismissAlert,
  } = useLiveData(selectedPair);

  // ── Fetch backtest stats once on mount ────────────────────────────────────
  useEffect(() => {
    fetch(`${API_BASE}/api/backtest`)
      .then(r => r.json())
      .then(res => {
        if (res.error) return;
        setBacktestData({
          stats:  res.v2_stats  || null,
          trades: res.v2_trades || [],
          equity: res.v2_equity || [],
          debug:  res.debug     || null,
        });
      })
      .catch(console.error);
  }, []);

  const handleOrder = async (side, pair, amount, price, lev) => {
    if (!token) return;
    try {
      await fetch(`${API_BASE}/api/orders/`, {
        method:"POST",
        headers:{"Content-Type":"application/json", Authorization:`Bearer ${token}`},
        body: JSON.stringify({pair, side, order_type:"market", amount, price, leverage:lev}),
      });
    } catch {}
  };

  const handleMobileTab = (tab) => {
    setMobileTab(tab);
    if      (tab==="watchlist") { setMobilePanel("watchlist"); setShowAI(false); setShowBacktest(false); }
    else if (tab==="order")     { setMobilePanel("order");     setShowAI(false); setShowBacktest(false); }
    else if (tab==="backtest")  { setShowBacktest(b=>!b); setMobilePanel(null); setShowAI(false); }
    else if (tab==="ai")        { setShowAI(b=>!b);       setMobilePanel(null); setShowBacktest(false); }
    else if (tab==="paper")     { setShowPaper(b=>!b);   setMobilePanel(null); setShowAI(false); setShowBacktest(false); }
    else                        { setMobilePanel(null); }
  };

  const aiContext = {
    pair:     selectedPair,
    price:    livePrice?.price,
    rsi:      liveSignal?.rsi,
    btReturn: backtestData.stats?.total_return,
    winRate:  backtestData.stats?.win_rate,
    sharpe:   backtestData.stats?.sharpe,
    trades:   backtestData.trades,
    emaTrend: liveSignal?.trend || "Unknown",
  };

  // Use live chart data if available, else fall back to backtest data
  const chartPrices  = chartData?.prices  || [];
  const chartEma50   = chartData?.ema50   || [];
  const chartEma200  = chartData?.ema200  || [];
  const chartRsi     = chartData?.rsi     || [];
  const chartBbUpper = chartData?.bbUpper || [];
  const chartBbLower = chartData?.bbLower || [];

  return (
    <div className="app">
      {/* ── Signal alert banner ── */}
      <SignalAlertBanner alert={signalAlert} onDismiss={dismissAlert} />

      {/* ── Topbar ── */}
      <header className="topbar">
        <div className="logo">ALGO<span>TRADE</span></div>
        <nav className="nav">
          {NAV_ITEMS.map(n => (
            <div key={n}
              className={`nav-item${(n==="Dashboard"&&activePage==="dashboard")||(n==="Strategies"&&activePage==="strategies")?" active":""}`}
              onClick={() => {
                if (n==="Backtest")   { setShowBacktest(b=>!b); }
                else if (n==="Strategies") { setActivePage(p=>p==="strategies"?"dashboard":"strategies"); }
                else if (n==="Dashboard")  { setActivePage("dashboard"); }
              }}>
              {n}
            </div>
          ))}
        </nav>
        <div className="topbar-right">
          <div className={`status-dot ${isConnected?"live":"dead"}`}></div>
          <div className="status-label">{isConnected?"Live data":"Connecting…"}</div>
          <button className={`btn-backtest ${showBacktest?"active":""}`}
            onClick={()=>setShowBacktest(b=>!b)}
            style={{display:isMobile?"none":"flex"}}>
            {showBacktest?"▼ Hide":"▲ Backtest"}
            {backtestData.stats && (
              <span className={`btn-bt-pnl ${backtestData.stats.total_pnl>=0?"up":"dn"}`}>
                {backtestData.stats.total_pnl>=0?" +":"  "}${backtestData.stats.total_pnl.toFixed(2)}
              </span>
            )}
          </button>
          <button className={`btn-ai ${showAI?"active":""}`}
            onClick={()=>setShowAI(b=>!b)}
            style={{display:isMobile?"none":"flex"}}>
            ✦ AI {showAI?"▼":"▲"}
          </button>
          <button className={`btn-paper ${showPaper?"active":""}`}
            onClick={()=>setShowPaper(b=>!b)}
            style={{display:isMobile?"none":"flex"}}>
            📋 Paper
          </button>
          <button className={`btn-amd ${showAMD?"active":""}`}
            onClick={()=>setShowAMD(b=>!b)}
            style={{display:isMobile?"none":"flex"}}>
            🎯 AMD
          </button>
          <div className="paper-badge">Paper</div>
          <UserMenu user={user} onLogout={onLogout} />
        </div>
      </header>

      {/* ── Strategies page ── */}
      {activePage === "strategies" && (
        <div className="page-overlay">
          <StrategiesPage onClose={() => setActivePage("dashboard")} />
        </div>
      )}

      {/* ── Backtest drawer ── */}
      {showBacktest && (
        <div className="backtest-drawer">
          <BacktestPanel stats={backtestData.stats} trades={backtestData.trades}
            equity={backtestData.equity} debug={backtestData.debug} />
        </div>
      )}

      {/* ── Main grid ── */}
      <main className="main-layout" style={{position:"relative"}}>
        {/* Left sidebar — desktop */}
        <aside className="panel sidebar-left">
          <WatchlistContent livePrices={livePrices} allSignals={allSignals}
            selected={selectedPair} onSelect={setSelectedPair} onClose={null} />
        </aside>

        {/* Center chart */}
        <section className="chart-section">
          <ChartHeader pair={selectedPair} livePrice={livePrice}
            isConnected={isConnected} liveSignal={liveSignal} />
          <div className="chart-container">
            <PriceChart
              prices={chartPrices} ema50={chartEma50} ema200={chartEma200}
              rsiData={chartRsi} bbUpper={chartBbUpper} bbLower={chartBbLower}
            />
          </div>
          <div className="algo-bar">
            <div className="algo-label">Strategies:</div>
            {[{name:"EMA 50/200",pnl:`${liveSignal?.signal||"—"}`,state:"running"},
              {name:"RSI Mean-Rev",pnl:"+$2,140",state:"running"},
              {name:"Bollinger",pnl:"-$210",state:"paused"}].map(a=>(
              <div key={a.name} className={`algo-chip ${a.state}`}>
                <div className="algo-chip-dot" style={{background:a.state==="running"?"var(--cyan)":"var(--yellow)"}}></div>
                <div className="algo-chip-name">{a.name}</div>
                <div className={`algo-chip-pnl ${a.pnl.startsWith("+")?"up":a.pnl.startsWith("-")?"dn":""}`}>{a.pnl}</div>
              </div>
            ))}
            <div className="algo-chip dashed"><div className="algo-chip-name">+ New</div></div>
          </div>
        </section>

        {/* Right sidebar — desktop */}
        <aside className="panel sidebar-right">
          <RightSidebarContent pair={selectedPair} livePrice={livePrice}
            onOrder={handleOrder} backtestStats={backtestData.stats} />
        </aside>

        {/* AI panel */}
        {showAI && (
          <div className="ai-overlay">
            <AIAssistant context={aiContext} visible={showAI} onClose={()=>setShowAI(false)} />
          </div>
        )}

        {/* Paper trading panel */}
        {showAMD && !showAI && !showPaper && (
          <div className="pt-overlay">
            <AMDPanel visible={showAMD} onClose={()=>setShowAMD(false)} />
          </div>
        )}

        {showPaper && !showAI && (
          <div className="pt-overlay">
            <PaperTradingPanel
              liveSignal={liveSignal}
              livePrices={livePrices}
              visible={showPaper}
              onClose={()=>setShowPaper(false)}
            />
          </div>
        )}
      </main>

      {/* ── Mobile slide panels ── */}
      {mobilePanel === "watchlist" && (
        <MobileSlidePanel onClose={()=>setMobilePanel(null)}>
          <WatchlistContent livePrices={livePrices} allSignals={allSignals}
            selected={selectedPair} onSelect={setSelectedPair} onClose={()=>setMobilePanel(null)} />
        </MobileSlidePanel>
      )}
      {mobilePanel === "order" && (
        <MobileSlidePanel onClose={()=>setMobilePanel(null)}>
          <RightSidebarContent pair={selectedPair} livePrice={livePrice}
            onOrder={handleOrder} backtestStats={backtestData.stats} />
        </MobileSlidePanel>
      )}

      <MobileBottomNav active={mobileTab} onTab={handleMobileTab} btPnl={backtestData.stats?.total_pnl} />
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const handleLogin  = (user, token) => setAuth({ user, token });
  const handleLogout = async () => {
    try {
      if (auth?.token)
        await fetch(`${API_BASE}/api/auth/logout`, { method:"POST", headers:{Authorization:`Bearer ${auth.token}`} });
    } catch {}
    clearAuth(); setAuth(null);
  };
  if (!auth) return <LoginPage onLogin={handleLogin} />;
  return <Dashboard user={auth.user} token={auth.token} onLogout={handleLogout} />;
}
// command to runvite
// npm run dev