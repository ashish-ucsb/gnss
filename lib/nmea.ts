/**
 * NMEA 0183 simulator — generates realistic GPS/GNSS data streams
 * Simulates multi-constellation: GPS, GLONASS, Galileo, BeiDou
 * Applies atmospheric models, multipath, and scenario-based degradation
 */

import type { Satellite, NMEAFrame, Constellation, ScenarioConfig } from "./types"

// Base constellation — realistic orbital geometry
const BASE_SATELLITES: Omit<Satellite, "snr" | "doppler" | "carrierPhase">[] = [
  // GPS (PRN 1-32)
  { prn: 3,  constellation: "GPS",     elevation: 72, azimuth: 45,  used: true  },
  { prn: 7,  constellation: "GPS",     elevation: 48, azimuth: 142, used: true  },
  { prn: 11, constellation: "GPS",     elevation: 31, azimuth: 225, used: true  },
  { prn: 17, constellation: "GPS",     elevation: 58, azimuth: 310, used: true  },
  { prn: 19, constellation: "GPS",     elevation: 22, azimuth: 78,  used: true  },
  { prn: 28, constellation: "GPS",     elevation: 15, azimuth: 195, used: false },
  // GLONASS (PRN 33-64)
  { prn: 33, constellation: "GLONASS", elevation: 61, azimuth: 108, used: true  },
  { prn: 40, constellation: "GLONASS", elevation: 39, azimuth: 271, used: true  },
  { prn: 46, constellation: "GLONASS", elevation: 19, azimuth: 330, used: false },
  // Galileo (PRN 65-96)
  { prn: 68, constellation: "Galileo", elevation: 55, azimuth: 87,  used: true  },
  { prn: 75, constellation: "Galileo", elevation: 44, azimuth: 200, used: true  },
  // BeiDou (PRN 97-128)
  { prn: 97, constellation: "BeiDou",  elevation: 66, azimuth: 155, used: true  },
  { prn: 104,constellation: "BeiDou",  elevation: 28, azimuth: 289, used: false },
]

// Expected SNR by elevation (atmospheric model)
function baseSnr(elevation: number): number {
  // Higher elevation = stronger signal (less atmosphere to traverse)
  if (elevation > 70) return 48
  if (elevation > 50) return 44
  if (elevation > 30) return 38
  if (elevation > 15) return 30
  return 22
}

// Expected Doppler by constellation and satellite motion
function baseDoppler(prn: number, t: number): number {
  // Realistic Doppler range: ±5000 Hz for LEO geometry
  // Varies slowly (satellite orbital period ~12h for GPS)
  const period = 43200000 // 12h in ms
  const phase  = (prn * 137.5) % 360 // golden-angle spread
  return 1200 * Math.sin((2 * Math.PI * t) / period + (phase * Math.PI) / 180)
}

function rng(seed: number, t: number): number {
  // Deterministic "random" — same seed+time = same value
  const x = Math.sin(seed * 127.1 + t * 0.0001) * 43758.5453
  return x - Math.floor(x)
}

