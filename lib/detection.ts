/**
 * Anti-Spoofing Detection Algorithms
 * Five independent methods — each returns a DetectionResult.
 * All run client-side in TypeScript, no external dependencies.
 *
 * References:
 *  - Humphreys et al. "Assessing the Spoofing Threat" (2008)
 *  - Ioannides et al. "Known Vulnerabilities of GNSS Signals" (2016)
 *  - Psiaki & Humphreys "GNSS Spoofing and Detection" (2016)
 */

import type { NMEAFrame, DetectionResult, AlertSeverity } from "./types"

// ── Helpers ────────────────────────────────────────────────────────────────

function severity(score: number): AlertSeverity {
  if (score > 0.7) return "critical"
  if (score > 0.35) return "warning"
  return "nominal"
}

function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

function stddev(arr: number[]): number {
  const m = mean(arr)
  return Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length)
}

// Expected SNR by elevation (simple atmospheric model)
function expectedSnr(elevation: number): number {
  if (elevation > 70) return 48
  if (elevation > 50) return 44
  if (elevation > 30) return 38
  if (elevation > 15) return 30
  return 22
}

// ── Algorithm 1: SNR Consistency Check ────────────────────────────────────
// A spoofer transmits from one antenna → all signals arrive with similar SNR
// regardless of satellite elevation. Real signals follow an elevation model.
// Detect by correlating elevation vs SNR — low correlation = suspicious.
export function snrConsistencyCheck(frame: NMEAFrame): DetectionResult {
  const sats = frame.satellites.filter(s => s.elevation > 10)
  if (sats.length < 4) {
    return {
      algorithm: "SNR_Consistency", severity: "nominal", score: 0,
      message: "Insufficient satellites for SNR consistency check",
      detail: `Need ≥4 satellites, have ${sats.length}`,
      timestamp: frame.timestamp,
    }
  }

  // Check each satellite's SNR deviation from expected elevation model
  const deviations = sats.map(s => Math.abs(s.snr - expectedSnr(s.elevation)))
  const avgDev      = mean(deviations)
  const maxDev      = Math.max(...deviations)

  // High average deviation → signals don't follow elevation model → spoofing
  // Real noise floor: ~2-4 dB. Spoofer: 6-15 dB uniform deviation.
  const score = Math.min(1, avgDev / 12)

  // Also check: if all SNRs are suspiciously similar (low std dev) despite different elevations
  const snrStd = stddev(sats.map(s => s.snr))
  const elevStd = stddev(sats.map(s => s.elevation))
  // Low SNR variance with high elevation variance = spoofing signature
  const uniformityScore = elevStd > 15 && snrStd < 3 ? 0.8 : 0

  const finalScore = Math.max(score, uniformityScore)

  return {
    algorithm: "SNR_Consistency",
    severity: severity(finalScore),
    score: Math.round(finalScore * 1000) / 1000,
    message: finalScore > 0.7
      ? "SNR pattern inconsistent with elevation model — likely spoofing"
      : finalScore > 0.35
      ? "SNR deviation elevated — possible RF interference"
      : "SNR consistent with elevation model",
    detail: `Avg deviation: ${avgDev.toFixed(1)} dB | Max: ${maxDev.toFixed(1)} dB | SNR σ: ${snrStd.toFixed(1)} dB`,
    timestamp: frame.timestamp,
  }
}

