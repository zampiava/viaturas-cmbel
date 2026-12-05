# Viaturas CMBEL na intranet — passo a passo

Para a Seção de Informática (Ten Azevedo). Assim todos os notebooks veem os mesmos pedidos, viaturas e pessoas.
Hoje, pelo link de demonstração, cada aparelho guarda os próprios dados.

## O que precisa
- Um computador ou servidor da intranet que fique ligado, com **Node.js 22 ou mais novo** (nodejs.org).
- Nada mais: o app não usa banco de dados nem pacotes extras.

## Instalar
1. Copie a pasta do projeto para o servidor (ex.: `C:\viaturas` ou `/opt/viaturas`).
   Basta: `server.js`, `rotas.js` e a pasta `web`.
2. Abra um terminal nessa pasta e rode:
   ```
   node server.js
   ```
   Aparece: `Viaturas CMBEL em http://localhost:8081`.
3. Para usar outra porta: `PORT=8080 node server.js` (Linux) ou `set PORT=8080 && node server.js` (Windows).
4. Libere a porta no firewall do servidor só para a rede interna.
5. Nos notebooks, abra no navegador `http://<nome-ou-IP-do-servidor>:8081`.

## Deixar ligado sempre
- Linux: crie um serviço do systemd que rode `node /opt/viaturas/server.js` e reinicie sozinho.
- Windows: use o Agendador de Tarefas ("ao iniciar o computador") ou o NSSM para rodar como serviço.

## Primeiro acesso
1. Toque na engrenagem (canto de cima) e crie a **senha do administrador** (Fiscalização Administrativa).
   Mínimo de 8 caracteres, com letras e números.
2. Em **Ajustes**, troque a **senha de primeiro acesso** (hoje `123`) e confira o **checklist de saída**.
3. Em **Viaturas**, preencha placa, revisão a cada X km, km da última revisão e vencimento do licenciamento.

## Dados e cópia de segurança
- Tudo fica em `data/viaturas.json`; fotos novas em `data/fotos`.
- Copie a pasta `data` todo dia para outro lugar (ou use **Ajustes → Baixar cópia** no app).
- Para atualizar o app, troque `server.js`, `rotas.js` e `web` e reinicie. A pasta `data` não muda.
- As senhas ficam guardadas só como hash (scrypt). Errou a senha, a resposta demora 1 s.
- Esqueceu a senha do administrador? Pare o servidor, abra `data/viaturas.json`, deixe `"senhaAdm": ""` e inicie de novo. No próximo acesso, a engrenagem pede para criar outra senha.

## Atenção
- O app usa HTTP simples. Se a intranet tiver certificado, coloque um proxy HTTPS (IIS, nginx) na frente.
- Se o servidor já rodava uma versão antiga com `data/viaturas.json`, as fotos novas de capa não entram sozinhas:
  troque em **Editar viatura** ou apague o arquivo antes do primeiro uso (isso zera os dados).
