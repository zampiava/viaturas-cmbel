import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, Usuario } from '../api/api';

interface AuthContextValue {
  usuario: Usuario | null;
  carregando: boolean;
  login: (email: string, senha: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      setCarregando(false);
      return;
    }
    api
      .profile()
      .then(setUsuario)
      .catch(() => setToken(null))
      .finally(() => setCarregando(false));
  }, []);

  const login = async (email: string, senha: string) => {
    const { token, usuario: u } = await api.login(email, senha);
    setToken(token);
    setUsuario(u);
  };

  const logout = () => {
    setToken(null);
    setUsuario(null);
  };

  const value = useMemo(() => ({ usuario, carregando, login, logout }), [usuario, carregando]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return ctx;
}
