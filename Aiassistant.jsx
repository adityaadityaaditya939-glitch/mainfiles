import React, { useState, useRef, useEffect } from "react";

const CLAUDE_API = "https://api.anthropic.com/v1/messages";

// ─── System prompts for each AI mode ─────────────────────────────────────────
const SYSTEM_PROMPTS = {
  chat: (ctx) => `You are AlgoTrade AI, an expert algorithmic trading assistant embedded in a professional trading dashboard.

Current market context:
- Pair: ${ctx.pair}
- Live Price: $${ctx.price}
- RSI(14): ${ctx.rsi}
- Backtest Return: ${ctx.btReturn}% over 6 months
- Strategy: EMA 50/200 Death Cross SHORT, ATR 3.5x, RR 2:1, ADX>25
- Recent trades: ${ctx.tradeCount} trades, ${ctx.winRate}% win rate

Answer trading questions concisely and professionally. Focus on: strategy analysis, risk management, indicator interpretation, and market context. Keep responses under 150 words unless asked for detail.`,

  signal: (ctx) => `You are AlgoTrade AI Signal Generator. Analyze the current market conditions and generate a trading signal.

Current data:
- Pair: BTC/USDT
- Price: $${ctx.price}
- RSI(14): ${ctx.rsi} ${ctx.rsi > 70 ? "(OVERBOUGHT)" : ctx.rsi < 30 ? "(OVERSOLD)" : "(NEUTRAL)"}
- EMA trend: ${ctx.emaTrend}
- Backtest win rate: ${ctx.winRate}%

Respond ONLY in this exact JSON format:
{
  "signal": "BUY" or "SELL" or "HOLD",
  "confidence": 0-100,
  "reason": "one sentence max",
  "entry": estimated_entry_price,
  "stop_loss": estimated_sl_price,
  "take_profit": estimated_tp_price,
  "timeframe": "1H",
  "risk_reward": "1:2"
}`,

  analyzer: (ctx) => `You are AlgoTrade AI Trade Analyzer. Analyze these backtest trades and explain performance.

Strategy: EMA 50/200 Death Cross SHORT
Params: ATR 3.5x stop, RR 2:1, ADX>25, Trail@66%
Capital: $10,000 | Risk: 2%/trade

Trade results:
${ctx.tradesStr}

Stats: ${ctx.tradeCount} trades | ${ctx.winRate}% WR | ${ctx.btReturn}% return | Sharpe: ${ctx.sharpe}

Provide:
1. What went right (1-2 sentences)
2. What went wrong (1-2 sentences)  
3. Top 1 improvement suggestion
Keep total under 120 words.`,
};

// ─── Message bubble ───────────────────────────────────────────────────────────
function Message({ msg }) {
  const isUser = msg.role === "user";
  const isSignal = msg.type === "signal";

  if (isSignal && msg.signalData) {
    const s = msg.signalData;
    const isLong = s.signal === "BUY";
    return (
      <div className="ai-signal-card">
        <div className="ai-signal-header">
          <span className={`ai-signal-badge ${isLong ? "buy" : s.signal === "SELL" ? "sell" : "hold"}`}>
            {s.signal}
          </span>
          <span className="ai-signal-conf">Confidence: {s.confidence}%</span>
          <span className="ai-signal-tf">{s.timeframe}</span>
        </div>
        <div className="ai-signal-reason">{s.reason}</div>
        <div className="ai-signal-levels">
          <div className="ai-level"><span>Entry</span><strong>${Number(s.entry).toLocaleString()}</strong></div>
          <div className="ai-level sl"><span>Stop Loss</span><strong>${Number(s.stop_loss).toLocaleString()}</strong></div>
          <div className="ai-level tp"><span>Take Profit</span><strong>${Number(s.take_profit).toLocaleString()}</strong></div>
          <div className="ai-level"><span>R:R</span><strong>{s.risk_reward}</strong></div>
        </div>
      </div>
    );
  }

  return (
    <div className={`ai-msg ${isUser ? "ai-msg-user" : "ai-msg-ai"}`}>
      {!isUser && <div className="ai-msg-avatar">AI</div>}
      <div className="ai-msg-bubble">
        {msg.content}
        {msg.loading && <span className="ai-typing">▋</span>}
      </div>
    </div>
  );
}

