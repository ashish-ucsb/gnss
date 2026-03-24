"use client"
import type { Satellite } from "@/lib/types"
import { cn } from "@/lib/utils"

const C_COLORS: Record<string, string> = {
  GPS:     "text-indigo-400 border-indigo-800 bg-indigo-950/40",
  GLONASS: "text-green-400  border-green-800  bg-green-950/40",
  Galileo: "text-amber-400  border-amber-800  bg-amber-950/40",
  BeiDou:  "text-pink-400   border-pink-800   bg-pink-950/40",
}

function SnrBar({ snr }: { snr: number }) {
  const pct = Math.min(100, (snr / 55) * 100)
  const color =
    snr > 40 ? "#22c55e" :
    snr > 28 ? "#f59e0b" :
    snr > 15 ? "#f97316" : "#ef4444"
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
        <div style={{ width: `${pct}%`, background: color }} className="h-full rounded-full transition-all duration-300" />
      </div>
      <span className="mono text-xs w-10 text-right" style={{ color }}>{snr.toFixed(1)}</span>
    </div>
  )
}

export default function SatelliteTable({ satellites }: { satellites: Satellite[] }) {
  const sorted = [...satellites].sort((a, b) => b.elevation - a.elevation)
  return (
    <div className="rounded-md border border-border overflow-hidden">
      <div className="grid grid-cols-[48px_1fr_60px_50px_80px_60px] gap-2 bg-secondary/50 px-3 py-2 border-b border-border">
        {["PRN", "Constellation", "El°", "Az°", "SNR (dBHz)", "Used"].map(h => (
          <span key={h} className="mono text-xs text-muted-foreground uppercase tracking-widest truncate">{h}</span>
        ))}
      </div>
      <div className="divide-y divide-border max-h-64 overflow-y-auto scrollbar-hide">
        {sorted.map(sat => (
          <div key={sat.prn}
            className={cn("grid grid-cols-[48px_1fr_60px_50px_80px_60px] gap-2 px-3 py-2 items-center text-xs",
              !sat.used && "opacity-50")}>
            <span className="mono font-semibold text-foreground">{sat.prn}</span>
            <span className={cn("mono text-xs px-1.5 py-0.5 rounded border w-fit", C_COLORS[sat.constellation])}>
              {sat.constellation}
            </span>
            <span className="mono text-muted-foreground">{sat.elevation.toFixed(0)}°</span>
            <span className="mono text-muted-foreground">{sat.azimuth.toFixed(0)}°</span>
            <SnrBar snr={sat.snr} />
            <span className={cn("mono text-xs", sat.used ? "text-green-400" : "text-muted-foreground")}>
              {sat.used ? "✓ used" : "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
