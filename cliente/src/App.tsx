import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import AdminPage from './pages/AdminPage';
import EmpresaPage from './pages/EmpresaPage';
import HistorialPage from './pages/HistorialPage';
import PerfilPage from './pages/PerfilPage';
import RequireRole, { SinPermisos } from './components/RequireRole';
import { useStoredUser } from './utils/auth';

const NAVBAR_HIDDEN_ROUTES = ['/login', '/register', '/admin', '/empresa', '/historial', '/perfil'];

const ConditionalNavbar = () => {
  const location = useLocation();
  if (NAVBAR_HIDDEN_ROUTES.includes(location.pathname)) return null;
  return <Navbar />;
};

const RootLanding = () => {
  const user = useStoredUser();
  if (user?.rol === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user?.rol === 'EMPRESA') return <Navigate to="/empresa" replace />;
  if (user?.rol === 'CLIENTE') return <Navigate to="/cliente" replace />;
  return <HomePage />;
};

function App() {
  return (
    <Router>
      <ConditionalNavbar />

      <Routes>
        <Route path="/" element={<RootLanding />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/admin" element={<RequireRole rol="ADMIN"><AdminPage /></RequireRole>} />
        <Route path="/empresa" element={<RequireRole rol="EMPRESA"><EmpresaPage /></RequireRole>} />
        <Route path="/cliente" element={<HomePage />} />
        <Route path="/historial" element={<RequireRole rol="CLIENTE"><HistorialPage /></RequireRole>} />
        <Route path="/perfil" element={<RequireRole rol={['CLIENTE', 'EMPRESA']}><PerfilPage /></RequireRole>} />
        <Route path="/register-client" element={<Navigate to="/register" replace />} />
        <Route path="/register-company" element={<Navigate to="/register" replace />} />
        <Route path="*" element={<SinPermisos />} />
      </Routes>
    </Router>
  );
}

export default App;
