import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const evidenceDir = new URL('../src/presentation/screening/evidence/', import.meta.url);
const modulesDir = new URL('../../backend/app/domain/screening/modules/', import.meta.url);
const assetDir = new URL('../../mobile/assets/evidence/', import.meta.url);

function loadEvidence(file, exportName) {
  const source = readFileSync(new URL(file, evidenceDir), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  runInNewContext(outputText, { exports }, { filename: file });
  return exports[exportName];
}

const evidence = {
  ...loadEvidence('triage-evidence.ts', 'triageEvidence'),
  ...loadEvidence('clinical-evidence.ts', 'clinicalEvidence'),
  ...loadEvidence('questionnaire-evidence.ts', 'questionnaireEvidence'),
  ...loadEvidence('risk-tool-evidence.ts', 'riskToolEvidence'),
};

const entries = readdirSync(modulesDir).filter((file) => file.endsWith('.json')).sort().map((file) => {
  const { id, title, version } = JSON.parse(readFileSync(new URL(file, modulesDir), 'utf8'));
  if (evidence[id]?.version !== version) {
    throw new Error(`Tinjau ringkasan rujukan untuk ${id} versi ${version} sebelum sinkronisasi.`);
  }
  return [id, { title, ...evidence[id] }];
});

mkdirSync(assetDir, { recursive: true });
writeFileSync(new URL('interview-evidence.json', assetDir), `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`);
