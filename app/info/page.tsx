"use client"
import Nav from "@/components/Nav"
import { Radio, Shield, Zap, GitBranch, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { useState } from "react"

const sections = [
  {
    id: "overview", icon: Radio, title: "What is this?",
    content: (
      <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
        <p>A browser-based GPS signal quality monitor that simulates NMEA 0183 data streams, runs five independent anti-spoofing detection algorithms in TypeScript, and displays a real-time satellite constellation polar plot.</p>
        <p>It mirrors the architecture of range instrumentation software used at defense test facilities — specifically the signal monitoring and anomaly detection systems relevant to GPS/PNT programs.</p>
        <div className="rounded-md border border-border bg-card p-3 space-y-2">
          <p className="text-xs font-medium text-foreground uppercase tracking-widest">How to use</p>
          <ol className="space-y-1.5 text-xs list-decimal list-inside">
            <li>Click <strong className="text-foreground">Start monitoring</strong> — NMEA frames begin streaming at 1 Hz</li>
            <li>Select a jamming scenario to simulate RF threats</li>
            <li>Watch the polar plot, SNR charts, and detection scores update live</li>
            <li>Dismiss individual alerts or switch scenarios to see detector response</li>
            <li>Generate a PDF report documenting the algorithms and threat scenarios</li>
          </ol>
        </div>
      </div>
    ),
  },
  {
    id: "algorithms", icon: Shield, title: "Detection algorithms",
    content: (
      <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
        <p>Five independent algorithms run on every NMEA frame. Each returns a normalized threat score (0.0–1.0) and a severity level.</p>
        <div className="space-y-2">
          {[
            ["SNR Consistency",        "Correlates each satellite's signal strength against its elevation angle using an ISA atmospheric model. A spoofer transmitting from a single antenna produces uniform SNR regardless of elevation — low correlation flags the attack."],
            ["Doppler Validation",     "Validates Doppler frequency shifts against orbital mechanics. Real GPS satellites in 20,200 km MEO produce Doppler spread of 1,000–4,000 Hz across a visible constellation. Spoofed signals collapse this spread."],
            ["Clock Drift Monitor",    "Tracks receiver clock stability via altitude channel variance and HDOP continuity. GPS spoofing causes abrupt clock jumps as the receiver transitions to the fake signal — manifests as position instability."],
            ["Constellation Cross-Check", "Compares SNR and fix quality across GPS, GLONASS, Galileo, and BeiDou independently. Single-frequency L1 C/A spoofers leave GLONASS and Galileo unaffected — the SNR differential flags the attack."],
            ["AGC Monitoring",         "Infers Automatic Gain Control behavior from satellite tracking count and SNR floor variance. Broadband jammers cause front-end saturation (satellite dropout). Spoofers cause abnormal SNR uniformity across the constellation."],
          ].map(([name, desc]) => (
            <div key={name} className="rounded-md border border-border bg-card px-3 py-2.5">
              <p className="text-xs font-medium text-foreground mb-1">{name}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "scenarios", icon: Zap, title: "Threat scenarios",
    content: (
      <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
        <p>Four threat scenarios with adjustable intensity. Each applies a physically motivated signal degradation model to the simulated NMEA stream.</p>
        <div className="space-y-2">
          {[
            ["Broadband jammer",   "Wideband noise raises the receiver noise floor uniformly. SNR drops across all satellites proportionally. AGC monitoring and SNR consistency both trigger. Most common threat at DoD test ranges."],
            ["Sweep jammer",       "Narrowband jammer sweeps through GPS L1 frequencies, hitting satellites sequentially in time. Creates a rolling SNR dropout pattern detectable by the consistency algorithm."],
            ["GPS spoofer",        "Transmits counterfeit GPS signals with elevated SNR and corrupted Doppler signatures. Primary detectors: SNR consistency (uniform elevation-independent SNR), Doppler validation (impossible spread), constellation cross-check (other constellations unaffected)."],
            ["Meaconing",          "Records authentic GNSS signals and re-broadcasts with delay. Subtle SNR elevation and carrier phase corruption. The hardest attack to detect — clock drift and Doppler rate analysis are most sensitive."],
          ].map(([name, desc]) => (
            <div key={name} className="rounded-md border border-border bg-card px-3 py-2.5">
              <p className="text-xs font-medium text-foreground mb-1">{name}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "architecture", icon: GitBranch, title: "Architecture",
    content: (
      <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
        <p>Runs entirely client-side — no backend, no server, no native dependencies. All signal simulation and detection runs in the browser via TypeScript.</p>
        <div className="space-y-1.5">
          {[
            { layer: "lib/nmea.ts",       desc: "NMEA 0183 simulator — multi-constellation, ISA atmosphere model, scenario degradation", accent: true },
            { layer: "lib/detection.ts",  desc: "5 anti-spoofing algorithms — pure TypeScript, no external deps", accent: true },
            { layer: "ConstellationPlot", desc: "D3.js polar sky plot — elevation rings, cardinal directions, per-satellite PRN labels" },
            { layer: "SatelliteTable",    desc: "Per-satellite SNR bars, used/unused status, constellation color coding" },
            { layer: "ScenarioPanel",     desc: "5 jamming scenarios with intensity slider — applies physical degradation models" },
            { layer: "Report page",       desc: "Dark-themed jsPDF report — algorithms, scenarios, scoring rubric, standards references" },
          ].map(({ layer, desc, accent }) => (
            <div key={layer} className={cn("rounded-md border px-3 py-2 text-xs", accent ? "border-indigo-500/30 bg-indigo-500/5" : "border-border bg-card")}>
              <p className="mono font-semibold text-foreground mb-0.5">{layer}</p>
              <p className="text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
        <div className="rounded-md border border-border bg-card p-3 space-y-1.5">
          <p className="text-xs font-medium text-foreground uppercase tracking-widest">Stack</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            {[["Frontend","Next.js 14, React, Tailwind"],["Polar plot","D3.js v7"],["Charts","Recharts"],["PDF","jsPDF + AutoTable"],["Physics","TypeScript — lib/nmea.ts"],["Deploy","Vercel"]].map(([k,v]) => (
              <div key={k} className="flex gap-2"><span className="text-foreground font-medium w-20 flex-shrink-0">{k}</span><span>{v}</span></div>
            ))}
          </div>
        </div>
      </div>
    ),
  },
]

export default function InfoPage() {
  const [active, setActive] = useState("overview")
  const current = sections.find(s => s.id === active) ?? sections[0]
  return (
    <div className="h-screen flex flex-col pt-12">
      <Nav />
      <div className="md:hidden flex-1 overflow-y-auto">
        <div className="p-3 space-y-2">
          {sections.map(({ id, icon: Icon, title, content }) => {
            const isOpen = active === id
            return (
              <div key={id} className="rounded-md border border-border bg-card overflow-hidden">
                <button onClick={() => setActive(isOpen ? "" : id)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-secondary/50 transition-colors">
                  <Icon size={15} className={cn("flex-shrink-0", isOpen ? "text-foreground" : "text-muted-foreground")} />
                  <span className={cn("text-sm font-medium flex-1", isOpen ? "text-foreground" : "text-muted-foreground")}>{title}</span>
                  <ChevronRight size={13} className={cn("text-muted-foreground transition-transform flex-shrink-0", isOpen && "rotate-90")} />
                </button>
                {isOpen && <div className="px-4 pb-4 border-t border-border pt-3">{content}</div>}
              </div>
            )
          })}
        </div>
      </div>
      <div className="hidden md:flex flex-1 min-h-0">
        <div className="w-52 flex-shrink-0 border-r border-border overflow-y-auto">
          <div className="p-2 space-y-0.5">
            {sections.map(({ id, icon: Icon, title }) => (
              <button key={id} onClick={() => setActive(id)}
                className={cn("w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm text-left transition-colors",
                  active === id ? "bg-secondary text-foreground font-medium" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50")}>
                <Icon size={14} className="flex-shrink-0" />{title}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 max-w-2xl">
            <div className="flex items-center gap-3 mb-5">
              <current.icon size={20} className="text-foreground flex-shrink-0" />
              <h1 className="text-lg font-semibold">{current.title}</h1>
            </div>
            {current.content}
          </div>
        </div>
      </div>
    </div>
  )
}
