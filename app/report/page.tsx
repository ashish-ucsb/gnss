"use client"
import { useState } from "react"
import Nav from "@/components/Nav"
import { FileBarChart2, Download, Loader2, AlertCircle, CheckCircle } from "lucide-react"

// PDF dark palette
const C = {
  bg:      [9,   9,  11] as [number,number,number],
  card:    [24,  24,  27] as [number,number,number],
  surf2:   [39,  39,  42] as [number,number,number],
  border:  [63,  63,  70] as [number,number,number],
  text:    [250,250, 250] as [number,number,number],
  textDim: [161,161, 170] as [number,number,number],
  muted:   [113,113, 122] as [number,number,number],
  accent:  [99, 102, 241] as [number,number,number],
  green:   [34, 197,  94] as [number,number,number],
  red:     [239,  68,  68] as [number,number,number],
  amber:   [245,158,  11] as [number,number,number],
}

// Shared autoTable styles
function tableStyles() {
  return {
    styles: { fontSize: 7, cellPadding: 2.5, fillColor: C.card, textColor: C.text, lineColor: C.border, lineWidth: 0.15, overflow: "linebreak" as const },
    headStyles: { fillColor: C.surf2, textColor: C.text, fontStyle: "bold" as const, fontSize: 7, lineColor: C.border },
    alternateRowStyles: { fillColor: [32,32,36] as [number,number,number], textColor: C.text },
    willDrawPage: (data: any) => { if (data.pageNumber > 1) { /* bg filled by caller */ } },
  }
}

