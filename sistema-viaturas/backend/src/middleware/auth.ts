import { NextFunction, Request, Response } from 'express';
import { verificarToken } from '../utils/jwt';

export interface AuthRequest extends Request {
  usuario?: { id: string; perfil: string };
}

export function autenticar(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ erro: 'Token não informado.' });
    return;
  }
  try {
    const payload = verificarToken(header.slice('Bearer '.length));
    req.usuario = { id: payload.id, perfil: payload.perfil };
    next();
  } catch {
    res.status(401).json({ erro: 'Token inválido ou expirado.' });
  }
}
