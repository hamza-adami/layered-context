#!/usr/bin/env node
// node install.mjs [--project <dir>] [--hooks nudge,commit-check,tests] [--rules comments,verify-claims] [--skills pr-review,pr-comments,run-app,commit] [--no-attribution]
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const SKILL = resolve(import.meta.dirname, '..')
const TEMPLATES = join(SKILL, 'templates')
const VERSION = JSON.parse(readFileSync(join(SKILL, '../../.claude-plugin/plugin.json'), 'utf8')).version
const MODULES = ['nudge', 'commit-check', 'tests']
const SKILLS = ['pr-review', 'pr-comments', 'run-app', 'commit']
const RULES = readdirSync(join(TEMPLATES, 'rules')).map((f) => f.replace(/\.md$/, ''))

const fail = (msg) => {
  console.error(msg)
  process.exit(1)
}

const { values } = parseArgs({
  options: {
    project: { type: 'string', default: process.cwd() },
    hooks: { type: 'string', default: '' },
    rules: { type: 'string', default: '' },
    skills: { type: 'string', default: '' },
    'no-attribution': { type: 'boolean', default: false },
  },
})
const project = resolve(values.project)
const claude = join(project, '.claude')
const manifestPath = join(claude, 'layered-context.json')
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null
const was = previous?.version ?? (existsSync(join(claude, 'skills/context-maintenance')) ? '0.1.0 (no record)' : 'none')
const settingsPath = join(claude, 'settings.json')
let settings = {}
if (existsSync(settingsPath)) {
  try {
    settings = JSON.parse(readFileSync(settingsPath, 'utf8'))
  } catch (e) {
    fail(`.claude/settings.json is not valid JSON, nothing changed: ${e.message}`)
  }
}

const list = (recorded, given) => [...new Set([...(recorded ?? []), ...given.split(',').map((s) => s.trim()).filter(Boolean)])]
const handlers = Object.values(settings.hooks ?? {}).flat().flatMap((g) => g.hooks ?? [])
const detected = previous ? [] : [
  existsSync(join(claude, 'hooks/post-edit.mjs')) && 'nudge',
  handlers.some((h) => h.type === 'agent' && /git commit/.test(h.if ?? '')) && 'commit-check',
  existsSync(join(claude, 'hooks/turn-checks.mjs')) && 'tests',
].filter(Boolean)
const hooks = list([...(previous?.hooks ?? []), ...detected], values.hooks)
const rules = list(previous?.rules, values.rules)
const skills = list(previous?.skills, values.skills)
for (const h of hooks) if (!MODULES.includes(h)) fail(`unknown hook "${h}", pick from ${MODULES.join(', ')}`)
for (const r of rules) if (!RULES.includes(r)) fail(`unknown rule "${r}", pick from ${RULES.join(', ')}`)
for (const s of skills) if (!SKILLS.includes(s)) fail(`unknown skill "${s}", pick from ${SKILLS.join(', ')}`)
if (skills.includes('pr-comments') && !skills.includes('pr-review')) fail('pr-comments uses the bar in pr-review: --skills pr-review,pr-comments')
if (hooks.includes('tests') && !hooks.includes('nudge')) fail('the test module needs the edit nudge: --hooks nudge,tests')

const report = []
if (detected.length) report.push(`found    hooks from an install without a record: ${detected.join(', ')}`)

const files = ['skills/context-maintenance/SKILL.md']
if (hooks.includes('nudge')) files.push('hooks/post-edit.mjs', 'hooks/post-edit.test.mjs')
if (hooks.includes('tests')) files.push('skills/write-tests/SKILL.md', 'hooks/turn-checks.mjs', 'hooks/turn-checks.test.mjs')
for (const r of rules) files.push(`rules/${r}.md`)
for (const s of skills) files.push(`skills/${s}/SKILL.md`)
for (const f of files) {
  const src = join(TEMPLATES, f)
  const dest = join(claude, f)
  if (!existsSync(dest)) {
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(src, dest)
    report.push(`copied   .claude/${f}`)
  } else if (readFileSync(dest, 'utf8') === readFileSync(src, 'utf8')) {
    report.push(`same     .claude/${f}`)
  } else {
    report.push(`kept     .claude/${f} (differs from the template, not overwritten)`)
  }
}

const gitignorePath = join(project, '.gitignore')
const before = existsSync(gitignorePath) ? readFileSync(gitignorePath, 'utf8') : ''
const lines = before.split('\n').filter((l) => !/^\/?\.claude\/?$/.test(l.trim()))
while (lines.length && !lines.at(-1).trim()) lines.pop()
const missing = readFileSync(join(TEMPLATES, 'gitignore'), 'utf8').split('\n').filter((l) => l.trim() && !lines.includes(l))
const after = [...lines, ...missing].join('\n') + '\n'
if (after !== before) {
  writeFileSync(gitignorePath, after)
  report.push(`updated  .gitignore (${missing.length} lines added)`)
}

const moduleOf = (h) => (h.type === 'agent' ? 'commit-check' : h.args?.some((a) => a.includes('post-edit')) ? 'nudge' : 'tests')
const keyOf = (h) => {
  if (h.type === 'agent') return `agent ${h.if}`
  const line = [h.command, ...(h.args ?? [])].join(' ')
  return line.match(/[\w-]+\.mjs/)?.[0] ?? line
}
const settingsBefore = JSON.stringify(settings)
const template = JSON.parse(readFileSync(join(TEMPLATES, 'settings.json'), 'utf8'))
for (const [event, groups] of Object.entries(template.hooks)) {
  for (const group of groups) {
    settings.hooks ??= {}
    const list = (settings.hooks[event] ??= [])
    const present = new Set(list.flatMap((g) => g.hooks ?? []).map(keyOf))
    const wanted = group.hooks.filter((h) => hooks.includes(moduleOf(h)) && !present.has(keyOf(h)))
    if (!list.length) delete settings.hooks[event]
    if (!wanted.length) continue
    const target = list.find((g) => g.matcher === group.matcher)
    if (target) target.hooks.push(...wanted)
    else (settings.hooks[event] ??= []).push({ ...group, hooks: wanted })
  }
}
if (values['no-attribution']) settings.attribution = { commit: '', pr: '', sessionUrl: false }
if (JSON.stringify(settings) !== settingsBefore) {
  mkdirSync(claude, { recursive: true })
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n')
  report.push('updated  .claude/settings.json')
}

mkdirSync(claude, { recursive: true })
writeFileSync(manifestPath, JSON.stringify({ version: VERSION, hooks, rules, skills }, null, 2) + '\n')
report.push(`recorded .claude/layered-context.json: version ${was} -> ${VERSION}, hooks: ${hooks.join(', ') || 'none'}, rules: ${rules.join(', ') || 'none'}, skills: ${skills.join(', ') || 'none'}`)
try {
  execFileSync('git', ['check-ignore', '-q', '.claude/layered-context.json'], { cwd: project, stdio: 'ignore' })
  report.push('warning  .gitignore still ignores .claude/layered-context.json (a later rule re-ignores it): fix that rule')
} catch {}
console.log(report.join('\n'))
