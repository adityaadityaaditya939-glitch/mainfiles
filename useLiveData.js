/**
 * useLiveData.js
 *
 * Single hook that manages all real-time data for the dashboard:
 *  - WebSocket connection to backend /ws/live (1s live price updates)
 *  - REST polling /api/live/candles every 60s (chart data)
 *  - Live signal alerts with browser notifications
 *  - Auto-reconnect on disconnect
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { API_BASE } from "./config.js";

const WS_URL = API_BASE.replace("http://", "ws://").replace("https://", "wss://") + "/ws/live";

export function useLiveData(selectedPair = "BTC/USDT") {
  const symbol = selectedPair.replace("/", "");   // "BTC/USDT" → "BTCUSDT"

  // ── State ──────────────────────────────────────────────────────────────────
  const [livePrice,   setLivePrice]   = useState(null);
  const [livePrices,  setLivePrices]  = useState({});    // all pairs
  const [liveSignal,  setLiveSignal]  = useState(null);
  const [allSignals,  setAllSignals]  = useState({});
  const [chartData,   setChartData]   = useState(null);  // {ohlc, ema50, ema200, rsi, bbu, bbl}
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate,  setLastUpdate]  = useState(null);
  const [signalAlert, setSignalAlert] = useState(null);  // new signal alert

  const wsRef          = useRef(null);
  const reconnectTimer = useRef(null);
  const prevSignalRef  = useRef({});
  const chartTimer     = useRef(null);

  // ── Fetch chart candles from REST ──────────────────────────────────────────
  const fetchChartData = useCallback(async (sym) => {
    try {
      const res = await fetch(`${API_BASE}/api/live/candles?symbol=${sym}&candles=150`);
      const data = await res.json();
      if (!data.error) {
        setChartData({
          prices:      data.chart_data    || [],
          ema50:       data.ema50_data    || [],
          ema200:      data.ema200_data   || [],
          rsi:         data.rsi_data      || [],
          bbUpper:     data.bb_upper_data || [],
          bbLower:     data.bb_lower_data || [],
          price:       data.price,
          rsi_value:   data.rsi,
          ema50_val:   data.ema50,
          ema200_val:  data.ema200,
          adx:         data.adx,
          signal:      data.signal,
          lastUpdated: data.last_updated,
        });
        if (data.signal) setLiveSignal(data.signal);
      }
    } catch (e) {
      console.warn("[LiveData] Chart fetch failed:", e.message);
    }
  }, []);

  // ── Check for new signal alert ─────────────────────────────────────────────
  const checkSignalAlert = useCallback((signals) => {
    for (const [sym, sig] of Object.entries(signals)) {
      const prev = prevSignalRef.current[sym];
      if (sig?.alert && sig.signal !== prev?.signal) {
        // New signal detected!
        const alert = { ...sig, symbol: sym, ts: Date.now() };
        setSignalAlert(alert);
        prevSignalRef.current[sym] = sig;

        // Browser notification (if permission granted)
        if (Notification.permission === "granted") {
          new Notification(`AlgoTrade Signal: ${sig.signal}`, {
            body: `${sym} — Entry: $${sig.entry} | SL: $${sig.stop_loss} | TP: $${sig.take_profit}`,
            icon: "/favicon.ico",
          });
        }

        console.log(`[SIGNAL ALERT] ${sym}: ${sig.signal} @ $${sig.entry}`);
      }
    }
  }, []);

  // ── WebSocket connection ────────────────────────────────────────────────────
  const connectWS = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    console.log("[WS] Connecting to", WS_URL);
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("[WS] Connected ✅");
      setIsConnected(true);
      clearTimeout(reconnectTimer.current);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type !== "live_update") return;

        const prices  = msg.prices  || {};
        const signals = msg.signals || {};

        setLivePrices(prices);
        setAllSignals(signals);
        setLastUpdate(new Date(msg.ts));

        // Update current pair price
        if (prices[symbol]) {
          setLivePrice(prices[symbol]);
        }

        // Update current pair signal
        if (signals[symbol]) {
          setLiveSignal(signals[symbol]);
        }

        // Check for new signal alerts on any pair
        checkSignalAlert(signals);

        // Update chart last candle (partial live update)
        if (msg.chart_update?.length && symbol === "BTCUSDT") {
          setChartData(prev => {
            if (!prev) return prev;
            const lastNew = msg.chart_update[msg.chart_update.length - 1];
            const prices  = [...prev.prices];
            // Update or append last candle
            if (prices.length > 0 && prices[prices.length-1].x === lastNew.x) {
              prices[prices.length-1] = lastNew;   // update existing
            }
            return { ...prev, prices };
          });
        }

      } catch (e) {
        console.warn("[WS] Parse error:", e);
      }
    };

    ws.onclose = () => {
      console.log("[WS] Disconnected — reconnecting in 3s");
      setIsConnected(false);
      reconnectTimer.current = setTimeout(connectWS, 3000);
    };

    ws.onerror = (err) => {
      console.warn("[WS] Error:", err);
      ws.close();
    };
  }, [symbol, checkSignalAlert]);

  // ── Connect on mount ───────────────────────────────────────────────────────
  useEffect(() => {
    connectWS();

    // Request notification permission
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }

    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connectWS]);

  // ── Fetch chart data when pair changes ────────────────────────────────────
  useEffect(() => {
    fetchChartData(symbol);

    // Refresh chart every 60 seconds
    chartTimer.current = setInterval(() => fetchChartData(symbol), 60_000);
    return () => clearInterval(chartTimer.current);
  }, [symbol, fetchChartData]);

  // ── Dismiss signal alert after 10s ────────────────────────────────────────
  useEffect(() => {
    if (!signalAlert) return;
    const t = setTimeout(() => setSignalAlert(null), 10_000);
    return () => clearTimeout(t);
  }, [signalAlert]);

  return {
    livePrice,       // {price, change_pct, high_24h, low_24h, volume_24h}
    livePrices,      // all pairs live prices
    liveSignal,      // current signal for selected pair
    allSignals,      // signals for all pairs
    chartData,       // chart OHLCV + indicators
    isConnected,     // WebSocket connected?
    lastUpdate,      // last update timestamp
    signalAlert,     // new signal alert (auto-clears after 10s)
    dismissAlert: () => setSignalAlert(null),
    refreshChart: () => fetchChartData(symbol),
  };
}