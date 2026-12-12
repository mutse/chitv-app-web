import { useTranslation } from '../i18n/useTranslation'
import { localeTags } from '../i18n/types'
import coordinates from '../data/coordinates.json'
import codes from '../data/regions.json'

// Keep the original callouts. Additional storefronts share a legend to avoid label collisions.
const callouts: Record<string, number> = { US: 57, TW: 96, HK: 239 }
const regions = codes.map(code => {
  const [lat, lon] = coordinates[code as keyof typeof coordinates]
  return { code, x: (180 + lon) * 2.5, y: (90 - lat) * 2.5, labelY: callouts[code] }
})
const extra = regions.filter(region => !region.labelY)

export function UserRegions() {
  const { t, locale } = useTranslation()
  const names = new Intl.DisplayNames(localeTags[locale], { type: 'region' })

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 text-center">
      <h2 className="text-2xl font-bold sm:text-3xl">
        {t('regions.title').replace('{count}', String(regions.length))}
      </h2>
      <div className="relative my-6 text-primary">
        <svg viewBox="0 0 900 390" className="w-full" aria-hidden="true">
          <image href="/world-dots.svg" width="900" height="390" opacity="0.24" />
          {regions.map(({ code, x, y, labelY }) => (
            <g key={code} fill="currentColor">
              {!labelY && <title>{names.of(code)}</title>}
              {labelY && <line x1={x} y1={y} x2={x} y2={labelY} stroke="currentColor" strokeWidth="2" />}
              <circle cx={x} cy={y} r="13" opacity="0.16" />
              <circle cx={x} cy={y} r="7" stroke="var(--color-bg)" strokeWidth="2" />
            </g>
          ))}
        </svg>
        {regions.filter(region => region.labelY).map(({ code, x, labelY }) => (
          <span
            key={code}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary px-2 py-1 text-xs font-medium whitespace-nowrap text-white sm:px-3 sm:text-sm"
            style={{ left: `${x / 900 * 100}%`, top: `${labelY / 390 * 100}%` }}
          >
            {t(`regions.${code.toLowerCase()}`)}
          </span>
        ))}
      </div>
      {extra.length > 0 && (
        <ul className="mb-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-primary">
          {extra.map(({ code }) => <li key={code}>{names.of(code)}</li>)}
        </ul>
      )}
      <p className="text-sm text-text-secondary">{t('regions.source')}</p>
    </section>
  )
}
