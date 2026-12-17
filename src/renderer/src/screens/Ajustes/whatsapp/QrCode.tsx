import { useMemo } from 'react'
import { encode } from 'uqr'

/** The pairing code drawn as one SVG path, dark on white, with the quiet border scanners need. */
export function QrCode({ value, size = 232 }: { value: string; size?: number }) {
  const { path, n } = useMemo(() => {
    const qr = encode(value, { ecc: 'L', border: 2 })
    let d = ''
    qr.data.forEach((row, y) => row.forEach((on, x) => on && (d += `M${x} ${y}h1v1h-1z`)))
    return { path: d, n: qr.size }
  }, [value])
  return (
    <svg className="wa-qr__code" width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label="Código para conectar o WhatsApp">
      <rect className="wa-qr__bg" width={n} height={n} />
      <path className="wa-qr__dots" d={path} />
    </svg>
  )
}
