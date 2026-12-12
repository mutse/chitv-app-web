import { sign } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import coordinates from '../src/data/coordinates.json' with { type: 'json' }

const appId = '6823914003'
const downloads = new Set(['1', '1F', '1T', 'F1'])
const snapshot = new URL('../src/data/regions.json', import.meta.url)

export function token(env) {
  const now = Math.floor(Date.now() / 1000)
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const header = encode({ alg: 'ES256', kid: env.ASC_KEY_ID, typ: 'JWT' })
  const payload = encode({ iss: env.ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })
  const body = header + '.' + payload
  const signature = sign('sha256', Buffer.from(body), {
    key: env.ASC_PRIVATE_KEY.replaceAll('\\n', '\n').trim(),
    dsaEncoding: 'ieee-p1363',
  })
  return body + '.' + signature.toString('base64url')
}

export function parseReport(bytes) {
  const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes
  const [header, ...rows] = text.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/)
  const columns = header.split('\t')
  const indices = ['Apple Identifier', 'Product Type Identifier', 'Units', 'Country Code']
    .map(name => columns.indexOf(name))
  if (indices.includes(-1)) throw new Error('Unexpected Apple report columns')
  const regions = new Set()
  for (const row of rows) {
    if (!row.trim()) continue
    const fields = row.split('\t')
    const [id, type, units, country] = indices.map(i => fields[i]?.trim())
    if (id !== appId || !downloads.has(type) || !(Number(units) > 0)) continue
    const code = country?.toUpperCase()
    if (!Object.hasOwn(coordinates, code)) throw new Error('Missing coordinates for Apple region ' + code)
    regions.add(code)
  }
  return regions
}

export async function sync(previous, env, request = fetch, today = new Date()) {
  for (const name of ['ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_PRIVATE_KEY', 'ASC_VENDOR_NUMBER']) {
    if (!env[name]?.trim()) throw new Error('Missing secret ' + name)
  }
  const days = Number(env.REPORT_DAYS || 7)
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error('Invalid REPORT_DAYS')
  const regions = new Set(previous)
  let reports = 0
  for (let i = 1; i <= days; i++) {
    const date = new Date(today.getTime() - i * 86400000).toISOString().slice(0, 10)
    const url = new URL('https://api.appstoreconnect.apple.com/v1/salesReports')
    const filters = { frequency: 'DAILY', reportDate: date, reportType: 'SALES',
      reportSubType: 'SUMMARY', version: '1_0', vendorNumber: env.ASC_VENDOR_NUMBER }
    for (const [key, value] of Object.entries(filters)) url.searchParams.set('filter[' + key + ']', value)
    const response = await request(url, {
      headers: { Authorization: 'Bearer ' + token(env), Accept: 'application/a-gzip' },
      signal: AbortSignal.timeout(30000),
      redirect: 'error',
    })
    // Apple may have no sales for a date, or the latest report may still be pending.
    if (response.status === 404) continue
    if (response.status === 400 && /no sales|no data|not available yet/i.test(await response.text())) continue
    if (!response.ok) throw new Error('Apple sales report ' + date + ' HTTP ' + response.status)
    for (const code of parseReport(Buffer.from(await response.arrayBuffer()))) regions.add(code)
    reports++
  }
  if (!reports) throw new Error('No Apple reports available. Keeping existing regions.')
  return [...regions]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const previous = JSON.parse(await readFile(snapshot, 'utf8'))
  const regions = await sync(previous, process.env)
  if (regions.length !== previous.length) await writeFile(snapshot, JSON.stringify(regions) + '\n')
  console.log('ChiTV regions: ' + regions.length)
}
