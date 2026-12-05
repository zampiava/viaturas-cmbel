#!/bin/sh
# Gera a versão de demonstração (GitHub Pages) na pasta docs/.
# (não apaga docs/sistema, que é a demonstração do sistema-viaturas)
cd "$(dirname "$0")"
rm -rf docs/img docs/index.html docs/demo-api.js docs/regras.js docs/rotas.js && mkdir -p docs && cp -R web/img docs/img
V=$(date +%s)  # força o celular a baixar fotos e scripts novos
sed -e "s#\.jpg'#.jpg?v=$V'#g" -e "s#regras.js\"#regras.js?v=$V\"#" -e 's#/img/#img/#g' -e 's#/regras.js#regras.js#' \
    -e 's#<body>#<body><div class="faixa">Demonstração · dados só neste aparelho · senha de primeiro acesso: 123</div>#' \
    -e "s#<script>#<script src=\"rotas.js?v=$V\"></script><script src=\"demo-api.js?v=$V\"></script><script>#" \
    web/index.html > docs/index.html
cp demo-api.js rotas.js web/regras.js docs/
sed -i "s#img/\${n}\`#img/\${n}?v=$V\`#" docs/demo-api.js
touch docs/.nojekyll
echo "docs/ gerado"
