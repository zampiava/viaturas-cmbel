import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { usuario, carregando } = useAuth();
  if (carregando) return <p className="p-6">Carregando…</p>;
  if (!usuario) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
