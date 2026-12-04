// Gera src/frontend.generated.ts com os arquivos de frontend/dist em base64.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
const dist = process.argv[2];
const tipos: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const saida: Record<string, { tipo: string; base64: string }> = {};
for (const f of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!f.isFile()) continue;
  const p = join(f.parentPath, f.name);
  saida['/' + relative(dist, p).replaceAll('\\', '/')] = { tipo: tipos[extname(p)] ?? 'application/octet-stream', base64: readFileSync(p).toString('base64') };
}
writeFileSync(process.argv[3], `export const arquivos: Record<string, { tipo: string; base64: string }> = ${JSON.stringify(saida)};\n`);
console.log(Object.keys(saida));
