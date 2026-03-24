"use client"
import type { JammingScenario, ScenarioConfig } from "@/lib/types"
import { cn } from "@/lib/utils"

const SCENARIOS: { id: JammingScenario; label: string; desc: string }[] = [
  { id: "none",       label: "Nominal",    desc: "Clean RF environment — baseline operation" },
  { id: "broadband",  label: "Broadband",  desc: "Wideband noise jammer — raises noise floor across all satellites" },
  { id: "sweep",      label: "Sweep",      desc: "Narrowband sweep jammer — cycles through frequencies, hits sats sequentially" },
  { id: "spoofing",   label: "Spoofing",   desc: "GPS spoofer — fake signals with elevated SNR and corrupted Doppler" },
  { id: "meaconing",  label: "Meaconing",  desc: "Record & replay attack — valid signals re-broadcast with delay" },
]

interface Props { config: ScenarioConfig; onChange: (c: ScenarioConfig) => void }

export default function ScenarioPanel({ config, onChange }: Props) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-1.5">
        {SCENARIOS.map(s => (
          <button key={s.id} onClick={() => onChange({ ...config, scenario: s.id })}
            className={cn(
              "text-left rounded-md border px-3 py-2.5 transition-all",
              config.scenario === s.id
                ? "border-foreground bg-secondary text-foreground"
                : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50"
            )}>
            <p className="text-sm font-medium">{s.label}</p>
            <p className="text-xs opacity-70 leading-snug mt-0.5">{s.desc}</p>
          </button>
        ))}
      </div>

      {config.scenario !== "none" && (
        <div>
          <div className="flex justify-between mb-1.5">
            <label className="text-xs text-muted-foreground">Intensity</label>
            <span className="mono text-xs font-medium">{Math.round(config.intensity * 100)}%</span>
          </div>
          <input type="range" min={0} max={1} step={0.05} value={config.intensity}
            onChange={e => onChange({ ...config, intensity: parseFloat(e.target.value) })}
            className={cn(
              "w-full h-1.5 rounded-full appearance-none bg-secondary cursor-pointer",
              "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5",
              "[&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full",
              "[&::-webkit-slider-thumb]:bg-foreground"
            )} />
        </div>
      )}
    </div>
  )
}
