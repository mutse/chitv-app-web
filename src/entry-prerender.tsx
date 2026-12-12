// 预渲染入口：仅在 Node SSR 环境下使用，不会打进客户端 bundle。
// 路由结构与 src/App.tsx 保持一致；页面直接 import（不用 lazy，避免 SSR 悬空）。
import { Suspense } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { Routes, Route } from 'react-router-dom'
import { I18nProvider } from './i18n/I18nProvider'
import { Layout } from './components/Layout'
import { ScrollToTop } from './components/ScrollToTop'
import { Home } from './pages/Home'
import { Features } from './pages/Features'
import { Android } from './pages/Android'
import { About } from './pages/About'
import { Help } from './pages/Help'
import { Blog } from './pages/Blog'
import { Releases } from './pages/Releases'
import { NotFound } from './pages/NotFound'
import { Privacy } from './pages/Privacy'
import { Terms } from './pages/Terms'

export function render(url: string): string {
  return renderToString(
    <I18nProvider>
      <StaticRouter location={url}>
        <ScrollToTop />
        <Suspense fallback={null}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="features" element={<Features />} />
              <Route path="android" element={<Android />} />
              <Route path="releases" element={<Releases />} />
              <Route path="android/releases" element={<Releases />} />
              <Route path="about" element={<About />} />
              <Route path="help" element={<Help />} />
              <Route path="android/help" element={<Help />} />
              <Route path="blog" element={<Blog />} />
              <Route path="android/blog" element={<Blog />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="terms" element={<Terms />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </StaticRouter>
    </I18nProvider>
  )
}
