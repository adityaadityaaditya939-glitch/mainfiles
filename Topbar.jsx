import { useState } from "react";
import { NAV_ITEMS } from "../data/constants";

export default function Topbar() {
  const [activeNav, setActiveNav] = useState("Dashboard");

  return (
    <header className="topbar">
      <div className="logo">
        ALGO<span style={{ fontWeight: 500, opacity: 0.7 }}>TRADE</span>
        <span className="logo-dot" />
      </div>

      <nav className="nav">
        {NAV_ITEMS.map((n) => (
          <div
            key={n}
            className={`nav-item${activeNav === n ? " active" : ""}`}
            onClick={() => setActiveNav(n)}
          >
            {n}
          </div>
        ))}
      </nav>

      <div className="topbar-right">
        <div className="live-badge">
          <div className="pulse-dot" />
          <span className="live-text">Live · 3 algos</span>
        </div>
        <div className="paper-chip">PAPER MODE</div>
        <button className="connect-btn">Connect Exchange</button>
      </div>
    </header>
  );
}
