export default function TradeLog({ trades }) {
  return (
    <div className="panel" style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div className="panel-head">
        Recent Trades
        <span className="panel-head-action">View all</span>
      </div>
      <div className="log-list">
        {trades.map((t, i) => (
          <div key={i} className="log-row">
            <span className={`log-side ${t.side}`}>{t.side.toUpperCase()}</span>
            <span className="log-pair">{t.pair}</span>
            <span className="log-price">${t.price}</span>
            <span className={`log-pnl ${t.pnl.startsWith("+") ? "up" : "dn"}`}>{t.pnl}</span>
            <span className="log-time">{t.time}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