// ── Algorithm 2: Doppler Validation ───────────────────────────────────────
// Doppler shift is physically determined by satellite + receiver velocity.
// A spoofer generating fake signals introduces Doppler inconsistencies.
// Check: Doppler values should span expected range and vary by satellite geometry.
export function dopplerValidation(frames: NMEAFrame[]): DetectionResult {
  if (frames.length < 3) {
    return {
      algorithm: "Doppler_Validation", severity: "nominal", score: 0,
      message: "Insufficient history for Doppler validation",
      detail: "Accumulating data...",
      timestamp: frames[frames.length - 1]?.timestamp ?? Date.now(),
    }
  }

  const latest   = frames[frames.length - 1]
  const previous = frames[frames.length - 2]
  const sats     = latest.satellites.filter(s => s.used)

  // Check 1: Doppler rate of change (should be smooth)
  const dopplerJumps: number[] = []
  for (const sat of sats) {
    const prev = previous.satellites.find(p => p.prn === sat.prn)
    if (prev) {
      const dt = (latest.timestamp - previous.timestamp) / 1000 // seconds
      const rate = Math.abs((sat.doppler - prev.doppler) / dt)
      // Max physical Doppler rate for GPS: ~1 Hz/s
      if (rate > 5) dopplerJumps.push(rate)
    }
  }

  // Check 2: Doppler spread (spoofed signals have abnormally narrow spread)
  const dopplers   = sats.map(s => s.doppler)
  const dopplerSpread = Math.max(...dopplers) - Math.min(...dopplers)
  // Real constellation: spread typically 1000-4000 Hz
  const spreadScore = dopplerSpread < 200 && sats.length > 4 ? 0.75 : 0

  const jumpScore = dopplerJumps.length > 0 ? Math.min(1, dopplerJumps.length / 3) : 0
  const finalScore = Math.max(spreadScore, jumpScore)

  return {
    algorithm: "Doppler_Validation",
    severity: severity(finalScore),
    score: Math.round(finalScore * 1000) / 1000,
    message: finalScore > 0.7
      ? "Doppler signatures inconsistent with orbital mechanics"
      : finalScore > 0.35
      ? "Doppler anomaly detected — investigate"
      : "Doppler validates against orbital model",
    detail: `Spread: ${dopplerSpread.toFixed(0)} Hz | Anomalous rates: ${dopplerJumps.length} | Max rate: ${dopplerJumps.length ? Math.max(...dopplerJumps).toFixed(1) : 0} Hz/s`,
    timestamp: latest.timestamp,
  }
}

// ── Algorithm 3: Clock Drift Monitor ──────────────────────────────────────
// Receiver clock error should drift slowly and smoothly.
// Spoofing causes abrupt clock jumps as the receiver locks onto fake signals.
// Proxy: track HDOP and position variance as indirect clock quality indicators.
export function clockDriftMonitor(frames: NMEAFrame[]): DetectionResult {
  if (frames.length < 5) {
    return {
      algorithm: "Clock_Drift", severity: "nominal", score: 0,
      message: "Building clock drift baseline...",
      detail: `${frames.length}/5 frames collected`,
      timestamp: frames[frames.length - 1]?.timestamp ?? Date.now(),
    }
  }

  const recent = frames.slice(-8)
  // Use altitude variance as proxy (clock error manifests in vertical channel)
  const altitudes = recent.map(f => f.altitude)
  const altStd    = stddev(altitudes)
  // Normal: <0.5m variation over 8 frames at static receiver
  // Spoofing jump: often 5-50m

  const hdops     = recent.map(f => f.hdop)
  const hdopJumps = hdops.slice(1).map((h, i) => Math.abs(h - hdops[i]))
  const maxHdopJump = Math.max(...hdopJumps)

  // Score based on altitude instability
  const altScore  = Math.min(1, altStd / 5)
  const hdopScore = Math.min(1, maxHdopJump / 2)
  const finalScore = Math.max(altScore, hdopScore * 0.5)

  return {
    algorithm: "Clock_Drift",
    severity: severity(finalScore),
    score: Math.round(finalScore * 1000) / 1000,
    message: finalScore > 0.7
      ? "Clock/position instability indicates signal manipulation"
      : finalScore > 0.35
      ? "Elevated position variance — possible multipath or spoofing"
      : "Clock and position stable",
    detail: `Alt σ: ${altStd.toFixed(2)} m | HDOP max jump: ${maxHdopJump.toFixed(2)} | HDOP: ${hdops[hdops.length-1].toFixed(2)}`,
    timestamp: recent[recent.length - 1].timestamp,
  }
}

