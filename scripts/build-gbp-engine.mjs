import { readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'

// Gera um bundle JavaScript puro do motor de regras, para rodar dentro de nós de código do n8n.
// Fonte única: src/lib/gbp/rules.ts e score.ts. Os limites vêm da tabela gbp_criteria em tempo de execução.

const files = ['src/lib/gbp/rules.ts', 'src/lib/gbp/score.ts', 'src/lib/gbp/public-criteria.ts']
const parts = files.map((file) => {
  const source = readFileSync(file, 'utf8')
  const out = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, verbatimModuleSyntax: false },
  })
  return out.outputText
    .split('\n')
    .filter((line) => !/^\s*import\s/.test(line))
    .map((line) => line.replace(/^export\s+/, ''))
    .join('\n')
})

const bands = JSON.parse(readFileSync('src/lib/gbp/criteria.config.json', 'utf8')).bands
const bundle = [
  '// GERADO por scripts/build-gbp-engine.mjs — não editar à mão.',
  ...parts,
  `const GBP_BANDS = ${JSON.stringify(bands)};`,
  'function gbpEvaluate(criteria, snapshot, now, niche) {',
  '  if (snapshot.publicInput) {',
  '    const pub = publicScore(evaluatePublic(snapshot.publicInput));',
  '    return { score: pub.score, band: pub.band === "weak" ? "weak" : pub.band === "fair" ? "fair" : "good", results: evaluatePublic(snapshot.publicInput).filter((r) => r.score != null).map((r) => ({ key: r.key, status: r.score, currentValue: null, recommendedValue: null, message: null, action: null })) };',
  '  }',
  '  const config = { bands: GBP_BANDS, criteria };',
  '  const results = evaluateAll(config, snapshot, { now, niche });',
  '  const score = overallScore(results, Object.fromEntries(criteria.map((c) => [c.key, c.weight ?? 1])));',
  '  return { score, band: bandFor(score, config).key, results };',
  '}',
].join('\n')

writeFileSync('scripts/gbp-engine.bundle.js', bundle + '\n')
console.log('bundle gerado:', bundle.length, 'caracteres')
