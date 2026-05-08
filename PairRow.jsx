import { PAIR_CHANGES } from "./constants.js";
import { fmt } from "./math.js";

export default function PairRow({ id, info, price, isActive, onClick }) {
  const chg = parseFloat(PAIR_CHANGES[id]);
  const isUp = chg >= 0;

  return (
    <div className={`pair-card${isActive ? " active" : ""}`} onClick={onClick}>
      <div className="pair-icon" style={{ background: info.bg, color: info.color }}>
        {info.icon}
      </div>
      <div className="pair-info">
        <div className="pair-name">{id}</div>
        <div className="pair-sub">{info.sub}</div>
      </div>
      <div className="pair-price-col">
        <div className="pair-val">{fmt(price)}</div>
        <div className={`pair-chg ${isUp ? "up" : "dn"}`}>
          {isUp ? "+" : ""}{PAIR_CHANGES[id]}%
        </div>
      </div>
    </div>
  );
}
