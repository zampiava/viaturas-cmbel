# CMBEL Viaturas — Sistema de Gestão de Frota

Cadastro de veículos e registro de saídas/entradas (km, motorista, destino).

- **Windows:** um único `Sistema_Viaturas.exe` (API + telas + banco SQLite). Dois cliques, abre o navegador em `http://localhost:4000`. Os dados ficam em `viaturas.db`, ao lado do .exe.
- **Demonstração no celular:** https://zampiava.github.io/viaturas-cmbel/sistema/ (dados salvos só no aparelho).
- Login inicial: `admin@cmbel.eb.mil.br` / `admin123`.

## Gerar de novo

```sh
sh build.sh   # precisa de Node.js e Bun
```

Gera `Sistema_Viaturas.exe` e atualiza `docs/sistema/`.

## Estrutura

- `backend/` — Express + TypeScript + `bun:sqlite` (rotas em `src/routes`).
- `frontend/` — React + Vite + Tailwind. `src/api/demo.ts` imita a API no navegador só na demonstração (`VITE_DEMO=1`).
- `gerar-frontend.ts` — embute o frontend compilado dentro do .exe.
