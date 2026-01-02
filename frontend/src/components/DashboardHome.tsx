import { useEffect, useState } from 'react';
import StatsCards from './StatsCards';
import { 
  User, Activity, CalendarCheck, TrendingUp, Shield, 
  AlertCircle, CheckCircle, Github, Linkedin, Mail, 
  MessageCircle, Code, Smartphone 
} from 'lucide-react';

import API_URL from '../api_config'; // <--- Importar

interface Props {
    userName: string;
    onNavigate: (tab: any) => void;
}

interface SystemStatus {
    agent: 'online' | 'offline' | 'checking';
    backend: 'online' | 'offline' | 'checking';
    sensor: 'connected' | 'disconnected' | 'checking';
}

interface DashboardStats {
    total_athletes?: number;
    active_subscriptions?: number;
    todays_attendance?: number;
    monthly_revenue?: number;
    plan_distribution?: Array<{name: string, count: number}>;
    recent_attendance?: Array<{user_name: string, time: string, plan: string}>;
}

export default function DashboardHome({ userName, onNavigate }: Props) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>({
    agent: 'checking',
    backend: 'checking',
    sensor: 'checking'
  });
  const [loading, setLoading] = useState(true); 

  useEffect(() => {
    // Carga inicial
    fetchDashboardData();
    checkSystemStatus();
    
    // Polling cada 5 segundos para mantener datos frescos
    const interval = setInterval(() => {
        fetchDashboardData();
        checkSystemStatus();
    }, 5000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('rbt_token');
      const res = await fetch('${API_URL}/dashboard/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (err) {
      console.error("Error cargando stats:", err);
    } finally {
      setLoading(false);
    }
  };

  const checkSystemStatus = async () => {
    // Verificar backend
    try {
      const token = localStorage.getItem('rbt_token');
      const backendRes = await fetch('${API_URL}/plans/', { 
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      setSystemStatus(prev => ({...prev, backend: backendRes.ok ? 'online' : 'offline'}));
    } catch {
      setSystemStatus(prev => ({...prev, backend: 'offline'}));
    }

    // Verificar agente biométrico
    try {
      const agentRes = await fetch('http://localhost:5000/status', { });
      const agentData = await agentRes.json();
      setSystemStatus(prev => ({
        ...prev,
        agent: agentData.online ? 'online' : 'offline',
        sensor: agentData.sensor ? 'connected' : 'disconnected'
      }));
    } catch {
      setSystemStatus(prev => ({...prev, agent: 'offline', sensor: 'disconnected'}));
    }
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'online':
      case 'connected':
        return 'text-green-400 bg-green-900/30 border-green-700';
      case 'offline':
      case 'disconnected':
        return 'text-red-400 bg-red-900/30 border-red-700';
      default:
        return 'text-yellow-400 bg-yellow-900/30 border-yellow-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch(status) {
      case 'online':
      case 'connected':
        return <CheckCircle size={12} className="text-green-400" />;
      case 'offline':
      case 'disconnected':
        return <AlertCircle size={12} className="text-red-400" />;
      default:
        return <AlertCircle size={12} className="text-yellow-400" />;
    }
  };

  const renderSystemStatus = () => {
    return (
      <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4">
        <h4 className="text-white font-bold mb-3 flex items-center gap-2">
          <Shield size={18} className="text-blue-400" />
          Estado del Sistema
        </h4>
        
        <div className="space-y-2">
          {/* Backend */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-sm">Backend API:</span>
              <div className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-bold ${getStatusColor(systemStatus.backend)}`}>
                {getStatusIcon(systemStatus.backend)}
                <span>{systemStatus.backend === 'online' ? 'CONECTADO' : 
                       systemStatus.backend === 'offline' ? 'DESCONECTADO' : 'VERIFICANDO'}</span>
              </div>
            </div>
            <span className="text-gray-500 text-xs">127.0.0.1:8000</span>
          </div>

          {/* Agente Biométrico */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-sm">Agente Biométrico:</span>
              <div className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-bold ${getStatusColor(systemStatus.agent)}`}>
                {getStatusIcon(systemStatus.agent)}
                <span>{systemStatus.agent === 'online' ? 'CONECTADO' : 
                       systemStatus.agent === 'offline' ? 'DESCONECTADO' : 'VERIFICANDO'}</span>
              </div>
            </div>
            <span className="text-gray-500 text-xs">localhost:5000</span>
          </div>

          {/* Sensor ZK9500 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-sm">Sensor ZK9500:</span>
              <div className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-bold ${getStatusColor(systemStatus.sensor)}`}>
                {getStatusIcon(systemStatus.sensor)}
                <span>{systemStatus.sensor === 'connected' ? 'CONECTADO' : 
                       systemStatus.sensor === 'disconnected' ? 'DESCONECTADO' : 'VERIFICANDO'}</span>
              </div>
            </div>
            <span className="text-gray-500 text-xs">USB</span>
          </div>
        </div>

        {/* Resumen */}
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-sm">Estado General:</span>
            <span className={`text-xs font-bold px-2 py-1 rounded ${
              systemStatus.agent === 'online' && systemStatus.backend === 'online' && systemStatus.sensor === 'connected'
                ? 'text-green-400 bg-green-900/30'
                : 'text-red-400 bg-red-900/30'
            }`}>
              {systemStatus.agent === 'online' && systemStatus.backend === 'online' && systemStatus.sensor === 'connected'
                ? '✅ SISTEMA OPERATIVO'
                : '⚠️ SISTEMA CON FALLAS'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderQuickActions = () => {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* BOTÓN 1: Usuarios */}
        <div 
          onClick={() => onNavigate('users')} 
          className="p-6 bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl border border-gray-700 hover:border-red-600 transition-all duration-300 cursor-pointer group hover:shadow-[0_0_20px_rgba(220,38,38,0.3)] hover:scale-[1.02]"
        >
          <div className="bg-red-900/30 p-3 rounded-lg w-fit mb-4 group-hover:bg-red-600 transition-colors duration-300">
            <User className="text-red-500 group-hover:text-white transition-colors" size={24} />
          </div>
          <h3 className="text-lg font-bold text-white">Gestión de Atletas</h3>
          <p className="text-sm text-gray-400 mt-1">Registrar, editar y gestionar atletas</p>
          <div className="mt-4 flex items-center text-xs text-gray-500 group-hover:text-gray-400 transition-colors">
            <span className="mr-2">📋</span>
            <span>{stats?.total_athletes || 0} atletas registrados</span>
          </div>
        </div>

        {/* BOTÓN 2: Clases (WOD) */}
        <div 
          onClick={() => onNavigate('classes')}
          className="p-6 bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl border border-gray-700 hover:border-blue-600 transition-all duration-300 cursor-pointer group hover:shadow-[0_0_20px_rgba(37,99,235,0.3)] hover:scale-[1.02]"
        >
          <div className="bg-blue-900/30 p-3 rounded-lg w-fit mb-4 group-hover:bg-blue-600 transition-colors duration-300">
            <CalendarCheck className="text-blue-500 group-hover:text-white transition-colors" size={24} />
          </div>
          <h3 className="text-lg font-bold text-white">Programar WOD</h3>
          <p className="text-sm text-gray-400 mt-1">Gestionar clases, horarios y cupos</p>
          <div className="mt-4 flex items-center text-xs text-gray-500 group-hover:text-gray-400 transition-colors">
            <span className="mr-2">🏋️</span>
            <span>Gestión de clases y reservas</span>
          </div>
        </div>
        
        {/* BOTÓN 3: Reportes */}
        <div 
          onClick={() => onNavigate('reports')}
          className="p-6 bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl border border-gray-700 hover:border-green-600 transition-all duration-300 cursor-pointer group hover:shadow-[0_0_20px_rgba(22,163,74,0.3)] hover:scale-[1.02]"
        >
          <div className="bg-green-900/30 p-3 rounded-lg w-fit mb-4 group-hover:bg-green-600 transition-colors duration-300">
            <TrendingUp className="text-green-500 group-hover:text-white transition-colors" size={24} />
          </div>
          <h3 className="text-lg font-bold text-white">Reportes & Analytics</h3>
          <p className="text-sm text-gray-400 mt-1">Métricas financieras y de asistencia</p>
          <div className="mt-4 flex items-center text-xs text-gray-500 group-hover:text-gray-400 transition-colors">
            <span className="mr-2">📊</span>
            <span>Ingresos: ${stats?.monthly_revenue?.toLocaleString() || '0'}</span>
          </div>
        </div>

        {/* BOTÓN 4: Monitor Live */}
        <div 
          onClick={() => onNavigate('monitor')}
          className="p-6 bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl border border-gray-700 hover:border-purple-600 transition-all duration-300 cursor-pointer group hover:shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:scale-[1.02]"
        >
          <div className="bg-purple-900/30 p-3 rounded-lg w-fit mb-4 group-hover:bg-purple-600 transition-colors duration-300">
            <Activity className="text-purple-500 group-hover:text-white transition-colors" size={24} />
          </div>
          <h3 className="text-lg font-bold text-white">Monitor Live</h3>
          <p className="text-sm text-gray-400 mt-1">Pantalla de acceso biométrico en vivo</p>
          <div className="mt-4 flex items-center text-xs text-gray-500 group-hover:text-gray-400 transition-colors">
            <span className="mr-2">👁️</span>
            <span>{stats?.todays_attendance || 0} accesos hoy</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in pb-8">
      {/* Encabezado de Bienvenida */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h2 className="text-3xl font-black text-white italic uppercase tracking-wide">
            Panel de <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-600">Control</span>
          </h2>
          <p className="text-gray-400 mt-1">Resumen de operaciones en tiempo real</p>
        </div>

        {/* NOMBRE Y HORA */}
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          <div className="text-center md:text-left">
            <p className="text-gray-400 text-xs uppercase tracking-widest">Bienvenido</p>
            <h1 className="text-2xl font-bold text-white text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-white text-center">
              {userName || "Administrador"}
            </h1>
          </div>
          
          <div className="text-center md:text-right">
            <p className="text-2xl font-bold text-white bg-gray-800/50 px-4 py-2 rounded-lg border border-gray-700 text-center">
              {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              {new Date().toLocaleDateString('es-ES', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Tarjetas de Estadísticas */}
      <StatsCards stats={stats} loading={loading} />

      {/* Accesos Rápidos */}
      {renderQuickActions()}

      {/* Estado del Sistema y Últimos Accesos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Estado del Sistema */}
        {renderSystemStatus()}

        {/* Últimos Accesos */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4">
          <h4 className="text-white font-bold mb-3 flex items-center gap-2">
            <Activity size={18} className="text-green-400" />
            Últimos Accesos
          </h4>
          
          {stats?.recent_attendance && stats.recent_attendance.length > 0 ? (
            <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
              {stats.recent_attendance.map((attendance, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-900/30 rounded-lg border border-gray-700/50 hover:border-gray-600 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-red-500 to-orange-500 flex items-center justify-center text-white text-xs font-bold">
                      {attendance.user_name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-white font-medium">{attendance.user_name}</p>
                      <p className="text-gray-400 text-xs">{attendance.plan}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white text-sm font-mono">{attendance.time}</p>
                    <p className="text-green-400 text-xs">✅ Presente</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="text-gray-500 mb-2">No hay registros de acceso recientes</div>
              <p className="text-gray-400 text-sm">Los accesos aparecerán aquí automáticamente</p>
            </div>
          )}
          
          <div className="mt-4 pt-4 border-t border-gray-700">
            <button 
              onClick={() => onNavigate('reports')}
              className="w-full py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors text-sm"
            >
              Ver reporte completo de asistencia
            </button>
          </div>
        </div>
      </div>

      {/* Mensaje Informativo Sistema */}
      <div className="bg-gradient-to-r from-gray-800/50 to-gray-900/50 border border-gray-700 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-blue-900/30 rounded-lg">
            <Shield size={20} className="text-blue-400" />
          </div>
          <div>
            <h4 className="text-white font-bold mb-1">Sistema Biométrico RBT BOX</h4>
            <p className="text-gray-400 text-sm">
              Versión 1.0.0 • Sistema de control de acceso con validación de planes biométrica. 
              {systemStatus.agent === 'online' && systemStatus.sensor === 'connected' 
                ? ' ✅ Todos los sistemas operativos.' 
                : ' ⚠️ Verificar conexión del agente biométrico.'}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300 border border-gray-600">
                🔐 Control biométrico
              </span>
              <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300 border border-gray-600">
                💳 Validación de planes
              </span>
              <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300 border border-gray-600">
                📊 Reportes en tiempo real
              </span>
              <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300 border border-gray-600">
                🎯 Control de sesiones
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* --- SECCIÓN DEL DESARROLLADOR --- */}
      <div className="mt-8 border-t border-gray-800 pt-8">
        <div className="bg-gradient-to-br from-gray-900 to-slate-900 border border-gray-700 rounded-xl p-6 relative overflow-hidden group hover:border-blue-900/50 transition-all duration-500">
            {/* Decoración de fondo */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>

            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                
                {/* Info Personal */}
                <div className="flex flex-col items-center md:items-start text-center md:text-left space-y-2">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Code className="text-blue-400" size={24} />
                        Ivan Andres Zuñiga Romo
                    </h3>
                    <div className="flex flex-col space-y-1">
                        <span className="text-blue-400 font-semibold tracking-wide text-sm bg-blue-900/20 px-3 py-1 rounded-full w-fit mx-auto md:mx-0">
                            Ingeniero FULL-STACK
                        </span>
                        <div className="flex items-center gap-2 text-gray-400 text-sm justify-center md:justify-start">
                             <Smartphone size={14} /> +57 322 913 2643
                        </div>
                    </div>
                    
                    <p className="text-gray-500 text-xs pt-2">
                        &copy; {new Date().getFullYear()} • Todos los derechos reservados.
                        <br className="hidden md:block"/>
                        Desarrollado con ❤️ para RBT BOX.
                    </p>
                </div>

                {/* Redes y Contacto */}
                <div className="flex flex-col items-center md:items-end gap-4">
                    {/* Botón WhatsApp Destacado */}
                    <a 
                        href="https://wa.me/573229132643?text=Hola%20Ivan,%20me%20gustar%C3%ADa%20contactarte%20sobre%20tus%20servicios%20de%20desarrollo."
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-500 text-white rounded-full font-bold transition-all shadow-lg hover:shadow-green-500/30 transform hover:-translate-y-1 group-hover:scale-105"
                    >
                        <MessageCircle size={20} className="fill-white text-green-600" />
                        <span>Contactar por WhatsApp</span>
                    </a>

                    {/* Iconos Sociales */}
                    <div className="flex items-center gap-3">
                        <a 
                            href="https://github.com/andreszuniga96" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="p-2 bg-gray-800 rounded-lg text-gray-400 hover:text-white hover:bg-gray-700 transition-colors border border-gray-700 hover:border-gray-500"
                            title="GitHub"
                        >
                            <Github size={20} />
                        </a>
                        <a 
                            href="https://www.linkedin.com/in/iazr96/" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="p-2 bg-gray-800 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-gray-700 transition-colors border border-gray-700 hover:border-blue-500/50"
                            title="LinkedIn"
                        >
                            <Linkedin size={20} />
                        </a>
                        <a 
                            href="mailto:ivanzuiga1996@gmail.com" 
                            className="p-2 bg-gray-800 rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-700 transition-colors border border-gray-700 hover:border-red-500/50"
                            title="Email"
                        >
                            <Mail size={20} />
                        </a>
                    </div>
                </div>
            </div>
        </div>
      </div>
      {/* FIN SECCIÓN DESARROLLADOR */}

    </div>
  );
}