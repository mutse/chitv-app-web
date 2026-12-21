// 预渲染：在 vite build 产物 dist/index.html 的基础上，为每个路由生成含真实
// 内容的静态 HTML（dist/<route>/index.html），供搜索引擎与 AI 爬虫直接读取。
// 运行前需要：1) vite build 已生成 dist/；2) vite build --ssr 已生成 dist-ssr/。
// 用法：node scripts/prerender.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')

// I18nProvider 的 detectLocale 会读 localStorage / navigator，Node 下强制中文。
// 注意：Node 24 自带只读 navigator（language 为 en-US），??= 与直接赋值都覆盖不了，
// 必须用 Object.defineProperty，否则 detectLocale 读到英文、正文预渲染成英文，
// 与中文 head 错配（2026-11-28 实测：线上 HTML lang=zh-CN、标题中文，但 H1 与正文全是英文）。
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
Object.defineProperty(globalThis, 'navigator', {
  value: { language: 'zh-CN' },
  writable: true,
  configurable: true,
})

const { render } = await import(join(root, 'dist-ssr', 'entry-prerender.js'))

const SITE = 'https://chitv.fit'
const template = readFileSync(join(dist, 'index.html'), 'utf8')

// JSON-LD SoftwareApplication 描述：模板是 SwiftUI 通用版，Android 页须用 Flutter 版，
// 否则结构化数据与页面内容不符（AI / 搜索引擎读到错误的 Android 技术栈）。
const ANDROID_JSONLD_DESC = '基于 Flutter 构建的 Android 视频流媒体应用，支持多源聚合搜索、豆瓣推荐、HLS 播放、直播 M3U/XMLTV 等功能。'

// 从 src/locale/zh.ts 解析中文 meta 文案，与客户端 PageMeta 共用同一数据源
const zhSrc = readFileSync(join(root, 'src/locale/zh.ts'), 'utf8')
const zhDict = Object.fromEntries(
  [...zhSrc.matchAll(/^  '([\w.]+)': '((?:[^'\\]|\\.)*)',?$/gm)].map((m) => [m[1], m[2]])
)

const routes = {
  '/': { file: 'index.html', titleKey: 'meta.home.title', descKey: 'meta.home.desc' },
  '/features': { file: 'features/index.html', titleKey: 'meta.features.title', descKey: 'meta.features.desc' },
  '/android': { file: 'android/index.html', titleKey: 'meta.android.title', descKey: 'meta.android.desc' },
  '/releases': { file: 'releases/index.html', titleKey: 'releases.title.apple', descKey: 'releases.description.apple' },
  '/android/releases': { file: 'android/releases/index.html', titleKey: 'releases.title.android', descKey: 'releases.description.android' },
  '/about': { file: 'about/index.html', titleKey: 'meta.about.title', descKey: 'meta.about.desc' },
  '/help': { file: 'help/index.html', titleKey: 'meta.help.title.apple', descKey: 'meta.help.desc' },
  '/android/help': { file: 'android/help/index.html', titleKey: 'meta.help.title.android', descKey: 'meta.help.desc' },
  '/blog': { file: 'blog/index.html', titleKey: 'meta.blog.title.apple', descKey: 'meta.blog.desc' },
  '/android/blog': { file: 'android/blog/index.html', titleKey: 'meta.blog.title.android', descKey: 'meta.blog.desc' },
  '/privacy': { file: 'privacy/index.html', titleKey: 'meta.privacy.title', descKey: 'meta.privacy.desc' },
  '/terms': { file: 'terms/index.html', titleKey: 'meta.terms.title', descKey: 'meta.terms.desc' },
  // 404 页：Cloudflare Pages 对未知路径以 404 状态 serve dist/404.html（noindex，不被收录）
  '/404': { file: '404.html', titleKey: 'meta.notfound.title', descKey: 'meta.notfound.desc', noindex: true },
}