export default function ReportPage() {
  const [genState, setGenState] = useState<"idle"|"generating"|"done">("idle")

  const generateReport = async () => {
    setGenState("generating")
    const { jsPDF } = await import("jspdf")
    const autoTable  = (await import("jspdf-autotable")).default

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    const W = doc.internal.pageSize.getWidth()
    const H = doc.internal.pageSize.getHeight()
    const m = 15
    let y = m

    const fillBg = () => { doc.setFillColor(...C.bg); doc.rect(0, 0, W, H, "F") }
    const sect = (title: string) => {
      if (y > 255) { doc.addPage(); fillBg(); y = m }
      doc.setFillColor(...C.surf2); doc.rect(m, y, W - m*2, 7, "F")
      doc.setFillColor(...C.accent); doc.rect(m, y, 2, 7, "F")
      doc.setTextColor(...C.text); doc.setFontSize(7.5); doc.setFont("helvetica", "bold")
      doc.text(title.toUpperCase(), m + 5, y + 5)
      y += 12
    }
    const kv = (label: string, value: string, vc = C.text) => {
      doc.setFontSize(8); doc.setFont("helvetica", "normal")
      doc.setTextColor(...C.textDim); doc.text(label, m + 2, y)
      doc.setTextColor(...vc); doc.text(value, m + 65, y); y += 6
    }

    // Cover
    fillBg()
    doc.setFillColor(...C.accent); doc.rect(0, 0, 4, H, "F")
    doc.setTextColor(...C.text); doc.setFontSize(24); doc.setFont("helvetica", "bold")
    doc.text("GNSS Monitor", m + 6, 42)
    doc.setFontSize(11); doc.setFont("helvetica", "normal"); doc.setTextColor(...C.textDim)
    doc.text("Anti-Spoofing Detector — Signal Analysis Report", m + 6, 52)
    doc.setFontSize(9); doc.setTextColor(...C.muted)
    doc.text("GPS / GLONASS / Galileo / BeiDou Multi-Constellation", m + 6, 60)
    doc.setDrawColor(...C.border); doc.setLineWidth(0.3); doc.line(m + 6, 68, W - m, 68)
    doc.setFontSize(8); doc.setTextColor(...C.textDim)
    doc.text(`Generated: ${new Date().toISOString()}`, m + 6, 76)
    doc.text("Platform: Browser-based GNSS Signal Monitor v0.1.0", m + 6, 83)

    doc.addPage(); fillBg(); y = m + 4

    // 1. System overview
    sect("1. System Overview")
    kv("Detection algorithms", "5 independent methods")
    kv("Constellations monitored", "GPS · GLONASS · Galileo · BeiDou")
    kv("Update rate", "1 Hz (NMEA-compatible)")
    kv("NMEA sentences", "GGA, GSV (simulated)")
    y += 4

    // 2. Detection algorithms
    sect("2. Anti-Spoofing Detection Algorithms")
    const algos = [
      ["SNR Consistency Check",        "Correlates satellite SNR against elevation model. A spoofer transmitting from one antenna produces uniform SNR regardless of elevation — low elevation-correlation is flagged.",                    "Humphreys et al. (2008)"],
      ["Doppler Validation",           "Validates Doppler frequency shifts against orbital mechanics. Spoofed signals exhibit anomalously narrow Doppler spread or physically impossible rate-of-change.",                                    "Psiaki & Humphreys (2016)"],
      ["Clock Drift Monitor",          "Tracks receiver clock stability via altitude channel variance and HDOP continuity. GPS spoofing often causes abrupt clock jumps as the receiver transitions to the fake signal.",                   "Ioannides et al. (2016)"],
      ["Constellation Cross-Check",    "Compares SNR and fix quality across GPS, GLONASS, Galileo, and BeiDou independently. Single-frequency spoofers (typically GPS L1 C/A) leave other constellations unaffected.",                    "Multi-system receiver analysis"],
      ["AGC Monitoring",               "Infers Automatic Gain Control behavior from satellite tracking count and SNR floor variance. Broadband jammers cause front-end saturation; spoofing causes anomalous signal strength uniformity.", "GNSS receiver vulnerability analysis"],
    ]

    const tS = tableStyles()
    autoTable(doc, {
      startY: y,
      head: [["Algorithm", "Detection Method", "Reference"]],
      body: algos,
      ...tS,
      columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: "auto" }, 2: { cellWidth: 38 } },
      willDrawPage: (data: any) => { if (data.pageNumber > 1) fillBg() },
    })
    y = (doc as any).lastAutoTable.finalY + 8

    // 3. Threat scenarios
    sect("3. Simulated Threat Scenarios")
    const scenarios = [
      ["Nominal",   "Clean RF environment",           "Baseline — all algorithms at nominal threshold. Validates detector sensitivity."],
      ["Broadband", "Wideband noise jammer",          "Raises noise floor across all satellites uniformly. AGC monitoring and SNR consistency both flag. Intensity-adjustable."],
      ["Sweep",     "Narrowband sweep jammer",        "Cycles through GPS L1 frequencies hitting satellites sequentially. SNR consistency and Doppler validation detect the sweep pattern."],
      ["Spoofing",  "GPS signal spoofer",             "Transmits fake GPS signals with elevated SNR and corrupted Doppler. Primary detectors: SNR consistency, Doppler validation, constellation cross-check."],
      ["Meaconing", "Record-and-replay attack",       "Re-broadcasts authentic GNSS signals with delay. Subtle SNR elevation and carrier phase corruption. Detected via clock drift and Doppler rate analysis."],
    ]
    autoTable(doc, {
      startY: y,
      head: [["Scenario", "Attack Type", "Detection Signature"]],
      body: scenarios,
      ...tS,
      columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 38 }, 2: { cellWidth: "auto" } },
      willDrawPage: (data: any) => { if (data.pageNumber > 1) fillBg() },
    })
    y = (doc as any).lastAutoTable.finalY + 8

    // 4. Scoring rubric
    if (y > 220) { doc.addPage(); fillBg(); y = m + 4 }
    sect("4. Threat Score Interpretation")
    const scoring = [
      ["0.00 – 0.35", "Nominal",  "No anomaly detected. Signal environment consistent with expected GNSS characteristics."],
      ["0.35 – 0.70", "Warning",  "Elevated anomaly indicators. May indicate natural multipath, RF interference, or early-stage attack. Investigate."],
      ["0.70 – 1.00", "Critical", "High-confidence spoofing or jamming signature. Position output should not be trusted. Initiate contingency navigation."],
    ]
    autoTable(doc, {
      startY: y,
      head: [["Score Range", "Severity", "Recommended Action"]],
      body: scoring,
      ...tS,
      columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 20 }, 2: { cellWidth: "auto" } },
      willDrawPage: (data: any) => { if (data.pageNumber > 1) fillBg() },
      didParseCell: (data: any) => {
        if (data.section === "body" && data.column.index === 1) {
          data.cell.styles.textColor =
            data.cell.raw === "Nominal"  ? C.green :
            data.cell.raw === "Warning"  ? C.amber : C.red
          data.cell.styles.fontStyle = "bold"
        }
      },
    })
    y = (doc as any).lastAutoTable.finalY + 8

    // 5. Technical notes
    if (y > 230) { doc.addPage(); fillBg(); y = m + 4 }
    sect("5. Technical Implementation")
    kv("Engine",        "Pure TypeScript — no native dependencies")
    kv("Data model",    "NMEA 0183 GGA + GSV (simulated multi-constellation)")
    kv("SNR model",     "ISA elevation-dependent atmospheric model")
    kv("Doppler model", "Orbital mechanics approximation (GPS 20,200 km MEO)")
    kv("Deployment",    "Next.js 14 — Vercel serverless — no backend required")
    kv("Standards ref", "NMEA 0183 v4.11 · DO-316 · RTCA/DO-235")
    y += 4

    // Page numbers
    const pc = (doc.internal as any).getNumberOfPages()
    for (let i = 1; i <= pc; i++) {
      doc.setPage(i)
      doc.setFillColor(...C.bg); doc.rect(0, H - 8, W, 8, "F")
      doc.setTextColor(...C.muted); doc.setFontSize(6.5); doc.setFont("helvetica", "normal")
      doc.text("GNSS Signal Monitor — Anti-Spoofing Detector Report", m, H - 3)
      doc.text(`${i} / ${pc}`, W - m, H - 3, { align: "right" })
    }

    doc.save(`GNSS_Report_${Date.now()}.pdf`)
    setGenState("done")
  }

  return (
    <div className="h-screen flex flex-col pt-12">
      <Nav />
      <div className="flex-1 overflow-y-auto">
        <div className="p-3 md:p-4 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3 max-w-4xl">
          <div className="space-y-3">
            <div className="rounded-md border border-border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest mb-3">Report contents</p>
              {[
                ["Section 1", "System overview — constellations, update rate, NMEA sentences"],
                ["Section 2", "Anti-spoofing algorithms — 5 methods with references"],
                ["Section 3", "Threat scenarios — broadband, sweep, spoofing, meaconing"],
                ["Section 4", "Threat score interpretation and recommended actions"],
                ["Section 5", "Technical implementation notes and standards"],
              ].map(([s,d]) => (
                <div key={s} className="flex gap-2 text-xs mb-1.5">
                  <span className="mono text-muted-foreground w-20 flex-shrink-0">{s}</span>
                  <span className="text-muted-foreground">{d}</span>
                </div>
              ))}
            </div>
            <button onClick={generateReport} disabled={genState === "generating"}
              className="w-full flex items-center justify-center gap-2 h-9 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-50">
              {genState === "generating" ? <><Loader2 size={13} className="animate-spin" /> Generating…</>
               : genState === "done"     ? <><CheckCircle size={13} /> Download again</>
               :                          <><Download size={13} /> Generate PDF report</>}
            </button>
            {genState === "done" && (
              <button onClick={() => setGenState("idle")}
                className="w-full h-8 rounded-md border border-border text-muted-foreground text-xs hover:bg-secondary transition-all">
                Reset
              </button>
            )}
          </div>
          <div className="rounded-md border border-border bg-card p-6 flex flex-col items-center justify-center text-center">
            <FileBarChart2 size={36} className="text-muted-foreground opacity-40 mb-4" />
            <h2 className="text-base font-semibold mb-1.5">Signal Analysis Report</h2>
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              Generates a dark-themed PDF documenting the detection algorithms, threat scenarios, scoring rubric, and technical implementation. No simulation data required.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
