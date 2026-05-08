import React, { useState, useReducer } from "react";

const DEFAULT_STRATEGIES = [
  {
    id: "ema_50_200", name: "EMA 50/200 Crossover", short_name: "EMA Cross",
    description: "Trades Death Cross (SHORT) and Golden Cross (LONG) using EMA 50/200. Filters by ADX strength and EMA spread to avoid whipsaw entries.",
    type: "Trend Following", status: "live", pairs: ["BTCUSDT","ETHUSDT"], interval: "1h",
    params: {
      atr_mult:       { value:3.5,  min:1.0, max:8.0,  step:0.5,  label:"ATR Stop Multiplier",  unit:"x",    desc:"Stop loss = ATR × this" },
      rr_ratio:       { value:2.0,  min:1.0, max:5.0,  step:0.5,  label:"Risk:Reward Ratio",     unit:":1",   desc:"TP = stop distance × this" },
      adx_min:        { value:25.0, min:0,   max:50,   step:5,    label:"Minimum ADX",           unit:"",     desc:"Only trade when ADX above this" },
      min_ema_spread: { value:0.03, min:0,   max:0.5,  step:0.01, label:"Min EMA Spread",        unit:"%",    desc:"Min % gap between EMA50/200" },
      rsi_min:        { value:50.0, min:0,   max:80,   step:5,    label:"RSI Min (Long only)",   unit:"",     desc:"Only LONG when RSI above this" },
      trail_trigger:  { value:0.66, min:0.3, max:1.0,  step:0.05, label:"Trail Trigger",         unit:"x TP", desc:"Move SL to BE after X% of TP" },
      risk_per_trade: { value:2.0,  min:0.5, max:10,   step:0.5,  label:"Risk per Trade",        unit:"%",    desc:"% of capital risked per trade" },
    },
    backtest: { ret:"+5.07%", trades:6, win_rate:"50%", sharpe:"0.99", max_dd:"-8.11%" },
    tags: ["EMA","Trend","Death Cross","Backtested"], color:"#00e5c0",
  },
  {
    id: "rsi_mean_rev", name: "RSI Mean Reversion", short_name: "RSI Mean-Rev",
    description: "Buys oversold (RSI<30) and sells overbought (RSI>70). Best in ranging markets. Uses Bollinger Bands as confirmation.",
    type: "Mean Reversion", status: "paused", pairs: ["BTCUSDT"], interval: "1h",
    params: {
      rsi_oversold:   { value:30,  min:10, max:40, step:5,   label:"RSI Oversold",    unit:"",  desc:"Buy when RSI drops below this" },
      rsi_overbought: { value:70,  min:60, max:90, step:5,   label:"RSI Overbought",  unit:"",  desc:"Sell when RSI rises above this" },
      rsi_period:     { value:14,  min:7,  max:21, step:1,   label:"RSI Period",      unit:"",  desc:"Candles for RSI calculation" },
      sl_pct:         { value:2.0, min:0.5,max:5,  step:0.5, label:"Stop Loss",       unit:"%", desc:"Fixed % stop from entry" },
      tp_pct:         { value:4.0, min:1,  max:10, step:0.5, label:"Take Profit",     unit:"%", desc:"Fixed % TP from entry" },
      risk_per_trade: { value:1.5, min:0.5,max:5,  step:0.5, label:"Risk per Trade",  unit:"%", desc:"% of capital per trade" },
    },
    backtest: null, tags: ["RSI","Mean Reversion","Ranging"], color:"#8b5cf6",
  },
  {
    id: "bollinger_scalp", name: "Bollinger Band Scalper", short_name: "BB Scalp",
    description: "Scalps bounces off Bollinger Band extremes with volume confirmation. Lower band = long, upper band = short.",
    type: "Scalping", status: "backtesting", pairs: ["BTCUSDT","ETHUSDT","SOLUSDT"], interval: "15m",
    params: {
      bb_period:  { value:20,  min:10, max:50, step:5,   label:"BB Period",     unit:"",  desc:"Rolling window for Bollinger Bands" },
      bb_std:     { value:2.0, min:1,  max:3,  step:0.5, label:"BB Std Dev",    unit:"σ", desc:"Band width in std deviations" },
      vol_filter: { value:1.5, min:1,  max:3,  step:0.1, label:"Volume Filter", unit:"x", desc:"Only trade when volume > avg × this" },
      sl_pct:     { value:1.5, min:0.5,max:3,  step:0.5, label:"Stop Loss",     unit:"%", desc:"Stop % from entry" },
      tp_pct:     { value:2.5, min:1,  max:5,  step:0.5, label:"Take Profit",   unit:"%", desc:"TP % from entry" },
    },
    backtest: null, tags: ["Bollinger","Scalp","Volatility"], color:"#f59e0b",
  },
  {
    id: "grid_bot", name: "Grid Trading Bot", short_name: "Grid Bot",
    description: "Places buy/sell orders at regular intervals within a price range. Profits from oscillation. Best in sideways markets.",
    type: "Grid", status: "backtesting", pairs: ["BTCUSDT"], interval: "1h",
    params: {
      grid_levels:  { value:10,    min:5,     max:30,    step:1,    label:"Grid Levels",   unit:"",  desc:"Number of grid orders" },
      grid_spacing: { value:1.0,   min:0.5,   max:3,     step:0.1,  label:"Grid Spacing",  unit:"%", desc:"% gap between each level" },
      upper_price:  { value:85000, min:50000, max:200000,step:1000, label:"Upper Price",   unit:"$", desc:"Top of grid range" },
      lower_price:  { value:70000, min:10000, max:150000,step:1000, label:"Lower Price",   unit:"$", desc:"Bottom of grid range" },
      order_size:   { value:2.0,   min:0.5,   max:10,    step:0.5,  label:"Order Size",    unit:"%", desc:"Capital % per grid order" },
    },
    backtest: null, tags: ["Grid","Sideways","Automated"], color:"#3b82f6",
  },
];

