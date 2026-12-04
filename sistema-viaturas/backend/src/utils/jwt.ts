import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../lib/db';

const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN ?? '24h') as jwt.SignOptions['expiresIn'];

export interface TokenPayload {
  id: string;
  perfil: string;
}

export function gerarToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verificarToken(token: string): TokenPayload {
  return jwt.verify(token, JWT_SECRET) as TokenPayload;
}
