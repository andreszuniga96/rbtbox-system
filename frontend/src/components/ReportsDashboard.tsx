import { useEffect, useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, Area, ComposedChart
} from 'recharts';
import { 
  AlertTriangle, UserCheck, TrendingUp, RefreshCw, 
  DollarSign, PieChart as PieChartIcon, Calendar, CheckCircle
} from 'lucide-react';
import { toast } from 'sonner';

// Colores vibrantes para el gráfico de torta
const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

// Componente de Tooltip Personalizado para Gráficos
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-gray-900 border border-gray-700 p-3 rounded-lg shadow-xl">
        <p className="text-gray-400 text-xs mb-1">
            {new Date(label).toLocaleDateString('es-CO', { 
                weekday: 'long', 
                day: 'numeric', 
                month: 'short',
                timeZone: 'America/Bogota'
            })}
        </p>
        <p className="text-white font-bold text-lg flex items-center gap-1">
          <DollarSign size={14} className="text-green-500" />
          {payload[0].value.toLocaleString()}
        </p>
      </div>
    );
  }
  return null;
};

export default function ReportsDashboard() {
  const [revenueData, setRevenueData] = useState([]);
  const [pieData, setPieData] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [dailyAttendance, setDailyAttendance] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async (isAutoRefresh = false) => {
    const token = localStorage.getItem('rbt_token');
    const headers = { 'Authorization': `Bearer ${token}` };
    
    try {
      if (!isAutoRefresh) setRefreshing(true);
      
      const [resRev, resPie, resAlerts, resAtt] = await Promise.all([
          fetch('http://127.0.0.1:8000/reports/revenue', { headers }),
          fetch('http://127.0.0.1:8000/reports/plan-distribution', { headers }),
          fetch('http://127.0.0.1:8000/reports/alerts', { headers }),
          fetch('http://127.0.0.1:8000/reports/daily-attendance', { headers })
      ]);

      if (resRev.ok) setRevenueData(await resRev.json());
      if (resPie.ok) setPieData(await resPie.json());
      if (resAlerts.ok) setAlerts(await resAlerts.json());
      if (resAtt.ok) setDailyAttendance(await resAtt.json());

    } catch (e) {
      console.error(e);
      if (!isAutoRefresh) toast.error("Error actualizando reportes");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Auto-refresco cada 5 segundos para mantener sincronía
    const interval = setInterval(() => {
        fetchData(true);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => {
    fetchData();
    toast.info("Actualizando datos...");
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
         <div className="h-8 w-64 bg-gray-800 rounded"></div>
         <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-80 bg-gray-800 rounded-xl"></div>
            <div className="h-80 bg-gray-800 rounded-xl"></div>
         </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      
      {/* HEADER CON BOTÓN REFRESH */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
            <h2 className="text-3xl font-black text-white italic uppercase tracking-wide">
                Reportes & <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-600">Finanzas</span>
            </h2>
            <p className="text-gray-400 text-sm mt-1">Análisis financiero y métricas de retención</p>
        </div>
        <button 
            onClick={handleRefresh}
            disabled={refreshing}
            className={`flex items-center gap-2 px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white hover:bg-gray-700 transition-all ${refreshing ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
            <RefreshCw size={18} className={refreshing ? "animate-spin" : ""} />
            <span>{refreshing ? 'Actualizando...' : 'Actualizar Datos'}</span>
        </button>
      </div>

      {/* FILA 1: GRÁFICOS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* GRÁFICO DE INGRESOS */}
        <div className="bg-gray-800/50 p-6 rounded-xl border border-gray-700 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
              <TrendingUp size={100} className="text-green-500" />
          </div>
          
          <div className="flex items-center gap-3 mb-6 relative z-10">
             <div className="p-2 bg-green-900/30 rounded-lg border border-green-500/30">
                <DollarSign className="text-green-500" size={20} />
             </div>
             <div>
                <h3 className="text-xl font-bold text-white">Ingresos por Día</h3>
                <p className="text-xs text-gray-400">Comportamiento de ventas últimos 30 días</p>
             </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={revenueData}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                <XAxis 
                    dataKey="date" 
                    stroke="#9CA3AF" 
                    tick={{fontSize: 12}} 
                    tickFormatter={(str) => new Date(str).getDate().toString()} 
                />
                <YAxis 
                    stroke="#9CA3AF" 
                    tick={{fontSize: 12}}
                    tickFormatter={(val) => `$${val/1000}k`}
                />
                <Tooltip content={<CustomTooltip />} cursor={{fill: 'rgba(255,255,255,0.05)'}} />
                <Area type="monotone" dataKey="revenue" stroke="#10B981" fillOpacity={1} fill="url(#colorRevenue)" />
                <Bar dataKey="revenue" barSize={20} fill="#10B981" radius={[4, 4, 0, 0]} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* GRÁFICO DE PLANES */}
        <div className="bg-gray-800/50 p-6 rounded-xl border border-gray-700 shadow-lg relative overflow-hidden">
           <div className="absolute top-0 right-0 p-4 opacity-10">
              <PieChartIcon size={100} className="text-blue-500" />
           </div>

           <div className="flex items-center gap-3 mb-6 relative z-10">
             <div className="p-2 bg-blue-900/30 rounded-lg border border-blue-500/30">
                <PieChartIcon className="text-blue-500" size={20} />
             </div>
             <div>
                <h3 className="text-xl font-bold text-white">Distribución de Planes</h3>
                <p className="text-xs text-gray-400">Preferencia de suscripciones activas</p>
             </div>
           </div>

           <div className="h-72 w-full flex items-center justify-center">
            {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                    data={pieData}
                    cx="50%" cy="50%"
                    innerRadius={70} outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                    >
                    {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                    </Pie>
                    <Tooltip 
                        contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '8px', color: '#fff' }} 
                        itemStyle={{ color: '#fff' }}
                        formatter={(value: number) => [`${value} Atletas`, 'Cantidad']}
                    />
                    <Legend 
                        verticalAlign="bottom" 
                        height={36} 
                        iconType="circle"
                        formatter={(value) => <span className="text-gray-300 ml-1 text-sm">{value}</span>}
                    />
                </PieChart>
                </ResponsiveContainer>
            ) : (
                <div className="text-gray-500 flex flex-col items-center">
                    <PieChartIcon size={48} className="mb-2 opacity-20" />
                    <p>No hay datos suficientes</p>
                </div>
            )}
           </div>
        </div>
      </div>

      {/* FILA 2: ALERTAS Y ASISTENCIA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* ALERTAS */}
        <div className="bg-gray-800/50 p-6 rounded-xl border border-gray-700 shadow-lg border-l-4 border-l-yellow-500 hover:border-l-yellow-400 transition-colors">
            <div className="flex items-center justify-between mb-4">
               <div className="flex items-center gap-3">
                    <div className="p-2 bg-yellow-900/30 rounded-lg">
                        <AlertTriangle className="text-yellow-500" size={20} />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-white">Alertas de Retención</h3>
                        <p className="text-xs text-gray-400">Vencimientos próximos (5 días) y agotamientos</p>
                    </div>
               </div>
               <span className="bg-gray-700 text-white text-xs px-2 py-1 rounded-full">{alerts.length}</span>
            </div>
            
            <div className="space-y-3 max-h-80 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
              {alerts.length === 0 ? (
                 <div className="text-center py-8 text-gray-500 bg-gray-900/30 rounded-lg border border-gray-700/50 border-dashed">
                    <CheckCircle className="mx-auto mb-2 text-green-500" size={24} />
                    <p className="text-sm">¡Todo en orden!</p>
                    <p className="text-xs">No hay vencimientos próximos.</p>
                 </div>
              ) : (
                 alerts.map((alert: any, idx) => (
                    <div key={idx} className="bg-gray-900/50 p-3 rounded-lg border border-gray-700/50 flex justify-between items-center hover:bg-gray-800 transition-colors group">
                        <div className="flex items-start gap-3">
                            <div className="mt-1 w-2 h-2 rounded-full bg-yellow-500"></div>
                            <div>
                                <p className="font-bold text-white text-sm">{alert.user}</p>
                                <p className="text-xs text-yellow-500/90 font-medium mt-0.5 flex items-center gap-1">
                                    {alert.type === 'Vencimiento' ? <Calendar size={10}/> : <AlertTriangle size={10}/>}
                                    {alert.type}: {alert.detail}
                                </p>
                                <p className="text-[10px] text-gray-500">{alert.plan}</p>
                            </div>
                        </div>
                        <button 
                            className="bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white text-xs font-medium px-3 py-1.5 rounded transition-all border border-blue-600/30"
                            onClick={() => toast.success(`Recordatorio enviado a ${alert.user}`)}
                        >
                            Notificar
                        </button>
                    </div>
                 ))
              )}
            </div>
        </div>

        {/* ASISTENCIA (Check-ins) */}
        <div className="bg-gray-800/50 p-6 rounded-xl border border-gray-700 shadow-lg">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-900/30 rounded-lg">
                        <UserCheck className="text-purple-500" size={20} />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-white">Movimiento Diario</h3>
                        <p className="text-xs text-gray-400">Últimos ingresos registrados hoy</p>
                    </div>
                </div>
                <span className="bg-gray-700 text-white text-xs px-2 py-1 rounded-full">{dailyAttendance.length}</span>
            </div>
            
            <div className="space-y-0 divide-y divide-gray-700/50 max-h-80 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent bg-gray-900/30 rounded-lg border border-gray-700/50">
              {dailyAttendance.length === 0 ? (
                 <div className="text-center py-8 text-gray-500">
                    <p className="text-sm">Aún no ha ingresado nadie hoy.</p>
                 </div>
              ) : (
                 dailyAttendance.map((log: any, idx) => (
                    <div key={idx} className="flex justify-between items-center p-3 hover:bg-gray-800/50 transition-colors">
                        <div className="flex items-center gap-3">
                             <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-purple-900/20">
                                {log.user.charAt(0)}
                             </div>
                             <div>
                                <span className="text-gray-200 font-medium text-sm block">{log.user}</span>
                                <span className="text-xs text-gray-500">{log.plan}</span>
                             </div>
                        </div>
                        <div className="text-right">
                             {/* SOLUCIÓN AL PROBLEMA DE HORA: Forzamos la interpretación como UTC */}
                             <p className="text-white font-mono text-sm bg-gray-800 px-2 py-0.5 rounded border border-gray-700">
                                {new Date(log.time).toLocaleTimeString('es-CO', {
                                    hour: '2-digit', 
                                    minute:'2-digit', 
                                    hour12: false, 
                                    timeZone: 'UTC' // <--- ESTO EVITA LA RESTA DOBLE DE HORAS
                                })}
                             </p>
                        </div>
                    </div>
                 ))
              )}
            </div>
        </div>

      </div>
    </div>
  );
}