for (const [url, { file, titleKey, descKey, noindex }] of Object.entries(routes)) {
  const title = zhDict[titleKey]
  const desc = zhDict[descKey]
  if (!title || !desc) throw new Error(`zh.ts 缺少 ${titleKey} / ${descKey}`)
  const appHtml = render(url)
  if (appHtml.length < 500) throw new Error(`预渲染 ${url} 内容过短，可能渲染失败`)
  // canonical / OG / hreflang 统一用 trailing slash（与线上实际 URL 一致）
  const pageUrl = SITE + (url === '/' ? '/' : `${url}/`)
  // hreflang：单 URL 多语（客户端切换），语言标签均指向本页，x-default 兜底；noindex 页跳过
  const hreflang = noindex
    ? ''
    : ['zh-CN', 'zh-TW', 'en', 'ja', 'fr', 'nl', 'de', 'x-default']
        .map((l) => `<link rel="alternate" hreflang="${l}" href="${pageUrl}" />`)
        .join('\n  ')
  let html = template
    .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-prerender-locale="zh">')
    .replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`)
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta name="description" content=").*?(" \/>)/, `$1${desc}$2`)
    .replace(/(<meta property="og:title" content=").*?(" \/>)/, `$1${title}$2`)
    .replace(/(<meta property="og:description" content=").*?(" \/>)/, `$1${desc}$2`)
    .replace(/(<meta property="og:url" content=").*?(" \/>)/, `$1${pageUrl}$2`)
    .replace(/(<link rel="canonical" href=").*?(" \/>)/, noindex ? `$1${pageUrl}$2` : `$1${pageUrl}$2\n  ${hreflang}`)
    .replace(/(<meta name="twitter:title" content=").*?(" \/>)/, `$1${title}$2`)
    .replace(/(<meta name="twitter:description" content=").*?(" \/>)/, `$1${desc}$2`)
  // JSON-LD SoftwareApplication：url 按页面区分；Android 页描述换 Flutter 版
  html = html.replace(
    /("url":\s*")https:\/\/chitv\.fit\/(",\s*\n\s*"author")/,
    `$1${pageUrl}$2`
  )
  if (url === '/android' || url.startsWith('/android/')) {
    html = html
      .replace(
        /("description":\s*")[^"]*(",\s*\n\s*"inLanguage")/,
        `$1${ANDROID_JSONLD_DESC}$2`
      )
      .replace(
        /("(?:downloadUrl|installUrl)":\s*")[^"]*(")/g,
        '$1https://downloads.chitv.fit/chitv-app-release.apk$2'
      )
      .replace(/("softwareVersion":\s*")[^"]*(")/, '$10.1.6$2')
  }
  if (noindex) {
    html = html.replace('</head>', '  <meta name="robots" content="noindex" />\n</head>')
  }
  // 首页与帮助页：可见 FAQ 与 FAQPage 结构化数据保持一致（Google 富摘要 / AI 引用）
  if (url === '/' || url === '/help' || url === '/android/help') {
    const faqJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [1, 2, 3, 4, 5, 6].map((n) => ({
        '@type': 'Question',
        name: zhDict[`faq.q${n}`],
        acceptedAnswer: { '@type': 'Answer', text: zhDict[`faq.a${n}`] },
      })),
    }
    for (const item of faqJsonLd.mainEntity) {
      if (!item.name || !item.acceptedAnswer.text) throw new Error(`zh.ts 缺少 faq.q/a`)
    }
    html = html.replace(
      '</head>',
      `<script type="application/ld+json">${JSON.stringify(faqJsonLd)}</script>\n</head>`
    )
  }
  const outPath = join(dist, file)
  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, html)
  console.log(`prerendered ${url} -> ${file} (${(appHtml.length / 1024).toFixed(1)}KB HTML)`)
}

// sitemap.xml：构建时生成，lastmod 取构建日期，避免手动维护过期
// （/android/blog 为空态页，不进 sitemap；404 为 noindex）
const buildDate = new Date().toISOString().slice(0, 10)
const sitemapMeta = {
  '/': ['weekly', '1.0'],
  '/features': ['monthly', '0.8'],
  '/android': ['monthly', '0.8'],
  '/about': ['monthly', '0.8'],
  '/help': ['monthly', '0.8'],
  '/android/help': ['monthly', '0.8'],
  '/blog': ['monthly', '0.8'],
}
const sitemapUrls = Object.entries(routes)
  .filter(([url, r]) => !r.noindex && url !== '/android/blog')
  .map(([url]) => {
    const loc = SITE + (url === '/' ? '/' : `${url}/`)
    const meta = sitemapMeta[url]
    const extra = meta
      ? `\n    <changefreq>${meta[0]}</changefreq>\n    <priority>${meta[1]}</priority>`
      : ''
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${buildDate}</lastmod>${extra}\n  </url>`
  })
  .join('\n')
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`
)
console.log(`sitemap.xml generated (lastmod ${buildDate})`)

// llms-full.txt：llms.txt 全文 + FAQ / 发布日志 / 博客文章全文，构建时从 zh locale 生成
const need = (key) => {
  const v = zhDict[key]
  if (!v) throw new Error(`zh.ts 缺少 ${key}`)
  return v
}
const releaseSection = (title, versions) =>
  `### ${title}\n\n` +
  versions
    .map(([ver, date, prefix, count]) =>
      `#### ${ver}（${date}）\n\n` +
      Array.from({ length: count }, (_, i) => `- ${need(`${prefix}.${i + 1}`)}`).join('\n')
    )
    .join('\n\n')
const blogKeys = [
  'intro1', 'intro2', 'h1', 'p1', 'h2', 'p2', 'p3', 'h3', 'h4',
  'step1', 'step2', 'step3', 'note1', 'note2', 'tutorial', 'disclaimer',
]
const llmsFull = [
  readFileSync(join(root, 'public/llms.txt'), 'utf8').trimEnd(),
  '',
  '## 全文附录（构建时自动生成）',
  '',
  '### 常见问题全文',
  '',
  [1, 2, 3, 4, 5, 6]
    .map((n) => `#### ${need(`faq.q${n}`)}\n\n${need(`faq.a${n}`)}`)
    .join('\n\n'),
  '',
  releaseSection('Apple 版发布日志全文', [
    ['v1.2', '2026-12-15', 'releases.apple.1215', 6],
    ['v1.1', '2026-11-28', 'releases.apple.1128', 4],
    ['v1.0', '2026-11-03', 'releases.apple.1103', 6],
  ]),
  '',
  releaseSection('Android 版发布日志全文', [
    ['v0.1.6', '2026-12-05', 'releases.android.016', 13],
    ['v0.1.5', '2026-11-05', 'releases.android.015', 4],
    ['v0.1.4', '2026-11-02', 'releases.android.014', 4],
    ['v0.1.3', '2026-11-01', 'releases.android.013', 30],
  ]),
  '',
  `### 博客文章全文：${need('blog.article.cms.title')}`,
  '',
  blogKeys.map((k) => need(`blog.article.cms.${k}`)).join('\n\n'),
  '',
].join('\n')
writeFileSync(join(dist, 'llms-full.txt'), llmsFull)
console.log(`llms-full.txt generated (${llmsFull.length} chars)`)

rmSync(join(root, 'dist-ssr'), { recursive: true, force: true })
console.log('done')