// ── Algorithm 4: Constellation Cross-Check ────────────────────────────────
// A single-frequency spoofer usually targets one constellation (GPS L1).
// Cross-checking GPS vs GLONASS vs Galileo derived positions detects this.
// Detect: if one constellation's satellites suddenly lose SNR while others hold.
export function constellationCrossCheck(frame: NMEAFrame): DetectionResult {
  const byConstellation = ["GPS", "GLONASS", "Galileo", "BeiDou"].map(c => {
    const sats = frame.satellites.filter(s => s.constellation === c && s.elevation > 15)
    return {
      name: c,
      count: sats.length,
      avgSnr: sats.length ? mean(sats.map(s => s.snr)) : null,
      usedCount: sats.filter(s => s.used).length,
    }
  }).filter(c => c.count > 0 && c.avgSnr !== null)

  if (byConstellation.length < 2) {
    return {
      algorithm: "Constellation_Cross_Check", severity: "nominal", score: 0,
      message: "Single constellation — cross-check unavailable",
      detail: "Multi-constellation receiver required for this check",
      timestamp: frame.timestamp,
    }
  }

  const snrs      = byConstellation.map(c => c.avgSnr as number)
  const snrSpread = Math.max(...snrs) - Math.min(...snrs)
  // If one constellation is 10+ dB below others → targeted interference
  const score     = Math.min(1, snrSpread / 20)

  const worst = byConstellation.reduce((a, b) =>
    (a.avgSnr as number) < (b.avgSnr as number) ? a : b)
  const best  = byConstellation.reduce((a, b) =>
    (a.avgSnr as number) > (b.avgSnr as number) ? a : b)

  return {
    algorithm: "Constellation_Cross_Check",
    severity: severity(score),
    score: Math.round(score * 1000) / 1000,
    message: score > 0.7
      ? `${worst.name} ${((worst.avgSnr ?? 0) - (best.avgSnr ?? 0)).toFixed(1)} dB below ${best.name} — targeted interference`
      : score > 0.35
      ? "Constellation SNR imbalance detected"
      : "All constellations consistent",
    detail: byConstellation.map(c => `${c.name}: ${(c.avgSnr ?? 0).toFixed(1)} dBHz (${c.usedCount}/${c.count})`).join(" | "),
    timestamp: frame.timestamp,
  }
}

// ── Algorithm 5: AGC (Automatic Gain Control) Monitoring ─────────────────
// A real GPS receiver's AGC adjusts to maintain constant noise floor.
// A strong jammer or spoofer causes receiver front-end saturation.
// Proxy: detect when total satellite count drops suddenly (front-end overload).
export function agcMonitor(frames: NMEAFrame[]): DetectionResult {
  if (frames.length < 4) {
    return {
      algorithm: "AGC_Monitoring", severity: "nominal", score: 0,
      message: "Building AGC baseline...",
      detail: `${frames.length}/4 frames collected`,
      timestamp: frames[frames.length - 1]?.timestamp ?? Date.now(),
    }
  }

  const recent       = frames.slice(-6)
  const usedCounts   = recent.map(f => f.satellites.filter(s => s.used).length)
  const avgSnrs      = recent.map(f => {
    const used = f.satellites.filter(s => s.used)
    return used.length ? mean(used.map(s => s.snr)) : 0
  })

  // Detect sudden drop in tracked satellites
  const maxUsed   = Math.max(...usedCounts)
  const minUsed   = Math.min(...usedCounts)
  const satDrop   = maxUsed > 0 ? (maxUsed - minUsed) / maxUsed : 0

  // Detect SNR floor change (broadband jamming raises or lowers noise floor uniformly)
  const snrVariance = stddev(avgSnrs)
  // Normal: <1 dB variation in average SNR over 6 frames
  // Jammer: 3-15 dB swing

  const finalScore = Math.max(Math.min(1, satDrop * 1.5), Math.min(1, snrVariance / 8))

  const latest = frames[frames.length - 1]

  return {
    algorithm: "AGC_Monitoring",
    severity: severity(finalScore),
    score: Math.round(finalScore * 1000) / 1000,
    message: finalScore > 0.7
      ? "AGC overload signature — possible broadband jamming or strong spoofer"
      : finalScore > 0.35
      ? "AGC instability — RF environment degraded"
      : "AGC nominal — clean signal environment",
    detail: `Tracked: ${usedCounts[usedCounts.length-1]} sats | Drop: ${(satDrop*100).toFixed(0)}% | SNR σ: ${snrVariance.toFixed(1)} dB`,
    timestamp: latest.timestamp,
  }
}

// ── Run all algorithms ─────────────────────────────────────────────────────
export function runAllDetectors(frames: NMEAFrame[]): DetectionResult[] {
  if (frames.length === 0) return []
  const latest = frames[frames.length - 1]
  return [
    snrConsistencyCheck(latest),
    dopplerValidation(frames),
    clockDriftMonitor(frames),
    constellationCrossCheck(latest),
    agcMonitor(frames),
  ]
}
