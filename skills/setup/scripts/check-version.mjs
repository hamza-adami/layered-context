#!/usr/bin/env node
// Prints one line: up to date, a newer version with the update command, or why it could not check.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')
const plugin = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/plugin.json'), 'utf8'))
const marketplace = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/marketplace.json'), 'utf8')).name
const repo = plugin.homepage?.match(/github\.com\/([^/]+\/[^/#?]+)/)?.[1]
const url = process.env.LAYERED_CONTEXT_REMOTE_MANIFEST
  ?? (repo && `https://raw.githubusercontent.com/${repo}/main/.claude-plugin/plugin.json`)

const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)
  return false
}

try {
  if (!url) throw new Error('no GitHub homepage in plugin.json')
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const latest = (await res.json()).version
  console.log(newer(latest, plugin.version)
    ? `newer version available: ${plugin.version} -> ${latest}. Update: claude plugin update ${plugin.name}@${marketplace}, then /reload-plugins`
    : `up to date (${plugin.version})`)
} catch (e) {
  console.log(`could not check for a newer version (${e.message}); installed: ${plugin.version}`)
}
