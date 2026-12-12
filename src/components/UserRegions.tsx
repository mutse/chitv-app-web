import { useTranslation } from '../i18n/useTranslation'

// Coordinates in world-dots.svg. Offset nearby labels in opposite directions.
const regions = [
  { key: 'us', x: 204, y: 127, labelY: 57 },
  { key: 'tw', x: 752, y: 166, labelY: 96 },
  { key: 'hk', x: 735, y: 169, labelY: 239 },
]

export function UserRegions() {
  const { t } = useTranslation()

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 text-center">
      <h2 className="text-2xl font-bold sm:text-3xl">
        {t('regions.title').replace('{count}', String(regions.length))}
      </h2>
      <div className="relative my-6 text-primary">
        <svg viewBox="0 0 900 390" className="w-full" aria-hidden="true">
          <image href="/world-dots.svg" width="900" height="390" opacity="0.24" />
          {regions.map(({ key, x, y, labelY }) => (
            <g key={key} fill="currentColor">
              <line x1={x} y1={y} x2={x} y2={labelY} stroke="currentColor" strokeWidth="2" />
              <circle cx={x} cy={y} r="13" opacity="0.16" />
              <circle cx={x} cy={y} r="7" stroke="var(--color-bg)" strokeWidth="2" />
            </g>
          ))}
        </svg>
        {regions.map(({ key, x, labelY }) => (
          <span
            key={key}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary px-2 py-1 text-xs font-medium whitespace-nowrap text-white sm:px-3 sm:text-sm"
            style={{ left: `${x / 900 * 100}%`, top: `${labelY / 390 * 100}%` }}
          >
            {t(`regions.${key}`)}
          </span>
        ))}
      </div>
      <p className="text-sm text-text-secondary">{t('regions.source')}</p>
    </section>
  )
}
