// GPS satellite vehicle numbers: GPS=1-32, GLONASS=33-64, Galileo=65-96, BeiDou=97-128
export type Constellation = "GPS" | "GLONASS" | "Galileo" | "BeiDou"

export interface Satellite {
  prn: number              // Pseudo-Random Noise code (satellite ID)
  constellation: Constellation
  elevation: number        // degrees above horizon (0-90)
  azimuth: number          // degrees clockwise from north (0-360)
  snr: number              // Signal-to-Noise Ratio dB-Hz (0-55 typical)
  used: boolean            // contributing to position fix
  doppler: number          // Hz — velocity-dependent frequency shift
  carrierPhase: number     // cycles — for anti-spoofing checks
}

export interface NMEAFrame {
  timestamp: number        // Unix ms
  satellites: Satellite[]
  hdop: number             // Horizontal Dilution of Precision
  pdop: number             // Position DOP
  fixType: 0 | 1 | 2 | 3  // 0=none, 1=GPS, 2=DGPS, 3=PPS
  latitude: number
  longitude: number
  altitude: number         // metres MSL
  speed: number            // knots
  course: number           // degrees true
}

// ── Anti-spoofing detection results ──────────────────────────────────────

export type SpoofingAlgorithm =
  | "SNR_Consistency"
  | "Doppler_Validation"
  | "Clock_Drift"
  | "Constellation_Cross_Check"
  | "AGC_Monitoring"

export type AlertSeverity = "nominal" | "warning" | "critical"

export interface DetectionResult {
  algorithm: SpoofingAlgorithm
  severity: AlertSeverity
  score: number            // 0.0–1.0  (0=clean, 1=definite spoof)
  message: string
  detail: string
  timestamp: number
}

export interface SystemStatus {
  overallSeverity: AlertSeverity
  activeSatellites: number
  constellations: Constellation[]
  signalEnvironment: "clean" | "degraded" | "jammed" | "spoofed"
  detectionResults: DetectionResult[]
  snrHistory: { timestamp: number; avgSnr: number }[]
  frames: NMEAFrame[]
}

// ── Jamming scenario ──────────────────────────────────────────────────────

export type JammingScenario = "none" | "broadband" | "sweep" | "spoofing" | "meaconing"

export interface ScenarioConfig {
  scenario: JammingScenario
  intensity: number        // 0.0–1.0
}
