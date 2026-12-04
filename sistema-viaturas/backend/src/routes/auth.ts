import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/db';
import { autenticar, AuthRequest } from '../middleware/auth';
import { gerarToken } from '../utils/jwt';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido.'),
  senha: z.string().min(1, 'Informe a senha.'),
});

type Usuario = { id: string; nome: string; email: string; senhaHash: string; perfil: string };

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ erro: 'Dados inválidos.', detalhes: parsed.error.flatten() });
    return;
  }
  const { email, senha } = parsed.data;
  const usuario = db.query<Usuario, [string]>('SELECT * FROM Usuario WHERE email = ?').get(email);
  if (!usuario || !(await bcrypt.compare(senha, usuario.senhaHash))) {
    res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
    return;
  }
  const token = gerarToken({ id: usuario.id, perfil: usuario.perfil });
  res.json({
    token,
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil },
  });
});

authRouter.get('/profile', autenticar, (req: AuthRequest, res) => {
  const usuario = db
    .query('SELECT id, nome, email, perfil, criadoEm FROM Usuario WHERE id = ?')
    .get(req.usuario!.id);
  if (!usuario) {
    res.status(404).json({ erro: 'Usuário não encontrado.' });
    return;
  }
  res.json(usuario);
});
