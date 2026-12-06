import { useEffect, useRef } from 'react'
import { Engine } from '../game/engine'

export const engineRef: { current: Engine | null } = { current: null }

export default function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const e = new Engine(ref.current)
    engineRef.current = e
    ;(window as unknown as { __eng: Engine }).__eng = e
    return () => {
      e.dispose()
      engineRef.current = null
    }
  }, [])
  return <div ref={ref} className="absolute inset-0 overflow-hidden bg-slate-900" />
}
