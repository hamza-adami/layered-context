// node --test skills/setup/scripts/check-version.test.mjs
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { test } from 'node:test'

const SCRIPT = join(import.meta.dirname, 'check-version.mjs')
const INSTALLED = JSON.parse(readFileSync(join(import.meta.dirname, '../../../.claude-plugin/plugin.json'), 'utf8')).version

function run(manifestUrl) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [SCRIPT], { env: { ...process.env, LAYERED_CONTEXT_REMOTE_MANIFEST: manifestUrl } })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.on('close', (code) => done({ code, out }))
  })
}

async function serve(body, status = 200) {
  const server = createServer((_, res) => res.writeHead(status).end(body))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${server.address().port}/plugin.json`, close: () => server.close() }
}

test('reports a newer version with the update command, and nothing for the same or an older one', async () => {
  const [major, minor, patch] = INSTALLED.split('.').map(Number)
  for (const [remote, expected] of [
    [`${major}.${minor + 1}.0`, /newer version available: .* -> \d+\.\d+\.0\. Update: claude plugin update layered-context@layered-context/],
    [`${major}.${minor}.${patch + 1}`, /newer version available/],
    [INSTALLED, /^up to date/],
    ['0.0.1', /^up to date/],
  ]) {
    const s = await serve(JSON.stringify({ version: remote }))
    const r = await run(s.url)
    s.close()
    assert.equal(r.code, 0)
    assert.match(r.out, expected, remote)
  }
})

test('never fails the caller when the check cannot run', async () => {
  const s = await serve('not found', 404)
  const r = await run(s.url)
  s.close()
  assert.equal(r.code, 0)
  assert.match(r.out, /could not check for a newer version \(HTTP 404\); installed: /)
})
