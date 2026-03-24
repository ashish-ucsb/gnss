"use client"
import { useEffect, useRef } from "react"
import * as d3 from "d3"
import type { Satellite } from "@/lib/types"

interface Props {
  satellites: Satellite[]
  width?: number
  height?: number
}

const CONSTELLATION_COLORS: Record<string, string> = {
  GPS:     "#6366f1",
  GLONASS: "#22c55e",
  Galileo: "#f59e0b",
  BeiDou:  "#ec4899",
}

export default function ConstellationPlot({ satellites, width = 340, height = 340 }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (!svgRef.current) return
    const svg = d3.select(svgRef.current)
    svg.selectAll("*").remove()

    const cx = width  / 2
    const cy = height / 2
    const r  = Math.min(cx, cy) - 24

    const g = svg.append("g").attr("transform", `translate(${cx},${cy})`)

    // Elevation rings (90°, 60°, 30°, 0° horizon)
    const rings = [0, 30, 60, 90]
    rings.forEach(el => {
      const rr = r * (1 - el / 90)
      g.append("circle")
        .attr("r", rr)
        .attr("fill", "none")
        .attr("stroke", "hsl(240 3.7% 15.9%)")
        .attr("stroke-width", el === 0 ? 1.5 : 0.5)
        .attr("stroke-dasharray", el === 0 ? "none" : "3,3")
      if (el < 90) {
        g.append("text")
          .attr("x", 4)
          .attr("y", -rr + 10)
          .attr("fill", "hsl(240 5% 64.9%)")
          .attr("font-size", 9)
          .attr("font-family", "Geist Mono, monospace")
          .text(`${el}°`)
      }
    })

    // Cardinal direction lines
    const cardinals = [
      { label: "N", angle: 0   },
      { label: "E", angle: 90  },
      { label: "S", angle: 180 },
      { label: "W", angle: 270 },
    ]
    cardinals.forEach(({ label, angle }) => {
      const rad = (angle - 90) * Math.PI / 180
      const x1 = 0, y1 = 0
      const x2 = r * Math.cos(rad), y2 = r * Math.sin(rad)
      g.append("line")
        .attr("x1", x1).attr("y1", y1)
        .attr("x2", x2).attr("y2", y2)
        .attr("stroke", "hsl(240 3.7% 15.9%)")
        .attr("stroke-width", 0.5)
      g.append("text")
        .attr("x", (r + 14) * Math.cos(rad))
        .attr("y", (r + 14) * Math.sin(rad) + 4)
        .attr("text-anchor", "middle")
        .attr("fill", "hsl(240 5% 64.9%)")
        .attr("font-size", 10)
        .attr("font-family", "Geist, sans-serif")
        .attr("font-weight", "500")
        .text(label)
    })

    // Plot satellites
    satellites.forEach(sat => {
      const azRad  = (sat.azimuth - 90) * Math.PI / 180
      const elR    = r * (1 - sat.elevation / 90)
      const x      = elR * Math.cos(azRad)
      const y      = elR * Math.sin(azRad)
      const color  = CONSTELLATION_COLORS[sat.constellation] ?? "#888"
      const radius = sat.used ? 9 : 6
      const opacity= sat.used ? 1 : 0.45

      // Satellite circle
      g.append("circle")
        .attr("cx", x).attr("cy", y)
        .attr("r", radius)
        .attr("fill", color)
        .attr("fill-opacity", opacity)
        .attr("stroke", sat.used ? color : "none")
        .attr("stroke-width", sat.used ? 1.5 : 0)
        .attr("stroke-opacity", 0.5)

      // PRN label inside circle
      g.append("text")
        .attr("x", x).attr("y", y + 3)
        .attr("text-anchor", "middle")
        .attr("fill", "white")
        .attr("font-size", 7)
        .attr("font-family", "Geist Mono, monospace")
        .attr("font-weight", "500")
        .text(sat.prn)
    })

    // Legend
    const legendG = svg.append("g").attr("transform", `translate(8, ${height - 64})`)
    Object.entries(CONSTELLATION_COLORS).forEach(([name, color], i) => {
      legendG.append("circle").attr("cx", 6).attr("cy", i * 14 + 4).attr("r", 4).attr("fill", color)
      legendG.append("text")
        .attr("x", 14).attr("y", i * 14 + 8)
        .attr("fill", "hsl(240 5% 64.9%)")
        .attr("font-size", 9)
        .attr("font-family", "Geist Mono, monospace")
        .text(name)
    })
  }, [satellites, width, height])

  return (
    <svg ref={svgRef} width={width} height={height}
      style={{ background: "transparent" }} />
  )
}