export function generateFrame(t: number, config: ScenarioConfig): NMEAFrame {
  const { scenario, intensity } = config
  const sats: Satellite[] = BASE_SATELLITES.map(base => {
    const r = rng(base.prn, t)

    // Slow orbital drift
    const elDrift   = 0.5 * Math.sin(2 * Math.PI * t / 3600000 + base.prn)
    const azDrift   = 0.3 * Math.cos(2 * Math.PI * t / 3600000 + base.prn * 0.7)
    const elevation = Math.max(5, Math.min(90, base.elevation + elDrift))
    const azimuth   = (base.azimuth + azDrift + 360) % 360

    // SNR with realistic noise (~2 dB thermal noise)
    let snr = baseSnr(elevation) + (r - 0.5) * 4

    // Doppler with small noise (~1 Hz)
    let doppler = baseDoppler(base.prn, t) + (rng(base.prn + 1, t) - 0.5) * 2

    // Carrier phase (accumulates with velocity)
    const carrierPhase = (baseDoppler(base.prn, t) * t * 0.000001) % 1000

    // ── Apply scenario degradation ──────────────────────────────────
    if (scenario === "broadband") {
      // Broadband jammer raises noise floor, reducing SNR across all sats
      snr -= intensity * 25 * (0.7 + rng(base.prn, t + 1) * 0.3)
    } else if (scenario === "sweep") {
      // Sweep jammer hits different sats at different times
      const sweepPhase = (t % 5000) / 5000
      const hitWindow  = Math.abs(Math.sin(sweepPhase * Math.PI * 6 + base.prn * 0.5))
      snr -= intensity * 30 * hitWindow
    } else if (scenario === "spoofing") {
      // Spoofer artificially elevates SNR + corrupts Doppler consistency
      snr += intensity * 8 + (rng(base.prn + 99, t) - 0.5) * 3
      // Doppler no longer matches orbital mechanics
      doppler += intensity * (rng(base.prn + 77, t) - 0.5) * 800
    } else if (scenario === "meaconing") {
      // Record-and-replay: signals arrive with delay, Doppler matches but timing off
      // Subtle SNR elevation, phase corruption
      snr  += intensity * 4 + (rng(base.prn + 55, t) - 0.5) * 2
      // Carrier phase becomes inconsistent
    }

    snr = Math.max(0, Math.min(55, snr))

    return {
      ...base,
      elevation: Math.round(elevation * 10) / 10,
      azimuth:   Math.round(azimuth   * 10) / 10,
      snr:       Math.round(snr       * 10) / 10,
      doppler:   Math.round(doppler   * 10) / 10,
      carrierPhase: Math.round(carrierPhase * 1000) / 1000,
      used:      base.used && snr > 15,
    }
  })

  // Compute DOP from used satellite geometry
  const used      = sats.filter(s => s.used)
  const hdop      = used.length >= 4 ? Math.max(0.8, 2.5 - used.length * 0.1) + (rng(99, t) - 0.5) * 0.2 : 99
  const pdop      = hdop * 1.4

  // Position with small walk
  const lat       = 33.8830 + Math.sin(t / 300000) * 0.00005
  const lon       = -117.8830 + Math.cos(t / 300000) * 0.00005
  const alt       = 45 + Math.sin(t / 60000) * 2

  return {
    timestamp:  t,
    satellites: sats,
    hdop:       Math.round(hdop  * 100) / 100,
    pdop:       Math.round(pdop  * 100) / 100,
    fixType:    used.length >= 4 ? (used.length >= 6 ? 3 : 1) : 0,
    latitude:   Math.round(lat * 1e6) / 1e6,
    longitude:  Math.round(lon * 1e6) / 1e6,
    altitude:   Math.round(alt * 10) / 10,
    speed:      0.1,
    course:     270,
  }
}

// Format as NMEA GSV / GGA sentences (for display / logging)
export function toNmeaGGA(frame: NMEAFrame): string {
  const d   = new Date(frame.timestamp)
  const hms = `${String(d.getUTCHours()).padStart(2,"0")}${String(d.getUTCMinutes()).padStart(2,"0")}${String(d.getUTCSeconds()).padStart(2,"0")}.00`
  const lat = Math.abs(frame.latitude)
  const latD = Math.floor(lat)
  const latM = (lat - latD) * 60
  const lon = Math.abs(frame.longitude)
  const lonD = Math.floor(lon)
  const lonM = (lon - lonD) * 60
  const used = frame.satellites.filter(s => s.used).length
  const body = `GPGGA,${hms},${String(latD).padStart(2,"0")}${latM.toFixed(4)},${frame.latitude >= 0 ? "N" : "S"},${String(lonD).padStart(3,"0")}${lonM.toFixed(4)},${frame.longitude >= 0 ? "E" : "W"},${frame.fixType},${String(used).padStart(2,"0")},${frame.hdop.toFixed(1)},${frame.altitude.toFixed(1)},M,0.0,M,,`
  // Compute checksum
  let cs = 0
  for (const c of body) cs ^= c.charCodeAt(0)
  return `$${body}*${cs.toString(16).toUpperCase().padStart(2,"0")}`
}
