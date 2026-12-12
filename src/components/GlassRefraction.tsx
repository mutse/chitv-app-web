import { useEffect, useId, useRef, useState } from 'react'

// Red and green encode offsets along the inward normal of the rounded rim.
function createDisplacementMap(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return null

  const image = context.createImageData(width, height)
  const centerX = width / 2
  const centerY = height / 2
  const radius = Math.min(centerX, centerY)
  const rim = 11

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - centerX
      const dy = y + 0.5 - centerY
      const normalX = Math.sign(dx) * Math.max(Math.abs(dx) - centerX + radius, 0)
      const normalY = Math.sign(dy) * Math.max(Math.abs(dy) - centerY + radius, 0)
      const distance = Math.hypot(normalX, normalY)
      const depth = Math.max(radius - distance, 0)
      const strength = depth < rim && distance > 0 ? 120 * (1 - depth / rim) ** 2 / distance : 0
      const offset = (y * width + x) * 4

      image.data[offset] = 128 - normalX * strength
      image.data[offset + 1] = 128 - normalY * strength
      image.data[offset + 3] = 255
    }
  }

  context.putImageData(image, 0, 0)
  return canvas.toDataURL()
}

export function GlassRefraction() {
  const id = useId()
  const surface = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<string | null>(null)

  useEffect(() => {
    const element = surface.current
    // SVG backdrop displacement needs Chromium's compositor. Other engines use the CSS blur.
    if (!element || !/(?:Chrome|Chromium)\//.test(navigator.userAgent) || !window.ResizeObserver) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width >= 1 && height >= 1) {
        setMap(createDisplacementMap(Math.round(width), Math.round(height)))
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={surface}
      className="glass-nav-surface"
      style={map ? { backdropFilter: `url("#${id}") blur(2px) saturate(1.35)` } : undefined}
      aria-hidden="true"
    >
      {map && (
        <svg className="absolute" width="0" height="0">
          <defs>
            <filter id={id} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
              <feImage href={map} preserveAspectRatio="none" result="rim" />
              <feDisplacementMap in="SourceGraphic" in2="rim" scale="23" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>
      )}
    </div>
  )
}