function reducer(strategies, action) {
  switch (action.type) {
    case "SET_STATUS":
      return strategies.map(s => s.id===action.id ? {...s, status:action.status} : s);
    case "UPDATE_PARAM":
      return strategies.map(s => s.id!==action.id ? s : {
        ...s, params: { ...s.params, [action.param]: { ...s.params[action.param], value:action.value } }
      });
    case "RESET_PARAMS":
      return strategies.map(s => {
        if (s.id!==action.id) return s;
        const d = DEFAULT_STRATEGIES.find(x => x.id===action.id);
        return d ? {...s, params:d.params} : s;
      });
    default: return strategies;
  }
}

function StatusBadge({ status }) {
  const map = {
    live:"badge-live", paused:"badge-paused", backtesting:"badge-test",
    paper:"badge-paper", disabled:"badge-dis",
  };
  const labels = { live:"Live", paused:"Paused", backtesting:"Backtesting", paper:"Paper", disabled:"Disabled" };
  return <span className={`config-badge ${map[status]||"badge-dis"}`}>{labels[status]||status}</span>;
}

function ParamRow({ name, param, onChange }) {
  const [editing, setEditing] = useState(false);
  const [inputVal, setInputVal] = useState(String(param.value));
  const commit = () => {
    const n = parseFloat(inputVal);
    if (!isNaN(n) && n>=param.min && n<=param.max) onChange(name, n);
    else setInputVal(String(param.value));
    setEditing(false);
  };
  return (
    <div className="strat-param-row">
      <div className="strat-param-top">
        <span className="strat-param-label">{param.label}</span>
        {editing
          ? <input className="strat-param-input" value={inputVal}
              onChange={e=>setInputVal(e.target.value)}
              onBlur={commit} onKeyDown={e=>e.key==="Enter"&&commit()} autoFocus />
          : <span className="strat-param-val" onClick={()=>{setInputVal(String(param.value));setEditing(true);}}>
              {param.value}{param.unit}
            </span>
        }
      </div>
      <input type="range" className="strat-param-slider"
        min={param.min} max={param.max} step={param.step} value={param.value}
        onChange={e=>onChange(name, parseFloat(e.target.value))} />
      <div className="strat-param-range">
        <span>{param.min}{param.unit}</span>
        <span className="strat-param-desc">{param.desc}</span>
        <span>{param.max}{param.unit}</span>
      </div>
    </div>
  );
}

