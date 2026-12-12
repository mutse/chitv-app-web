import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from '../i18n/useTranslation'
import { GlassRefraction } from './GlassRefraction'
import { LanguageSwitcher } from './LanguageSwitcher'
import { MobileNav } from './MobileNav'
import { PlatformSwitcher } from './PlatformSwitcher'

export function Header() {
  const { t } = useTranslation()
  const location = useLocation()
  const pathname = location.pathname.replace(/\/+$/, '') || '/'
  const navLinks = [
    { to: '/', label: t('nav.home') },
    { to: '/features', label: t('nav.features') },
    { to: '/android', label: t('nav.android') },
    { to: location.pathname.startsWith('/android') ? '/android/blog' : '/blog', label: t('nav.blog') },
    { to: '/about', label: t('nav.about') },
  ].map((link) => ({ ...link, active: pathname === link.to }))

  return (
    <header className="fixed inset-x-0 top-2 z-50 px-3 sm:px-6 lg:px-8">
      <div className="relative mx-auto max-w-[76rem]">
        <GlassRefraction />
        <div className="relative flex h-14 items-center justify-between px-3 sm:px-5">
          <div className="flex items-center gap-1">
            <Link to="/" className="flex items-center gap-2 group">
              <img src="/logo.png" alt="ChiTV" className="w-8 h-8 rounded-lg transition-transform duration-300 group-hover:scale-110" />
              <span className="text-xl font-bold">ChiTV</span>
            </Link>
            <PlatformSwitcher />
          </div>

          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                aria-current={link.active ? 'page' : undefined}
                className="glass-nav-link"
              >
                {link.label}
              </Link>
            ))}
            <LanguageSwitcher />
          </nav>

          <MobileNav navLinks={navLinks} />
        </div>
      </div>
    </header>
  )
}
