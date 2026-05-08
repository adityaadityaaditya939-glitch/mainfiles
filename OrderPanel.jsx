import { useState } from "react";
import { fmt } from "./math.js";

export default function OrderPanel({ pair, price , onOrder}) {
  if (!price) return <div className="panel">Loading price...</div>;
  const [side,   setSide]   = useState("buy");
  const [otype,  setOtype]  = useState("Market");
  const [amount, setAmount] = useState("500.00");
  const [lev,    setLev]    = useState(5);

  return (
    <div className="panel">
      <div className="panel-head">Place Order</div>

      {/* Buy / Sell toggle */}
      <div className="order-side-tabs">
        <div
          className={`side-tab buy${side === "buy" ? " active" : ""}`}
          onClick={() => setSide("buy")}
        >BUY</div>
        <div
          className={`side-tab sell${side === "sell" ? " active" : ""}`}
          onClick={() => setSide("sell")}
        >SELL</div>
      </div>

      {/* Order type */}
      <div className="order-type-row">
        {["Market", "Limit", "Stop"].map((t) => (
          <button
            key={t}
            className={`otype-btn${otype === t ? " active" : ""}`}
            onClick={() => setOtype(t)}
          >{t}</button>
        ))}
      </div>

      {/* Amount */}
      <div className="field">
        <div className="field-label">AMOUNT</div>
        <div className="field-wrap">
          <div className="field-prefix">$</div>
          <input
            className="field-input"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <div className="field-prefix" style={{ borderLeft: "1px solid var(--border)", borderRight: "none" }}>
            USDT
          </div>
        </div>
      </div>

      {/* Price */}
      <div className="field">
        <div className="field-label">PRICE</div>
        <div className="field-wrap">
          <div className="field-prefix">$</div>
          <input className="field-input" value={fmt(price)} readOnly />
        </div>
      </div>

      {/* Leverage */}
      <div className="field">
        <div className="field-label">LEVERAGE</div>
        <input
          type="range" min="1" max="20" value={lev} step="1"
          className="lev-slider"
          onChange={(e) => setLev(parseInt(e.target.value))}
        />
        <div className="lev-row">
          <span>1x</span>
          <span className="lev-current">{lev}x</span>
          <span>20x</span>
        </div>
      </div>

      <button
        className={`exec-btn ${side}`}
        onClick={() => onOrder(side, pair, amount, price, lev)}
      >
        {side.toUpperCase()} {pair.split("/")[0]}
      </button>
    </div>
  );
}