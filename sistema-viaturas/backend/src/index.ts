// CMBEL Viaturas — executável único: API + interface web + banco SQLite.
import express, { NextFunction, Request, Response } from 'express';
import { exec } from 'node:child_process';
import { caminhoBanco } from './lib/db';
import { authRouter } from './routes/auth';
import { movimentacoesRouter } from './routes/movimentacoes';
import { veiculosRouter } from './routes/veiculos';
import { arquivos } from './frontend.generated';

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/veiculos', veiculosRouter);
app.use('/api/movimentacoes', movimentacoesRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Interface web embutida; rotas desconhecidas caem no index.html (SPA).
app.get('*', (req, res) => {
  const arq = arquivos[req.path] ?? arquivos['/index.html'];
  res.type(arq.tipo).send(Buffer.from(arq.base64, 'base64'));
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

const url = `http://localhost:${PORT}`;
app
  .listen(PORT, '127.0.0.1', () => {
    console.log('==============================================');
    console.log('  CMBEL Viaturas rodando em ' + url);
    console.log('  Banco de dados: ' + caminhoBanco);
    console.log('  Login inicial: admin@cmbel.eb.mil.br / admin123');
    console.log('  Para encerrar o sistema, feche esta janela.');
    console.log('==============================================');
    if (process.platform === 'win32' && !process.env.NAO_ABRIR_NAVEGADOR) exec(`start "" "${url}"`);
  })
  .on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`A porta ${PORT} já está em uso: o sistema provavelmente já está aberto.`);
      if (process.platform === 'win32') exec(`start "" "${url}"`);
    } else console.error(err);
  });