// ─── Main AI Assistant ────────────────────────────────────────────────────────
export default function AIAssistant({ context, visible, onClose }) {
  const [mode, setMode]       = useState("chat");     // chat | signal | analyzer
  const [messages, setMessages] = useState([{
    role: "ai", content: "Hi! I'm AlgoTrade AI. Ask me about your strategy, request a signal, or let me analyze your backtest trades.",
  }]);
  const [input, setInput]     = useState("");
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey]   = useState(() => localStorage.getItem("claude_api_key") || "");
  const [showApiKey, setShowApiKey] = useState(false);
  const bottomRef = useRef();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const saveApiKey = (k) => {
    setApiKey(k);
    localStorage.setItem("claude_api_key", k);
  };

  const buildContext = () => {
    const c = context || {};
    const trades = c.trades || [];
    return {
      pair:       c.pair       || "BTC/USDT",
      price:      c.price      || "—",
      rsi:        c.rsi        || "—",
      btReturn:   c.btReturn   || "—",
      tradeCount: trades.length,
      winRate:    c.winRate    || "—",
      sharpe:     c.sharpe     || "—",
      emaTrend:   c.emaTrend   || "EMA50 < EMA200 (bearish)",
      tradesStr:  trades.slice(0,6).map(t =>
        `#${t.num} ${t.side.toUpperCase()} entry=$${t.entry} exit=$${t.exit} pnl=${t.pnl>=0?"+":""}$${t.pnl} (${t.reason})`
      ).join("\n") || "No trades yet",
    };
  };

  const callClaude = async (userMessage, systemPrompt) => {
    const key = apiKey.trim();
    if (!key) {
      return "⚠️ Please enter your Claude API key above to use AI features.";
    }

    const res = await fetch(CLAUDE_API, {
      method: "POST",
      headers: {
        "Content-Type":         "application/json",
        "x-api-key":            key,
        "anthropic-version":    "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model:      "claude-sonnet-4-5",
        max_tokens: 500,
        system:     systemPrompt,
        messages:   [{ role: "user", content: userMessage }],
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `API error ${res.status}`);
    }
    const data = await res.json();
    return data.content[0]?.text || "";
  };

  const sendMessage = async (overrideMsg) => {
    const text = (overrideMsg || input).trim();
    if (!text && mode === "chat") return;

    const ctx    = buildContext();
    const sysPrompt = SYSTEM_PROMPTS[mode](ctx);

    const userMsg = { role: "user",  content: text || (mode === "signal" ? "Generate signal now" : "Analyze my trades") };
    const aiMsg   = { role: "ai",    content: "", loading: true, type: mode };

    setMessages(prev => [...prev, userMsg, aiMsg]);
    setInput("");
    setLoading(true);

    try {
      const reply = await callClaude(userMsg.content, sysPrompt);

      // Handle signal JSON parsing
      if (mode === "signal") {
        try {
          const jsonMatch = reply.match(/\{[\s\S]*\}/);
          const parsed    = JSON.parse(jsonMatch ? jsonMatch[0] : reply);
          setMessages(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = { ...aiMsg, content: reply, loading: false, signalData: parsed };
            return updated;
          });
        } catch {
          setMessages(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = { ...aiMsg, content: reply, loading: false };
            return updated;
          });
        }
      } else {
        setMessages(prev => {
          const updated = [...prev];
          updated[updated.length - 1] = { ...aiMsg, content: reply, loading: false };
          return updated;
        });
      }
    } catch (err) {
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = { ...aiMsg, content: `❌ Error: ${err.message}`, loading: false };
        return updated;
      });
    } finally {
      setLoading(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="ai-panel">
      {/* Header */}
      <div className="ai-header">
        <div className="ai-header-left">
          <div className="ai-logo">✦ AI</div>
          <div>
            <div className="ai-title">AlgoTrade AI</div>
            <div className="ai-sub">Powered by Claude</div>
          </div>
        </div>
        <button className="ai-close" onClick={onClose}>✕</button>
      </div>

      {/* API Key input */}
      {!apiKey && (
        <div className="ai-apikey-banner">
          <div className="ai-apikey-label">Enter your Claude API key to enable AI</div>
          <div className="ai-apikey-row">
            <input
              type={showApiKey ? "text" : "password"}
              className="ai-apikey-input"
              placeholder="sk-ant-..."
              onChange={e => saveApiKey(e.target.value)}
            />
            <button className="ai-apikey-eye" onClick={() => setShowApiKey(s => !s)}>👁</button>
          </div>
          <div className="ai-apikey-hint">Get your key at console.anthropic.com · Stored locally only</div>
        </div>
      )}
      {apiKey && (
        <div className="ai-apikey-set">
          <span>✅ API key set</span>
          <button onClick={() => { setApiKey(""); localStorage.removeItem("claude_api_key"); }}>Change</button>
        </div>
      )}

      {/* Mode tabs */}
      <div className="ai-mode-tabs">
        {[
          { key: "chat",     label: "💬 Chat",     desc: "Ask anything" },
          { key: "signal",   label: "📡 Signal",   desc: "BUY/SELL/HOLD" },
          { key: "analyzer", label: "🔬 Analyzer", desc: "Trade review" },
        ].map(m => (
          <button
            key={m.key}
            className={`ai-mode-tab${mode === m.key ? " active" : ""}`}
            onClick={() => setMode(m.key)}
          >
            <div>{m.label}</div>
            <div className="ai-mode-desc">{m.desc}</div>
          </button>
        ))}
      </div>

      {/* Context strip */}
      <div className="ai-context-strip">
        <span>{context?.pair || "BTC/USDT"}</span>
        <span className="ai-ctx-sep">·</span>
        <span>${context?.price ? Number(context.price).toLocaleString() : "—"}</span>
        <span className="ai-ctx-sep">·</span>
        <span style={{ color: context?.rsi > 70 ? "var(--red)" : context?.rsi < 30 ? "var(--green)" : "var(--t2)" }}>
          RSI {context?.rsi || "—"}
        </span>
        <span className="ai-ctx-sep">·</span>
        <span style={{ color: (context?.btReturn || 0) >= 0 ? "var(--green)" : "var(--red)" }}>
          BT {context?.btReturn >= 0 ? "+" : ""}{context?.btReturn || "—"}%
        </span>
      </div>

      {/* Messages */}
      <div className="ai-messages">
        {messages.map((m, i) => <Message key={i} msg={m} />)}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="ai-input-area">
        {mode === "chat" ? (
          <>
            <input
              className="ai-input"
              placeholder="Ask about strategy, risk, indicators…"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
              disabled={loading}
            />
            <button className="ai-send" onClick={() => sendMessage()} disabled={loading || !input.trim()}>
              {loading ? "…" : "→"}
            </button>
          </>
        ) : (
          <button
            className={`ai-action-btn ${loading ? "loading" : ""}`}
            onClick={() => sendMessage(mode === "signal" ? "Generate a trading signal for BTC/USDT based on current conditions" : "Analyze my backtest trades and explain the results")}
            disabled={loading}
          >
            {loading ? "Analyzing…" : mode === "signal" ? "📡 Generate Signal Now" : "🔬 Analyze My Trades"}
          </button>
        )}
      </div>

      {/* Quick prompts for chat mode */}
      {mode === "chat" && !loading && (
        <div className="ai-quick-prompts">
          {[
            "Why is my win rate only 20%?",
            "How can I improve this strategy?",
            "Explain the current RSI reading",
            "What does the Death Cross signal mean?",
          ].map(q => (
            <button key={q} className="ai-quick-btn" onClick={() => sendMessage(q)}>{q}</button>
          ))}
        </div>
      )}
    </div>
  );
}