function StrategyCard({ strategy, onStatusChange, onParamChange, onReset }) {
  const [expanded, setExpanded] = useState(strategy.id==="ema_50_200");
  const isLive = strategy.status==="live";
  const cycleNext = { live:"paused", paused:"live", backtesting:"live", paper:"live", disabled:"live" };

  return (
    <div className={`strat-card ${expanded?"expanded":""} strat-status-${strategy.status}`}>
      <div className="strat-card-header" onClick={()=>setExpanded(e=>!e)}>
        <div className="strat-header-left">
          <div className="strat-color-dot" style={{background:strategy.color}} />
          <div>
            <div className="strat-name">{strategy.name}</div>
            <div className="strat-type">{strategy.type} · {strategy.interval} · {strategy.pairs.join(", ")}</div>
          </div>
        </div>
        <div className="strat-header-right">
          {strategy.backtest && (
            <span className="strat-bt-pill" style={{color:strategy.backtest.ret.startsWith("+")?"var(--green)":"var(--red)"}}>
              {strategy.backtest.ret} · {strategy.backtest.win_rate} WR
            </span>
          )}
          <StatusBadge status={strategy.status} />
          <span className="strat-chevron">{expanded?"▲":"▼"}</span>
        </div>
      </div>

      {expanded && (
        <div className="strat-card-body">
          <p className="strat-desc">{strategy.description}</p>

          <div className="strat-tags">
            {strategy.tags.map(t=><span key={t} className="strat-tag">{t}</span>)}
          </div>

          {strategy.backtest && (
            <div className="strat-bt-strip">
              <div className="strat-bt-label">Last Backtest</div>
              <div className="strat-bt-grid">
                {[["Return",strategy.backtest.ret],["Trades",strategy.backtest.trades],
                  ["Win Rate",strategy.backtest.win_rate],["Sharpe",strategy.backtest.sharpe],
                  ["Max DD",strategy.backtest.max_dd]].map(([l,v])=>(
                  <div key={l} className="strat-bt-item">
                    <span>{l}</span>
                    <strong style={{color:String(v).startsWith("+")?"var(--green)":String(v).startsWith("-")?"var(--red)":"var(--t1)"}}>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="strat-params-section">
            <div className="strat-params-header">
              <span>Parameters</span>
              <button className="strat-reset-btn" onClick={()=>onReset(strategy.id)}>↺ Reset defaults</button>
            </div>
            {Object.entries(strategy.params).map(([k,p])=>(
              <ParamRow key={k} name={k} param={p}
                onChange={(key,val)=>onParamChange(strategy.id,key,val)} />
            ))}
          </div>

          <div className="strat-actions">
            <button className={`strat-action-btn ${isLive?"pause":"activate"}`}
              onClick={()=>onStatusChange(strategy.id, cycleNext[strategy.status])}>
              {isLive?"⏸ Pause":"▶ Activate"}
            </button>
            <button className="strat-action-btn backtest"
              onClick={()=>onStatusChange(strategy.id,"backtesting")}>
              📊 Backtest
            </button>
            <button className="strat-action-btn paper"
              onClick={()=>onStatusChange(strategy.id,"paper")}>
              📋 Paper Trade
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StrategiesPage({ onClose }) {
  const [strategies, dispatch] = useReducer(reducer, DEFAULT_STRATEGIES);
  const [filter, setFilter]    = useState("all");
  const [search, setSearch]    = useState("");

  const counts = {
    all: strategies.length,
    live: strategies.filter(s=>s.status==="live").length,
    paused: strategies.filter(s=>s.status==="paused").length,
    backtesting: strategies.filter(s=>s.status==="backtesting").length,
  };

  const filtered = strategies.filter(s => {
    const mf = filter==="all" || s.status===filter;
    const ms = !search || s.name.toLowerCase().includes(search.toLowerCase())
      || s.tags.some(t=>t.toLowerCase().includes(search.toLowerCase()));
    return mf && ms;
  });

  return (
    <div className="strat-page">
      <div className="strat-page-header">
        <div className="strat-page-title-row">
          <div>
            <div className="strat-page-title">Strategies</div>
            <div className="strat-page-sub">
              {counts.live} live · {counts.backtesting} backtesting · {counts.paused} paused
            </div>
          </div>
          <button className="strat-close-btn" onClick={onClose}>✕ Back to Dashboard</button>
        </div>
        <div className="strat-filter-row">
          <div className="strat-filter-tabs">
            {[["all","All"],["live","Live"],["backtesting","Testing"],["paused","Paused"]].map(([k,l])=>(
              <button key={k} className={`strat-filter-tab${filter===k?" active":""}`} onClick={()=>setFilter(k)}>
                {l} <span className="strat-filter-count">{counts[k]||0}</span>
              </button>
            ))}
          </div>
          <input className="strat-search" placeholder="Search strategies or tags…"
            value={search} onChange={e=>setSearch(e.target.value)} />
        </div>
      </div>

      <div className="strat-list">
        {filtered.length===0
          ? <div className="strat-empty">No strategies match your filter</div>
          : filtered.map(s=>(
            <StrategyCard key={s.id} strategy={s}
              onStatusChange={(id,st)=>dispatch({type:"SET_STATUS",id,status:st})}
              onParamChange={(id,p,v)=>dispatch({type:"UPDATE_PARAM",id,param:p,value:v})}
              onReset={id=>dispatch({type:"RESET_PARAMS",id})} />
          ))
        }
      </div>

      <div className="strat-add-row">
        <button className="strat-add-btn">+ Add New Strategy</button>
        <span className="strat-add-hint">Connect via Python script or build with the strategy editor</span>
      </div>
    </div>
  );
}