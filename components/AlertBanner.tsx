import { AlertTriangle, AlertCircle, CheckCircle, X } from "lucide-react"
import type { DetectionResult } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function AlertBanner({ result, onDismiss }: { result: DetectionResult; onDismiss?: () => void }) {
  const s = result.severity
  return (
    <div className={cn(
      "flex items-start gap-3 rounded-md border px-3 py-2.5 text-sm animate-slide-in",
      s === "critical" && "border-destructive/40 bg-destructive/5 text-destructive",
      s === "warning"  && "border-yellow-500/40 bg-yellow-950/30 text-yellow-400",
      s === "nominal"  && "border-green-700/30 bg-green-950/20 text-green-400",
    )}>
      {s === "critical" && <AlertCircle   size={14} className="mt-0.5 flex-shrink-0" />}
      {s === "warning"  && <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />}
      {s === "nominal"  && <CheckCircle   size={14} className="mt-0.5 flex-shrink-0" />}
      <div className="flex-1 min-w-0">
        <p className="mono text-xs font-semibold uppercase tracking-wider mb-0.5">
          {result.algorithm.replace(/_/g, " ")} — {result.severity}
        </p>
        <p className="text-xs opacity-90">{result.message}</p>
        <p className="mono text-xs opacity-60 mt-0.5">{result.detail}</p>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="opacity-50 hover:opacity-100 transition-opacity flex-shrink-0 mt-0.5">
          <X size={12} />
        </button>
      )}
    </div>
  )
}
