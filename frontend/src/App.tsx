import { useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { 
  LayoutDashboard, 
  Users, 
  CalendarRange, 
  MonitorPlay, 
  LogOut, 
  CreditCard,
  Menu,
  TrendingUp,
  DoorOpen // Nuevo icono para logout
} from 'lucide-react';

import Login from './components/Login';
import UserManagement from './components/UserManagement';
import ClassesTab from './components/ClassesTab';
import AccessMonitor from './components/AccessMonitor';
import DashboardHome from './components/DashboardHome';
import ReportsDashboard from './components/ReportsDashboard';
import PlansManagement from './components/PlansManagement';

function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('rbt_token'));
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'classes' | 'monitor' | 'tarifas' | 'reports'>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  
  // Nuevo estado para el nombre del usuario
  const [userName, setUserName] = useState('');

  // 1. Recuperar nombre del token al cargar (Persistencia al dar F5)
  useEffect(() => {
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            if (payload.name) setUserName(payload.name);
        } catch (e) {
            console.error("Error recuperando nombre del token");
        }
    }
  }, [token]);

  // Logout Actualizado con Toast
  const handleLogout = () => {
    // 1. Mostrar mensaje de despedida elegante
    toast.success(`¡Hasta pronto, ${userName || 'Coach'}!`, {
        description: "Sesión cerrada correctamente. 👋",
        duration: 3000,
        icon: <DoorOpen className="text-gray-500" />
    });

    // 2. Pequeña pausa para que se vea el mensaje antes de desmontar el componente
    setTimeout(() => {
        localStorage.removeItem('rbt_token');
        setToken(null);
        setUserName('');
        setActiveTab('dashboard'); // Resetear tab
    }, 1000);
  };

  // Si no hay token, mostrar Login Actualizado
  if (!token) {
    return (
        <Login onLoginSuccess={(newToken, role, name) => { 
            localStorage.setItem('rbt_token', newToken);
            setToken(newToken);
            setUserName(name || 'Coach'); 
        }} />
    );
  }

  // Componente de Item de Navegación
  const NavItem = ({ id, icon: Icon, label }: { id: typeof activeTab, icon: any, label: string }) => (
    <button 
        onClick={() => { setActiveTab(id); if(window.innerWidth < 768) setIsSidebarOpen(false); }}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group ${
            activeTab === id 
            ? 'bg-red-600 text-white shadow-lg shadow-red-900/20 font-bold' 
            : 'text-gray-400 hover:bg-gray-800 hover:text-white'
        }`}
    >
        <Icon size={20} className={activeTab === id ? 'animate-pulse' : 'group-hover:scale-110 transition-transform'} />
        <span>{label}</span>
    </button>
  );

  return (
    <div className="flex h-screen bg-[#0f1115] text-gray-100 font-sans overflow-hidden">
      <Toaster position="top-right" richColors theme="dark" />

      {/* SIDEBAR */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-[#161b22] border-r border-gray-800 transform transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 flex flex-col
      `}>
        {/* Logo Area */}
        <div className="p-6 border-b border-gray-800 flex items-center justify-center">
            <h1 className="text-2xl font-black italic tracking-tighter text-white">
                RBT <span className="text-red-600">BOX</span>
            </h1>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <p className="text-xs font-bold text-gray-600 uppercase px-4 mb-2">Principal</p>
            <NavItem id="dashboard" icon={LayoutDashboard} label="Dashboard" />
            <NavItem id="users" icon={Users} label="Atletas & Pagos" />
            <NavItem id="classes" icon={CalendarRange} label="Clases & WODs" />
            <NavItem id="reports" icon={TrendingUp} label="Reportes Financieros" />
            
            <p className="text-xs font-bold text-gray-600 uppercase px-4 mb-2 mt-6">Operativo</p>
            <NavItem id="monitor" icon={MonitorPlay} label="Monitor Acceso" />
            <NavItem id="tarifas" icon={CreditCard} label="Gestión Tarifas" />
        </nav>

        {/* Footer Sidebar */}
        <div className="p-4 border-t border-gray-800">
            <button 
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 text-gray-400 hover:text-red-400 hover:bg-red-900/10 rounded-lg transition-colors group"
            >
                <LogOut size={20} className="group-hover:-translate-x-1 transition-transform" />
                <span>Cerrar Sesión</span>
            </button>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Header Móvil */}
        <header className="md:hidden bg-[#161b22] border-b border-gray-800 p-4 flex items-center justify-between">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-white">
                <Menu />
            </button>
            <span className="font-bold text-white">RBT BOX</span>
        </header>

        {/* Área de Contenido con Scroll */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-gradient-to-br from-[#0f1115] to-[#1a1d24]">
            <div className="max-w-7xl mx-auto">
                {/* 2. Pasamos userName al Dashboard */}
                {activeTab === 'dashboard' && <DashboardHome userName={userName} onNavigate={setActiveTab} />}
                
                {activeTab === 'users' && <UserManagement />}
                {activeTab === 'classes' && <ClassesTab />}
                {activeTab === 'reports' && <ReportsDashboard />}
                {activeTab === 'monitor' && <AccessMonitor />}
                
                {/* 3. Renderizamos el Gestor de Planes */}
                {activeTab === 'tarifas' && <PlansManagement />}
            </div>
        </div>
      </main>
    </div>
  );
}

export default App;