# GNSS Signal Monitor & Anti-Spoofing Detector

Browser-based GPS signal quality monitor with real-time satellite constellation visualization and five independent anti-spoofing detection algorithms.

## Features

**Monitor tab**
- Real-time satellite sky plot (polar projection) — GPS, GLONASS, Galileo, BeiDou
- Per-satellite SNR bars with elevation-model color coding
- Live SNR history and satellite count charts
- NMEA 0183 GGA sentence stream display
- Five anti-spoofing detection algorithms with live threat scores

**Detection algorithms**
- SNR Consistency — elevation model correlation
- Doppler Validation — orbital mechanics cross-check
- Clock Drift Monitor — position/clock stability tracking
- Constellation Cross-Check — multi-constellation differential analysis
- AGC Monitoring — front-end saturation detection

**Threat scenarios** (adjustable intensity)
- Broadband jammer
- Sweep jammer
- GPS spoofer
- Meaconing (record & replay)

**Report tab** — dark-themed PDF with algorithm documentation, threat scenarios, scoring rubric, and standards references

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React, Tailwind CSS |
| Polar plot | D3.js v7 |
| Charts | Recharts |
| PDF | jsPDF + jsPDF-AutoTable |
| Signal engine | TypeScript — lib/nmea.ts |
| Detection | TypeScript — lib/detection.ts |
| Deploy | Vercel |

## Local development

```bash
# Option 1 — Node directly
npm install
npm run dev
# Open http://localhost:3000

# Option 2 — Docker
docker-compose up
# Open http://localhost:3001
```

## Deploy

```bash
npm i -g vercel
vercel
```

No environment variables needed. Everything runs client-side.

## References

- Humphreys et al. "Assessing the Spoofing Threat: Development of a Portable GPS Civilian Spoofer" (2008)
- Psiaki & Humphreys "GNSS Spoofing and Detection" (Proceedings of the IEEE, 2016)
- Ioannides et al. "Known Vulnerabilities of Global Navigation Satellite Systems, Status, and Potential Mitigation Techniques" (IEEE, 2016)
- NMEA 0183 Standard v4.11
- RTCA DO-316 — Minimum Operational Performance Standards for GPS
