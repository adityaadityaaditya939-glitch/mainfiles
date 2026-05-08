export const PAIRS = {
  "BTC/USDT": { icon: "₿", color: "#f7931a", bg: "rgba(247,147,26,0.15)", base: 67000, vol: 110, sub: "Bitcoin",  ex: "Binance · Perpetual", h: 68120, l: 65890 },
  "ETH/USDT": { icon: "Ξ", color: "#627eea", bg: "rgba(98,126,234,0.15)",  base: 3500,  vol: 14,  sub: "Ethereum", ex: "Binance · Perpetual", h: 3620,  l: 3410  },
  "SOL/USDT": { icon: "◎", color: "#9945ff", bg: "rgba(153,69,255,0.15)",  base: 145,   vol: 1.8, sub: "Solana",   ex: "Binance · Perpetual", h: 156,   l: 141   },
  "BNB/USDT": { icon: "B", color: "#f3ba2f", bg: "rgba(243,186,47,0.15)",  base: 580,   vol: 4,   sub: "BNB",      ex: "Binance · Perpetual", h: 592,   l: 571   },
  "XAU/USD":  { icon: "Au",color: "#d4af37", bg: "rgba(212,175,55,0.15)",  base: 2310,  vol: 7,   sub: "Gold",     ex: "OANDA · Spot",        h: 2334,  l: 2298  },
  "XAG/USD":  { icon: "Ag",color: "#adb5bd", bg: "rgba(173,181,189,0.15)",base: 28,    vol: 0.25,sub: "Silver",   ex: "OANDA · Spot",        h: 28.6,  l: 27.5  },
};

export const PAIR_CHANGES = {
  "BTC/USDT": "+2.34",
  "ETH/USDT": "+1.87",
  "SOL/USDT": "+4.12",
  "BNB/USDT": "-0.62",
  "XAU/USD":  "+0.42",
  "XAG/USD":  "-0.18",
};

export const INITIAL_PRICES = {
  "BTC/USDT": 67412,
  "ETH/USDT": 3521,
  "SOL/USDT": 148.32,
  "BNB/USDT": 578.40,
  "XAU/USD":  2318.50,
  "XAG/USD":  27.84,
};

export const STRATEGIES = [
  { name: "RSI Mean-Rev", desc: "Reversal on RSI extreme zones", badge: "Live",       cls: "badge-live" },
  { name: "Grid Bot",     desc: "Range-bound grid orders",       badge: "Backtesting",cls: "badge-test" },
  { name: "Momentum",     desc: "Breakout momentum follow",      badge: "Live",       cls: "badge-live" },
  { name: "Arbitrage",    desc: "Cross-exchange spread",         badge: "Paper",      cls: "badge-paper"},
];

export const TRADES = [
  { side: "buy",  pair: "BTC/USDT", price: "67,210", time: "14:32", pnl: "+$148" },
  { side: "sell", pair: "ETH/USDT", price: "3,518",  time: "14:28", pnl: "-$32"  },
  { side: "buy",  pair: "XAU/USD",  price: "2,315",  time: "14:21", pnl: "+$18"  },
  { side: "sell", pair: "BTC/USDT", price: "67,400", time: "14:15", pnl: "+$95"  },
  { side: "buy",  pair: "SOL/USDT", price: "146.80", time: "14:08", pnl: "+$24"  },
  { side: "sell", pair: "BNB/USDT", price: "579.20", time: "14:01", pnl: "-$11"  },
  { side: "buy",  pair: "ETH/USDT", price: "3,505",  time: "13:54", pnl: "+$52"  },
  { side: "buy",  pair: "XAG/USD",  price: "27.60",  time: "13:47", pnl: "+$6"   },
];

export const NAV_ITEMS = ["Dashboard", "Strategies", "Backtest", "Analytics", "Risk"];