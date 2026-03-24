"use client"
import { useState, useEffect, useRef, useCallback } from "react"
import dynamic from "next/dynamic"
import Nav from "@/components/Nav"
import StatCard from "@/components/StatCard"
import AlertBanner from "@/components/AlertBanner"
import SatelliteTable from "@/components/SatelliteTable"
import ScenarioPanel from "@/components/ScenarioPanel"
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts"
import { generateFrame, toNmeaGGA } from "@/lib/nmea"
import { runAllDetectors } from "@/lib/detection"
import type { NMEAFrame, DetectionResult, ScenarioConfig, AlertSeverity } from "@/lib/types"
import { Play, Square, ChevronDown, ChevronUp, Activity } from "lucide-react"
import { cn } from "@/lib/utils"

const ConstellationPlot = dynamic(() => import("@/components/ConstellationPlot"), { ssr: false })

const TICK_MS = 1000
const MAX_HISTORY = 60

function overallSeverity(results: DetectionResult[]): AlertSeverity {
  if (results.some(r => r.severity === "critical")) return "critical"
  if (results.some(r => r.severity === "warning")) return "warning"
  return "nominal"
}

export default function MonitorPage() {
  const [running, setRunning] = useState(false)
  const [frames, setFrames] = useState<NMEAFrame[]>([])
  const [results, setResults] = useState<DetectionResult[]>([])
  const [config, setConfig] = useState<ScenarioConfig>({ scenario: "none", intensity: 0.5 })
  const [nmeaLog, setNmeaLog] = useState<string[]>([])
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const [configOpen, setConfigOpen] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startTimeRef = useRef(Date.now())

  const tick = useCallback(() => {
    const t = Date.now()
    const frame = generateFrame(t, config)
    const sentence = toNmeaGGA(frame)
    setFrames(prev => {
      const next = [...prev, frame].slice(-MAX_HISTORY)
      setResults(runAllDetectors(next))
      return next
    })
    setNmeaLog(prev => [...prev.slice(-200), sentence])
  }, [config])

  useEffect(() => {
    if (running) {
      startTimeRef.current = Date.now()
      timerRef.current = setInterval(tick, TICK_MS)
    } else {
      if (timerRef.current) clearInterval(timerRef.current)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [running, tick])

  const latest = frames[frames.length - 1] ?? null
  const severity = results.length ? overallSeverity(results) : "nominal"
  const usedSats = latest?.satellites.filter(s => s.used).length ?? 0
  const avgSnr = latest
    ? (latest.satellites.filter(s => s.used).reduce((a, s) => a + s.snr, 0) / Math.max(1, usedSats)).toFixed(1)
    : "—"

  // Index-based chart data — no time on X axis
  const snrHistory = frames.map((f, i) => ({
    i,
    snr: f.satellites.filter(s => s.used).reduce((a, s) => a + s.snr, 0) / Math.max(1, f.satellites.filter(s => s.used).length),
    sats: f.satellites.filter(s => s.used).length,
  }))

  const visibleAlerts = results.filter(r =>
    r.severity !== "nominal" && !dismissed.has(r.algorithm)
  )

  const statusDot = (
    <div className={cn("w-2 h-2 rounded-full flex-shrink-0", {
      "status-live": running && severity === "nominal",
      "status-warn": running && severity === "warning",
      "status-alert": running && severity === "critical",
      "bg-muted-foreground/30": !running,
    })} />
  )
  const statusText = running
    ? severity === "nominal" ? "Monitoring — nominal"
      : severity === "warning" ? "Warning — anomaly detected"
        : "Critical — spoofing/jamming detected"
    : "Standby — click Start to begin"

  const tooltipStyle = {
    background: "hsl(240 10% 3.9%)",
    border: "1px solid hsl(240 3.7% 15.9%)",
    borderRadius: 4, fontSize: 11,
    fontFamily: "Geist Mono",
  }

  return (
    <div className="h-screen flex flex-col pt-12">
      <Nav />

      {/* ── Mobile ────────────────────────────────────────────────────── */}
      <div className="md:hidden flex-1 overflow-y-auto">
        <div className="flex flex-col gap-3 p-3">
          <div className="flex items-center gap-2">{statusDot}<span className="text-xs text-muted-foreground">{statusText}</span></div>
          <div className="grid grid-cols-3 gap-2">
            <StatCard label="Tracked" value={usedSats} unit="sats" status={running ? "live" : "idle"} />
            <StatCard label="Avg SNR" value={avgSnr} unit="dBHz" status={running ? "live" : "idle"} />
            <StatCard label="HDOP" value={latest?.hdop ?? "—"} status={running ? "live" : "idle"} />
          </div>
          <button onClick={() => setRunning(r => !r)}
            className={cn("w-full h-11 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-all",
              running ? "bg-destructive/10 border border-destructive/30 text-destructive" : "bg-primary text-primary-foreground hover:bg-primary/90")}>
            {running ? <><Square size={14} /> Stop monitoring</> : <><Play size={14} /> Start monitoring</>}
          </button>
          {visibleAlerts.map(a => (
            <AlertBanner key={a.algorithm} result={a} onDismiss={() => setDismissed(d => new Set([...d, a.algorithm]))} />
          ))}
          {latest && (
            <div className="rounded-md border border-border bg-card flex items-center justify-center p-2">
              <ConstellationPlot satellites={latest.satellites} width={300} height={300} />
            </div>
          )}
          {snrHistory.length > 2 && (
            <div className="rounded-md border border-border bg-card p-3">
              <p className="mono text-xs text-muted-foreground uppercase tracking-widest mb-2">Avg SNR history</p>
              <ResponsiveContainer width="100%" height={100}>
                <LineChart data={snrHistory}>
                  <XAxis dataKey="i" hide />
                  <YAxis tick={{ fontSize: 9, fill: "#71717a" }} tickLine={false} axisLine={false} domain={[0, 55]} width={28} />
                  <ReferenceLine y={28} stroke="#f59e0b" strokeDasharray="3 3" strokeWidth={0.8} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v.toFixed(1)} dBHz`, "SNR"]} labelFormatter={() => ""} />
                  <Line type="monotone" dataKey="snr" stroke="#6366f1" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <button onClick={() => setConfigOpen(o => !o)}
            className="flex items-center justify-between w-full px-3 py-2.5 rounded-md border border-border bg-card text-sm text-muted-foreground hover:bg-secondary transition-colors">
            <span>Jamming scenario</span>
            {configOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {configOpen && (
            <div className="rounded-md border border-border bg-card p-3">
              <ScenarioPanel config={config} onChange={c => { setConfig(c); setDismissed(new Set()) }} />
            </div>
          )}
          {latest && <SatelliteTable satellites={latest.satellites} />}
          {nmeaLog.length > 0 && (
            <div className="rounded-md border border-border bg-card p-3">
              <p className="mono text-xs text-muted-foreground uppercase tracking-widest mb-2">NMEA stream</p>
              <div className="mono text-xs text-muted-foreground space-y-0.5 max-h-32 overflow-y-auto scrollbar-hide">
                {nmeaLog.slice(-8).map((s, i) => <div key={i}>{s}</div>)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Desktop — 3 column ────────────────────────────────────────── */}
      <div className="hidden md:grid grid-cols-[300px_1fr_300px] gap-3 p-3 flex-1 min-h-0">

        {/* LEFT — scenario + button + scores + nmea */}
        <div className="flex flex-col gap-3 overflow-y-auto min-h-0">
          <div className="rounded-md border border-border bg-card p-4 flex-shrink-0">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest mb-3">Jamming scenario</p>
            <ScenarioPanel config={config} onChange={c => { setConfig(c); setDismissed(new Set()) }} />
          </div>

          {/* Taller button */}
          <button onClick={() => setRunning(r => !r)}
            className={cn("w-full h-11 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-all flex-shrink-0",
              running ? "bg-destructive/10 border border-destructive/30 text-destructive" : "bg-primary text-primary-foreground hover:bg-primary/90")}>
            {running ? <><Square size={13} /> Stop monitoring</> : <><Play size={13} /> Start monitoring</>}
          </button>

          {/* Detection scores — only shown when data exists, no empty box */}
          {results.length > 0 && (
            <div className="rounded-md border border-border bg-card p-3 space-y-2.5 flex-shrink-0">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">Detection scores</p>
              {results.map(r => {
                const barColor = r.severity === "critical" ? "#dc2626" : r.severity === "warning" ? "#d97706" : "#16a34a"
                return (
                  <div key={r.algorithm}>
                    <div className="flex justify-between mb-1">
                      <span className="mono text-xs text-muted-foreground">{r.algorithm.replace(/_/g, " ")}</span>
                      <span className="mono text-xs font-medium" style={{ color: barColor }}>{(r.score * 100).toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div style={{ width: `${r.score * 100}%`, background: barColor }} className="h-full rounded-full transition-all duration-300" />
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* NMEA — only when data exists, no empty box */}
          {nmeaLog.length > 0 && (
            <div className="rounded-md border border-border bg-card p-3 flex-shrink-0">
              <p className="mono text-xs text-muted-foreground uppercase tracking-widest mb-2">NMEA stream</p>
              <div className="mono text-xs text-muted-foreground space-y-0.5 overflow-y-auto scrollbar-hide max-h-36">
                {nmeaLog.slice(-20).map((s, i) => <div key={i} className="truncate">{s}</div>)}
              </div>
            </div>
          )}
        </div>

        {/* CENTER — single card: status bar + polar plot + fixed alert zone */}
        <div className="flex flex-col min-h-0">
          <div className="rounded-md border border-border bg-card flex flex-col flex-1 min-h-0 overflow-hidden">

            {/* Status bar inside the card */}
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border flex-shrink-0">
              {statusDot}
              <span className="text-xs text-muted-foreground">{statusText}</span>
              {latest && (
                <span className="mono text-xs text-muted-foreground ml-auto">
                  {new Date(latest.timestamp).toLocaleTimeString()}
                </span>
              )}
            </div>

            {/* Polar plot — padded on all 4 sides to give breathing room */}
            <div className="flex items-center justify-center flex-1 min-h-0 p-6">
              {latest
                ? <ConstellationPlot satellites={latest.satellites} width={450} height={450} />
                : (
                  <div className="flex flex-col items-center gap-3 text-center">
                    <Activity size={32} className="text-muted-foreground opacity-30" />
                    <p className="text-sm text-muted-foreground">Start monitoring to view satellite constellation</p>
                  </div>
                )
              }
            </div>

            {/* Alert zone — FIXED height so polar plot never shifts */}
            <div className="flex-shrink-0 h-[90px] border-t border-border px-3 py-2 overflow-y-auto scrollbar-hide">
              {visibleAlerts.length > 0 ? (
                <div className="space-y-1.5">
                  {visibleAlerts.map(a => (
                    <AlertBanner key={a.algorithm} result={a}
                      onDismiss={() => setDismissed(d => new Set([...d, a.algorithm]))} />
                  ))}
                </div>
              ) : running ? (
                <p className="text-xs text-muted-foreground/40 mt-2 ml-1">No active alerts</p>
              ) : null}
            </div>
          </div>
        </div>

        {/* RIGHT — stats + charts + scrollable satellite table */}
        <div className="flex flex-col gap-3 overflow-y-auto min-h-0">
          <div className="grid grid-cols-2 gap-2 flex-shrink-0">
            <StatCard label="Tracked" value={usedSats} unit="sats" status={running ? "live" : "idle"} />
            <StatCard label="Avg SNR" value={avgSnr} unit="dBHz" status={running ? "live" : "idle"} />
            <StatCard label="HDOP" value={latest?.hdop ?? "—"} status={running ? "live" : "idle"} />
            <StatCard label="Fix"
              value={latest ? ["None", "GPS", "DGPS", "PPS"][latest.fixType] : "—"}
              status={latest?.fixType === 0 ? "alert" : running ? "live" : "idle"} />
          </div>

          {/* SNR chart — no time axis */}
          <div className="rounded-md border border-border bg-card p-3 flex-shrink-0">
            <p className="mono text-xs text-muted-foreground uppercase tracking-widest mb-2">SNR history</p>
            <ResponsiveContainer width="100%" height={125}>
              <LineChart data={snrHistory}>
                <XAxis dataKey="i" hide />
                <YAxis tick={{ fontSize: 9, fill: "#71717a" }} tickLine={false} axisLine={false} domain={[0, 55]} width={28} />
                <ReferenceLine y={28} stroke="#f59e0b" strokeDasharray="3 3" strokeWidth={0.8} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v.toFixed(1)} dBHz`, "Avg SNR"]} labelFormatter={() => ""} />
                <Line type="monotone" dataKey="snr" stroke="#6366f1" strokeWidth={1.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Sats chart — no time axis */}
          <div className="rounded-md border border-border bg-card p-3 flex-shrink-0">
            <p className="mono text-xs text-muted-foreground uppercase tracking-widest mb-2">Satellites tracked</p>
            <ResponsiveContainer width="100%" height={100}>
              <LineChart data={snrHistory}>
                <XAxis dataKey="i" hide />
                <YAxis tick={{ fontSize: 9, fill: "#71717a" }} tickLine={false} axisLine={false} domain={[0, 14]} width={20} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [v, "sats"]} labelFormatter={() => ""} />
                <Line type="monotone" dataKey="sats" stroke="#22c55e" strokeWidth={1.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Satellite table — scrolls naturally with the right panel */}
          {latest && <SatelliteTable satellites={latest.satellites} />}
        </div>
      </div>
    </div>
  )
}