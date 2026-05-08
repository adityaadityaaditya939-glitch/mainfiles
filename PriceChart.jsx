import React, { useMemo } from "react";
import Chart from "react-apexcharts";

export default function PriceChart({ prices, ema50, ema200, rsiData, bbUpper, bbLower }) {
  const hasData = prices && prices.length > 0;

  const mainOptions = useMemo(() => ({
    chart: {
      id: "main-chart",
      group: "trading",
      type: "candlestick",
      background: "transparent",
      animations: { enabled: false },
      toolbar: {
        show: true,
        autoSelected: "pan",       // ✅ pan by default like TradingView
        tools: {
          download:  false,
          selection: true,
          zoom:      true,
          zoomin:    true,
          zoomout:   true,
          pan:       true,
          reset:     true,
        },
        export: { csv: { enabled: false }, svg: { enabled: false }, png: { enabled: false } },
      },
      zoom: {
        enabled: true,
        type: "x",
        autoScaleYaxis: true,      // ✅ Y-axis auto-scales when zooming X
      },
      pan: {
        enabled: true,
        type: "x",
      },
      selection: {
        enabled: false,
      },
      events: {
        // Auto-scale Y when chart is panned or zoomed
        scrolled: function(ctx, { xaxis }) { ctx.updateOptions({ yaxis: { forceNiceScale: true } }, false, false); },
      },
    },
    // ✅ Mouse wheel zoom
    dataLabels: { enabled: false },
    stroke: {
      width: [0, 1.5, 1.5, 1, 1],
      curve: "smooth",
    },
    colors: ["transparent", "#00e5c0", "#f59e0b", "rgba(99,102,241,0.5)", "rgba(99,102,241,0.5)"],
    plotOptions: {
      candlestick: {
        colors: { upward: "#089981", downward: "#f23645" },
        wick: { useFillColor: true },
      },
    },
    xaxis: {
      type: "datetime",
      labels: {
        datetimeUTC: false,
        style: { colors: "#4a5568", fontSize: "10px", fontFamily: "JetBrains Mono, monospace" },
      },
      axisBorder: { color: "#1a1f2e" },
      axisTicks:  { color: "#1a1f2e" },
      crosshairs: {
        show: true,
        width: 1,
        stroke: { color: "#4a5568", width: 1, dashArray: 3 },
      },
      tooltip: { enabled: true },
    },
    yaxis: {
      tooltip: { enabled: true },
      forceNiceScale: true,
      labels: {
        style: { colors: "#4a5568", fontSize: "10px", fontFamily: "JetBrains Mono, monospace" },
        formatter: v => v >= 1000
          ? v.toLocaleString("en-US", { maximumFractionDigits: 0 })
          : v.toFixed(2),
        offsetX: -4,
      },
      axisBorder: { show: false },
      axisTicks:  { show: false },
    },
    grid: {
      borderColor: "#111827",
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    crosshairs: {
      x: { show: true, stroke: { color: "#4a5568", width: 1, dashArray: 3 } },
      y: { show: true, stroke: { color: "#4a5568", width: 1, dashArray: 3 } },
    },
    tooltip: {
      theme: "dark",
      shared: false,
      custom: ({ seriesIndex, dataPointIndex, w }) => {
        if (seriesIndex !== 0) return "";
        const d = w.globals.initialSeries[0].data[dataPointIndex];
        if (!d) return "";
        const [o, h, l, c] = d.y;
        const color = c >= o ? "#089981" : "#f23645";
        const fmt = v => v >= 1000
          ? v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : v.toFixed(2);
        const dt = new Date(d.x).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
        return `
          <div style="background:#0b0d12;border:1px solid #1c2025;padding:10px 14px;font-family:JetBrains Mono,monospace;font-size:11px;min-width:170px;">
            <div style="color:#4a5568;font-size:9px;margin-bottom:6px;">${dt}</div>
            <div style="display:grid;grid-template-columns:auto auto;gap:3px 14px;">
              <span style="color:#4a5568;">O</span><span style="color:#d1d4dc;">${fmt(o)}</span>
              <span style="color:#4a5568;">H</span><span style="color:#089981;">${fmt(h)}</span>
              <span style="color:#4a5568;">L</span><span style="color:#f23645;">${fmt(l)}</span>
              <span style="color:#4a5568;">C</span><span style="color:${color};font-weight:600;">${fmt(c)}</span>
            </div>
          </div>`;
      },
    },
    legend: { show: false },
  }), []);

  const rsiOptions = useMemo(() => ({
    chart: {
      id: "rsi-chart",
      group: "trading",
      type: "line",
      background: "transparent",
      animations: { enabled: false },
      toolbar: { show: false },
      zoom: { enabled: true, type: "x" },
      pan:  { enabled: true, type: "x" },
    },
    colors: ["#8b5cf6"],
    stroke: { width: 1.5, curve: "smooth" },
    xaxis: {
      type: "datetime",
      labels: { show: false },
      axisBorder: { color: "#1a1f2e" },
      axisTicks:  { show: false },
      crosshairs: { show: true, stroke: { color: "#4a5568", width: 1, dashArray: 3 } },
    },
    yaxis: {
      min: 0, max: 100, tickAmount: 2,
      labels: {
        style: { colors: "#4a5568", fontSize: "10px", fontFamily: "JetBrains Mono, monospace" },
        formatter: v => v.toFixed(0),
        offsetX: -4,
      },
    },
    annotations: {
      yaxis: [
        { y: 70, borderColor: "#f23645", borderWidth: 1, strokeDashArray: 3, opacity: 0.5 },
        { y: 30, borderColor: "#089981", borderWidth: 1, strokeDashArray: 3, opacity: 0.5 },
      ],
    },
    grid: { borderColor: "#111827", xaxis: { lines: { show: false } } },
    tooltip: { theme: "dark", x: { format: "dd MMM HH:mm" } },
    legend: { show: false },
    title: {
      text: "RSI (14)",
      align: "left",
      style: { color: "#4a5568", fontSize: "9px", fontFamily: "JetBrains Mono, monospace" },
      offsetX: 8, offsetY: 4,
    },
  }), []);

  const mainSeries = [
    { name: "Price",    type: "candlestick", data: prices  },
    { name: "EMA 50",  type: "line",        data: ema50   },
    { name: "EMA 200", type: "line",        data: ema200  },
    { name: "BB Upper",type: "line",        data: bbUpper },
    { name: "BB Lower",type: "line",        data: bbLower },
  ];

  if (!hasData) {
    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
        <div style={{ width: 28, height: 28, border: "2px solid #00e5c0", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
        <div style={{ color: "#4a5568", fontSize: 11, fontFamily: "JetBrains Mono, monospace" }}>Loading chart data…</div>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  return (
    <div style={{ height: "100%", width: "100%", display: "flex", flexDirection: "column" }}>
      {/* Hint bar — desktop only */}
      <div className="chart-hint-bar">
        <span>🖱 Scroll to zoom</span>
        <span>✋ Click+drag to pan</span>
        <span>⌂ Double-click to reset</span>
        <span>📐 Toolbar → box-select to zoom region</span>
      </div>
      {/* Main chart — 75% */}
      <div style={{ flex: 3 }}>
        <Chart options={mainOptions} series={mainSeries} type="candlestick" height="100%" width="100%" />
      </div>
      {/* RSI — 25% */}
      <div style={{ flex: 1, borderTop: "1px solid #111827" }}>
        <Chart options={rsiOptions} series={[{ name: "RSI", data: rsiData || [] }]} type="line" height="100%" width="100%" />
      </div>
    </div>
  );
}