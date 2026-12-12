import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, verify } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { parseReport, sync } from './sync-regions.mjs'

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const env = {
  ASC_KEY_ID: 'test-key', ASC_ISSUER_ID: 'issuer', ASC_VENDOR_NUMBER: '123',
  ASC_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  REPORT_DAYS: '2',
}
const report = Buffer.from([
  '\uFEFFCountry Code\tUnits\tApple Identifier\tProduct Type Identifier',
  'JP\t1\t6823914003\t1F',
  'JP\t3\t6823914003\t1T',
  'US\t1\t6823914003\t1',
  'GB\t2\t111\t1',
  'FR\t-1\t6823914003\t1',
  'GB\t1\t6823914003\t3F',
  'DE\t1\t6823914003\t7',
  'NL\t1\t6823914003\tIA1',
].join('\r\n'))

test('only positive ChiTV downloads, with or without gzip', () => {
  for (const bytes of [report, gzipSync(report)]) {
    assert.deepEqual([...parseReport(bytes)], ['JP', 'US'])
  }
  assert.throws(() => parseReport(Buffer.from('invalid')), /columns/)
})

test('signed requests cross year boundaries and merge distinct storefronts', async () => {
  const dates = []
  const result = await sync(['US', 'TW', 'HK'], env, async (url, options) => {
    dates.push(url.searchParams.get('filter[reportDate]'))
    assert.equal(url.searchParams.get('filter[vendorNumber]'), '123')
    const [header, payload, sig] = options.headers.Authorization.slice(7).split('.')
    assert.equal(JSON.parse(Buffer.from(payload, 'base64url')).iss, 'issuer')
    assert.ok(verify('sha256', Buffer.from(header + '.' + payload),
      { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')))
    return dates.length === 1 ? new Response(null, { status: 404 }) : new Response(gzipSync(report))
  }, new Date('2026-01-02T16:00:00Z'))
  assert.deepEqual(dates, ['2026-01-01', '2025-12-31'])
  assert.deepEqual(result, ['US', 'TW', 'HK', 'JP'])
})

test('missing secrets, empty windows and authentication failures cannot replace the snapshot', async () => {
  await assert.rejects(sync([], {}), /Missing secret/)
  await assert.rejects(sync([], env, async () => new Response(null, { status: 404 })), /No Apple reports/)
  const previous = ['TW']
  const responses = [new Response(report), new Response(null, { status: 401 })]
  await assert.rejects(sync(previous, env, async () => responses.shift()), /401/)
  assert.deepEqual(previous, ['TW'])
})
