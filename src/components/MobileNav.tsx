import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useTranslation } from '../i18n/useTranslation'
import { LanguageSwitcher } from './LanguageSwitcher'

interface MobileNavProps {
  navLinks: { to: string; label: string; active: boolean }[]
}

export function MobileNav({ navLinks }: MobileNavProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open ])

  return (
    <div className="md:hidden">
      <button
        onClick={() => setOpen(!open)}
        className="glass-control glass-pill grid size-10 place-items-center text-primary"
        aria-label={t('a11y.toggleMenu')}
        aria-expanded={open}
      >
        {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {open && (
        <div className="glass-menu absolute inset-x-0 top-full mt-2">
          <div className="px-4 py-4 space-y-3">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                aria-current={link.active ? 'page' : undefined}
                className="glass-nav-link block"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-black/10">
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
