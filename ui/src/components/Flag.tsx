// Country flags drawn as small SVGs (emoji flags don't render on Windows). Simplified shapes,
// sized 30×20; unknown countries get a neutral badge with the country code.

import type { ReactNode } from 'react'

const W = 30
const H = 20

function Svg({ code, children }: { code: string; children: ReactNode }) {
  return (
    <svg className="flag" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Flag: ${code}`}>
      {children}
      <rect width={W} height={H} fill="none" stroke="rgba(0,0,0,.15)" />
    </svg>
  )
}

const stars = (cx: number, cy: number, r: number, n: number, size: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (-90 + (360 / n) * i) * (Math.PI / 180)
    return <circle key={i} cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} r={size} fill="#fff" />
  })

export function Flag({ code }: { code: string }) {
  switch (code) {
    case 'DE':
      return <Svg code={code}><rect width={W} height={7} fill="#000" /><rect y={7} width={W} height={6} fill="#DD0000" /><rect y={13} width={W} height={7} fill="#FFCE00" /></Svg>
    case 'IN':
      return (
        <Svg code={code}>
          <rect width={W} height={7} fill="#FF9933" /><rect y={7} width={W} height={6} fill="#fff" /><rect y={13} width={W} height={7} fill="#138808" />
          <circle cx={15} cy={10} r={2.4} fill="none" stroke="#000080" strokeWidth={0.6} /><circle cx={15} cy={10} r={0.5} fill="#000080" />
        </Svg>
      )
    case 'SG':
      return (
        <Svg code={code}>
          <rect width={W} height={10} fill="#EF3340" /><rect y={10} width={W} height={10} fill="#fff" />
          <circle cx={6.5} cy={5} r={3.2} fill="#fff" /><circle cx={7.8} cy={5} r={3} fill="#EF3340" />
          {stars(11, 5, 1.8, 5, 0.45)}
        </Svg>
      )
    case 'MY':
      return (
        <Svg code={code}>
          {Array.from({ length: 14 }, (_, i) => <rect key={i} y={(H / 14) * i} width={W} height={H / 14} fill={i % 2 ? '#fff' : '#CC0001'} />)}
          <rect width={15} height={11.4} fill="#010066" />
          <circle cx={5.5} cy={5.7} r={3.6} fill="#FFCC00" /><circle cx={6.6} cy={5.7} r={3.1} fill="#010066" />
          <circle cx={10.5} cy={5.7} r={1.6} fill="#FFCC00" />
        </Svg>
      )
    case 'PH':
      return (
        <Svg code={code}>
          <rect width={W} height={10} fill="#0038A8" /><rect y={10} width={W} height={10} fill="#CE1126" />
          <polygon points={`0,0 ${H * 0.866},10 0,${H}`} fill="#fff" /><circle cx={5.5} cy={10} r={2.2} fill="#FCD116" />
        </Svg>
      )
    default:
      return <span className="flag badge" aria-label={`Country: ${code}`}>{code}</span>
  }
}
