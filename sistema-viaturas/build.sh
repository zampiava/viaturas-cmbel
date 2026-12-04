#!/bin/sh
# Gera o executável do Windows (Sistema_Viaturas.exe) e a demonstração do GitHub Pages (docs/sistema).
# Precisa de Node.js (npm) e Bun.
set -e
cd "$(dirname "$0")"
(cd frontend && npm ci && VITE_API_URL=/api npx vite build)
bun gerar-frontend.ts frontend/dist backend/src/frontend.generated.ts
(cd backend && npm ci --ignore-scripts && bun build --compile --minify --target=bun-windows-x64-baseline src/index.ts --outfile ../Sistema_Viaturas.exe)
(cd frontend && VITE_DEMO=1 npx vite build --base=./ --outDir ../../docs/sistema --emptyOutDir)
touch ../docs/.nojekyll
echo "Pronto: Sistema_Viaturas.exe e docs/sistema/"
