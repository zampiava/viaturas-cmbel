import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Layout() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();

  const sair = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen">
      <header className="bg-green-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="text-lg font-bold">
            CMBEL Viaturas
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link to="/" className="hover:underline">
              Dashboard
            </Link>
            <Link to="/veiculos" className="hover:underline">
              Veículos
            </Link>
            <Link to="/movimentacoes" className="hover:underline">
              Movimentações
            </Link>
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span>{usuario?.nome}</span>
            <button onClick={sair} className="rounded bg-white/20 px-3 py-1 hover:bg-white/30">
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
