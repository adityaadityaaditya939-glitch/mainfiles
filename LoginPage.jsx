import React, { useState } from "react";
import { AUTH_API as API } from "./config.js";

// ─── Input field ──────────────────────────────────────────────────────────────
function Field({ label, type = "text", value, onChange, placeholder, error }) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="lp-field">
      <label className="lp-label">{label}</label>
      <div className={`lp-input-wrap${error ? " lp-input-error" : ""}`}>
        <input
          className="lp-input"
          type={isPassword && show ? "text" : type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={isPassword ? "current-password" : "off"}
        />
        {isPassword && (
          <button type="button" className="lp-eye" onClick={() => setShow(s => !s)}>
            {show
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            }
          </button>
        )}
      </div>
      {error && <div className="lp-field-error">{error}</div>}
    </div>
  );
}

// ─── Main LoginPage ────────────────────────────────────────────────────────────
export default function LoginPage({ onLogin }) {
  const [mode, setMode]       = useState("login");     // "login" | "register"
  const [email, setEmail]     = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors]   = useState({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const e = {};
    if (!email.trim())    e.email    = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = "Enter a valid email";
    if (!password.trim()) e.password = "Password is required";
    else if (password.length < 6) e.password = "At least 6 characters";
    if (mode === "register" && !username.trim()) e.username = "Username is required";
    return e;
  };

  const submit = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setApiError("");
    setLoading(true);

    try {
      const endpoint = mode === "login" ? "/login" : "/register";
      const body     = mode === "login"
        ? { email, password }
        : { email, username, password };

      const res  = await fetch(API + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) {
        setApiError(data.detail || "Something went wrong");
        return;
      }

      // Store token
      localStorage.setItem("algotrade_token",    data.token);
      localStorage.setItem("algotrade_user",     JSON.stringify(data.user));
      onLogin(data.user, data.token);

    } catch (err) {
      setApiError("Cannot connect to backend. Is the server running on :8000?");
    } finally {
      setLoading(false);
    }
  };

  const handleKey = e => { if (e.key === "Enter") submit(); };

  return (
    <div className="lp-root" onKeyDown={handleKey}>
      {/* Left panel — branding */}
      <div className="lp-left">
        <div className="lp-brand">
          <div className="lp-logo">ALGO<span>TRADE</span></div>
          <div className="lp-tagline">Professional Algorithmic Trading Platform</div>
        </div>

        <div className="lp-features">
          {[
            { icon: "📈", title: "EMA 50/200 Strategy",  desc: "Live backtest with real Binance data" },
            { icon: "🤖", title: "3 Algos Running",      desc: "RSI Mean-Rev · MACD · Bollinger" },
            { icon: "🛡️", title: "Risk Management",      desc: "ATR stops · trailing SL · position sizing" },
            { icon: "📊", title: "Full Analytics",        desc: "Sharpe ratio · drawdown · equity curve" },
          ].map(f => (
            <div key={f.title} className="lp-feature">
              <div className="lp-feature-icon">{f.icon}</div>
              <div>
                <div className="lp-feature-title">{f.title}</div>
                <div className="lp-feature-desc">{f.desc}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Decorative chart bars */}
        <div className="lp-chart-deco">
          {[40,65,45,80,55,70,90,60,75,50,85,65,95,70,80].map((h,i) => (
            <div key={i} className="lp-bar" style={{ height: `${h}%`, opacity: 0.3 + i * 0.04 }} />
          ))}
        </div>

        <div className="lp-footer-note">Paper Mode Active · No real funds at risk</div>
      </div>

      {/* Right panel — form */}
      <div className="lp-right">
        <div className="lp-card">
          {/* Header */}
          <div className="lp-card-header">
            <div className="lp-card-logo">ALGO<span>TRADE</span></div>
            <div className="lp-card-title">
              {mode === "login" ? "Welcome back" : "Create account"}
            </div>
            <div className="lp-card-sub">
              {mode === "login"
                ? "Sign in to your trading dashboard"
                : "Start your algorithmic trading journey"}
            </div>
          </div>

          {/* Mode switcher */}
          <div className="lp-mode-tabs">
            <button
              className={`lp-mode-tab${mode === "login" ? " active" : ""}`}
              onClick={() => { setMode("login"); setErrors({}); setApiError(""); }}
            >Sign In</button>
            <button
              className={`lp-mode-tab${mode === "register" ? " active" : ""}`}
              onClick={() => { setMode("register"); setErrors({}); setApiError(""); }}
            >Register</button>
          </div>

          {/* API error */}
          {apiError && (
            <div className="lp-api-error">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              {apiError}
            </div>
          )}

          {/* Form fields */}
          <div className="lp-form">
            {mode === "register" && (
              <Field label="USERNAME" value={username} onChange={setUsername}
                placeholder="e.g. trader_pro" error={errors.username} />
            )}
            <Field label="EMAIL" type="email" value={email} onChange={setEmail}
              placeholder="you@example.com" error={errors.email} />
            <Field label="PASSWORD" type="password" value={password} onChange={setPassword}
              placeholder={mode === "login" ? "Your password" : "Min 6 characters"}
              error={errors.password} />
          </div>

          {/* Submit */}
          <button
            className={`lp-submit${loading ? " lp-loading" : ""}`}
            onClick={submit}
            disabled={loading}
          >
            {loading
              ? <><span className="lp-spinner" />{mode === "login" ? "Signing in…" : "Creating account…"}</>
              : mode === "login" ? "Sign In →" : "Create Account →"
            }
          </button>

          {/* Switch mode link */}
          <div className="lp-switch">
            {mode === "login"
              ? <>Don't have an account? <span onClick={() => { setMode("register"); setErrors({}); setApiError(""); }}>Register</span></>
              : <>Already have an account? <span onClick={() => { setMode("login"); setErrors({}); setApiError(""); }}>Sign In</span></>
            }
          </div>

          {/* Demo login hint */}
          <div className="lp-demo-hint">
            <div className="lp-demo-label">DEMO CREDENTIALS</div>
            <div className="lp-demo-row">
              <span>Email</span><code>demo@algotrade.com</code>
              <button className="lp-demo-btn" onClick={() => { setEmail("demo@algotrade.com"); setPassword("demo123"); }}>Use</button>
            </div>
            <div className="lp-demo-row">
              <span>Password</span><code>demo123</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}