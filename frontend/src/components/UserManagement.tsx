import { useState, useEffect } from 'react';
import { User, UserCreate, Plan } from '../types';
import SubscriptionModal from './SubscriptionModal';
import StatsCards from './StatsCards';
import { 
  Edit, 
  Trash2, 
  Save, 
  UserPlus, 
  X, 
  Filter, 
  CheckCircle, 
  AlertCircle, 
  Calendar, 
  Banknote, 
  CreditCard, 
  Fingerprint, 
  Activity,
  ScanFace
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import API_URL from '../api_config'; // <--- Importar

export default function UserManagement() {
  // --- ESTADOS DE DATOS ---
  const [users, setUsers] = useState<User[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [stats, setStats] = useState(null);
  
  // --- ESTADOS DE INTERFAZ ---
  const [activeTab, setActiveTab] = useState<'athlete' | 'coach' | 'admin'>('athlete');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  
  // --- ESTADOS DE MODAL DE VENTA ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // --- TOKEN DE AUTH ---
  const token = localStorage.getItem('rbt_token');

  // --- ESTADO DEL FORMULARIO ---
  const [formData, setFormData] = useState<UserCreate>({
    national_id: '', 
    first_name: '', 
    last_name: '', 
    email: '', 
    phone: '', 
    eps: '', 
    emergency_contact_name: '', 
    emergency_contact_phone: '', 
    emergency_contact_email: '',
    role: 'athlete'
  });

  // --- CARGA INICIAL ---
  useEffect(() => {
    fetchUsers();
    fetchPlans();
    fetchStats();
  }, []);

  // ==========================================
  // 1. FETCHERS (OBTENCIÓN DE DATOS)
  // ==========================================

  const fetchStats = async () => {
    try {
        const res = await fetch('${API_URL}/dashboard/stats');
        const data = await res.json();
        setStats(data);
    } catch (error) { 
        console.error("Error cargando estadísticas", error); 
    }
  };

  const fetchPlans = async () => {
    try {
      const res = await fetch('${API_URL}/plans/');
      const data = await res.json();
      setPlans(Array.isArray(data) ? data : []);
    } catch (error) { 
        console.error("Error cargando planes", error); 
        toast.error("Error al cargar tarifas");
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch('${API_URL}/users/', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.status === 401) {
         toast.error("Tu sesión expiró");
         window.location.reload();
         return;
      }

      if (!res.ok) throw new Error("Error en servidor");

      const data = await res.json();
      // Ordenar por ID descendente para ver los nuevos primero
      const sortedData = Array.isArray(data) ? data.sort((a: User, b: User) => b.id - a.id) : [];
      setUsers(sortedData);
    } catch (error) { 
        console.error("Error usuarios", error);
        toast.error("No se pudo cargar el directorio de usuarios");
    }
  };

  // ==========================================
  // 2. LÓGICA BIOMÉTRICA MEJORADA
  // ==========================================

  const handleRegisterBiometric = async (user: User) => {
    // Mensaje inicial con instrucciones claras
    const toastId = toast.loading(
        <div className="space-y-2 min-w-[200px]">
            <div className="flex items-center gap-2 font-bold text-white">
                <ScanFace className="animate-pulse text-blue-400" />
                <span>Activando Lector...</span>
            </div>
            <div className="text-xs text-gray-300 bg-gray-800 p-2 rounded border border-gray-700">
                <p className="mb-1 font-bold text-yellow-500">INSTRUCCIONES:</p>
                <ol className="list-decimal pl-4 space-y-1">
                    <li>Coloque el dedo en el sensor.</li>
                    <li>Retire el dedo cuando parpadee.</li>
                    <li><span className="font-bold text-white">Repita 3 veces</span> hasta completar.</li>
                </ol>
            </div>
        </div>,
        { duration: Infinity } // Mantener visible hasta que responda
    );
    
    try {
        // Timeout de seguridad (60s)
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
            controller.abort();
            toast.dismiss(toastId);
            toast.error("Tiempo agotado: No se detectó huella.");
        }, 60000);

        // Llamada al Agente
        const res = await fetch('http://127.0.0.1:5000/enroll', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: user.id }),
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        const data = await res.json();
        
        // Limpiamos el toast de carga
        toast.dismiss(toastId);

        if (res.ok) {
            // Toast de éxito
            toast.success(
                <div className="flex flex-col gap-1">
                    <span className="font-bold text-lg">✅ ¡Huella Capturada!</span>
                    <span className="text-sm">Biometría asociada a {user.first_name}</span>
                </div>, 
                { duration: 4000 }
            );
            // Recargar lista para actualizar ícono
            fetchUsers(); 
        } else {
            toast.error("Error en captura", { description: data.error || "El sensor no respondió correctamente." });
        }
    } catch (e: any) {
        if (e.name !== 'AbortError') {
            toast.dismiss(toastId);
            console.error("Error Biometría:", e);
            toast.error("Agente Biométrico No Detectado", { 
                description: "Verifica que el programa del lector (agent) esté abierto." 
            });
        }
    }
  };

  // ==========================================
  // 3. ACCIONES CRUD
  // ==========================================

  const handleEdit = (user: User) => {
    setEditingId(user.id);
    setFormData({
        national_id: user.national_id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        phone: user.phone,
        eps: user.eps || '',
        emergency_contact_name: user.emergency_contact_name || '',
        emergency_contact_phone: user.emergency_contact_phone || '',
        emergency_contact_email: user.emergency_contact_email || '',
        role: user.role
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormData({ 
        national_id: '', first_name: '', last_name: '', email: '', phone: '',
        eps: '', emergency_contact_name: '', emergency_contact_phone: '', emergency_contact_email: '',
        role: 'athlete' 
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    const method = editingId ? 'PUT' : 'POST';
    const url = editingId 
        ? `http://127.0.0.1:8000/users/${editingId}`
        : 'http://127.0.0.1:8000/users/';

    try {
      const res = await fetch(url, {
        method: method,
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        toast.success(editingId ? "Datos actualizados correctamente" : "Usuario registrado con éxito");
        cancelEdit(); 
        fetchUsers(); 
        fetchStats(); 
      } else {
        const err = await res.json();
        toast.error("Error al guardar", { description: err.detail || "Verifica los datos obligatorios" });
      }
    } catch (error) { 
        toast.error("Error de conexión con el servidor"); 
    } finally { 
        setLoading(false); 
    }
  };  

  const handleDelete = async (id: number) => {
      if(!confirm("⚠️ ¿Estás seguro de eliminar este usuario?\n\nEsta acción borrará todo su historial.\nNo se puede deshacer.")) return;

      try {
          const res = await fetch('${API_URL}/users/${id}', {
              method: 'DELETE',
              headers: { 'Authorization': `Bearer ${token}` }
          });

          if(res.ok) {
            toast.success("Usuario eliminado del sistema");
            
            // INTENTO DE LIMPIAR HUELLA EN AGENTE LOCAL TAMBIÉN
            try {
                await fetch(`http://127.0.0.1:5000/clear-user/${id}`, { method: 'POST' });
            } catch(e) { console.log("Agente no disponible para limpieza local, omitiendo."); }

            fetchUsers();
            fetchStats();
          } else {
             toast.error("No se pudo eliminar el usuario");
          }
      } catch (error) { 
          toast.error("Error de conexión"); 
      }
  };

  const openSellModal = (user: User) => {
    setSelectedUser(user);
    setIsModalOpen(true);
  };

  const filteredUsers = users.filter(u => u.role === activeTab);

  return (
    <div className="space-y-8 animate-fade-in pb-10">
      
      {/* 1. TARJETAS DE ESTADÍSTICAS (KPIs) */}
      <StatsCards stats={stats} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* ==========================================
            SECCIÓN 1: FORMULARIO (Izquierda)
           ========================================== */}
        <div className={`p-6 rounded-xl border shadow-lg h-fit transition-all duration-300 ${editingId ? 'bg-yellow-900/10 border-yellow-600/50' : 'bg-gray-800 border-gray-700'}`}>
            
            {/* Header del Formulario */}
            <div className="flex justify-between items-center mb-6 pb-2 border-b border-gray-600">
                <h3 className={`text-xl font-bold flex items-center gap-2 ${editingId ? 'text-yellow-500' : 'text-white'}`}>
                    {editingId ? <Edit size={20}/> : <UserPlus size={20}/>}
                    {editingId ? "Editando Usuario" : "Registrar Nuevo"}
                </h3>
                {editingId && (
                    <button onClick={cancelEdit} className="text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded text-white flex items-center gap-1 transition-colors">
                        <X size={14}/> Cancelar
                    </button>
                )}
            </div>

            {/* Inputs */}
            <form onSubmit={handleSubmit} className="space-y-4">
            
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs text-gray-400 uppercase font-bold ml-1">Cédula *</label>
                        <input type="text" placeholder="Ej: 1085..." required 
                            className="w-full bg-gray-700 text-white p-2.5 rounded border border-gray-600 focus:border-red-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed" 
                            disabled={!!editingId} 
                            value={formData.national_id} onChange={e => setFormData({...formData, national_id: e.target.value})} />
                    </div>
                    <div>
                        <label className="text-xs text-gray-400 uppercase font-bold ml-1">EPS</label>
                        <input type="text" placeholder="Ej: Sura" 
                            className="w-full bg-gray-700 text-white p-2.5 rounded border border-gray-600 focus:border-red-500 outline-none" 
                            value={formData.eps} onChange={e => setFormData({...formData, eps: e.target.value})} />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs text-gray-400 uppercase font-bold ml-1">Nombres *</label>
                        <input type="text" placeholder="Ej: Juan" required className="w-full bg-gray-700 text-white p-2.5 rounded border border-gray-600 focus:border-red-500 outline-none" 
                            value={formData.first_name} onChange={e => setFormData({...formData, first_name: e.target.value})} />
                    </div>
                    <div>
                        <label className="text-xs text-gray-400 uppercase font-bold ml-1">Apellidos *</label>
                        <input type="text" placeholder="Ej: Pérez" required className="w-full bg-gray-700 text-white p-2.5 rounded border border-gray-600 focus:border-red-500 outline-none" 
                            value={formData.last_name} onChange={e => setFormData({...formData, last_name: e.target.value})} />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                        <label className="text-xs text-gray-400 uppercase font-bold ml-1">Email *</label>
                        <input type="email" placeholder="usuario@email.com" required className="w-full bg-gray-700 text-white p-2.5 rounded border border-gray-600 focus:border-red-500 outline-none" 
                            value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                    </div>
                    <div className="col-span-2">
                        <label className="text-xs text-gray-400 uppercase font-bold ml-1">Celular *</label>
                        <input type="text" placeholder="300 123 4567" required className="w-full bg-gray-700 text-white p-2.5 rounded border border-gray-600 focus:border-red-500 outline-none" 
                            value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                    </div>
                </div>

                {/* Sección Emergencia */}
                <div className="pt-4 border-t border-gray-700">
                    <p className="text-xs text-red-400 mb-3 font-bold uppercase tracking-wider flex items-center gap-1">
                        <Activity size={14}/> Contacto de Emergencia
                    </p>
                    <div className="space-y-3">
                        <input type="text" placeholder="Nombre Completo Contacto" className="w-full bg-gray-700 text-white p-2.5 rounded text-sm border border-gray-600 focus:border-red-500 outline-none" 
                            value={formData.emergency_contact_name} onChange={e => setFormData({...formData, emergency_contact_name: e.target.value})} />
                        
                        <div className="grid grid-cols-2 gap-3">
                            <input type="text" placeholder="Tel. Emergencia" className="w-full bg-gray-700 text-white p-2.5 rounded text-sm border border-gray-600 focus:border-red-500 outline-none" 
                                value={formData.emergency_contact_phone} onChange={e => setFormData({...formData, emergency_contact_phone: e.target.value})} />
                            <input type="email" placeholder="Email (Opcional)" className="w-full bg-gray-700 text-white p-2.5 rounded text-sm border border-gray-600 focus:border-red-500 outline-none" 
                                value={formData.emergency_contact_email} onChange={e => setFormData({...formData, emergency_contact_email: e.target.value})} />
                        </div>
                    </div>
                </div>

                {/* Rol */}
                <div className="pt-2">
                    <label className="text-xs text-gray-400 uppercase font-bold ml-1">Rol en el Sistema</label>
                    <select className="w-full bg-gray-700 text-white p-3 rounded mt-1 border border-gray-600 focus:border-red-500 outline-none cursor-pointer" 
                        value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                        <option value="athlete">Atleta (Cliente)</option>
                        <option value="coach">Coach (Entrenador)</option>
                        <option value="admin">Administrador (Total)</option>
                    </select>
                </div>

                {/* Botón Submit */}
                <button disabled={loading} className={`w-full font-bold py-3.5 rounded-lg transition-all shadow-lg flex justify-center items-center gap-2 mt-4
                    ${editingId ? 'bg-yellow-600 hover:bg-yellow-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}
                    disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-red-900/30`}>
                    {loading ? (
                        <span className="animate-pulse">Procesando...</span>
                    ) : (
                        editingId ? <><Save size={18}/> Actualizar Datos</> : <><UserPlus size={18}/> Registrar Usuario</>
                    )}
                </button>
            </form>
        </div>

        {/* ==========================================
            SECCIÓN 2: LISTA DE USUARIOS (Derecha)
           ========================================== */}
        <div className="lg:col-span-2 bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-lg flex flex-col h-full min-h-[600px]">
            
            {/* Header con Pestañas */}
            <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4 border-b border-gray-700 pb-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Filter className="text-red-500" /> Directorio de Usuarios
                    <span className="text-xs bg-gray-700 text-gray-300 px-2 py-0.5 rounded-full ml-2">{filteredUsers.length}</span>
                </h3>
                
                <div className="flex bg-gray-900 p-1.5 rounded-lg shadow-inner">
                    {['athlete', 'coach', 'admin'].map(role => (
                        <button 
                            key={role}
                            onClick={() => setActiveTab(role as any)} 
                            className={`px-5 py-2 rounded-md text-sm font-bold capitalize transition-all duration-200
                                ${activeTab === role 
                                    ? (role === 'admin' ? 'bg-purple-600 text-white shadow-lg' : role === 'coach' ? 'bg-yellow-600 text-white shadow-lg' : 'bg-red-600 text-white shadow-lg') 
                                    : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                        >
                            {role === 'athlete' ? 'Atletas' : role === 'coach' ? 'Coaches' : 'Admins'}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tabla */}
            <div className="overflow-x-auto flex-1 custom-scrollbar">
            <table className="w-full text-left text-gray-300 border-collapse">
                <thead className="text-xs uppercase bg-gray-900/50 text-gray-400 sticky top-0 z-10">
                <tr>
                    <th className="px-4 py-4 rounded-tl-lg font-bold text-red-400">Cédula / Nombre</th>
                    
                    {/* Columnas dinámicas */}
                    <th className="px-4 py-4 text-center">Bio</th>
                    {activeTab === 'athlete' && <th className="px-4 py-4 text-center">Estado Plan</th>}
                    {activeTab === 'athlete' && <th className="px-4 py-4 text-center">Fechas</th>}
                    {activeTab === 'athlete' && <th className="px-4 py-4 text-center">Último Pago</th>}
                    
                    <th className="px-4 py-4 text-center rounded-tr-lg">Acciones</th>
                </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/50">
                {filteredUsers.length === 0 ? (
                    <tr>
                        <td colSpan={activeTab === 'athlete' ? 6 : 4} className="text-center py-20 text-gray-500 italic bg-gray-800/30">
                            <div className="flex flex-col items-center">
                                <Filter size={40} className="mb-2 opacity-20"/>
                                No hay usuarios con el rol "{activeTab}" registrados.
                            </div>
                        </td>
                    </tr>
                ) : (
                    filteredUsers.map((user) => {
                        // Lógica segura de datos (Safe Access)
                        const subscriptions = (user as any).subscriptions || [];
                        const activeSub = subscriptions.find((sub: any) => sub.status === 'Active');
                        
                        const payments = (user as any).payments || [];
                        const lastPayment = payments.length > 0 ? payments[payments.length - 1] : null;
                        
                        // Revisión de huellas: asume que 'fingerprints' es un array en el objeto user
                        const fingerprints = (user as any).fingerprints || [];
                        const hasFingerprint = fingerprints.length > 0;

                        return (
                        <tr key={user.id} className="hover:bg-gray-700/30 transition-colors group border-b border-gray-700/30 last:border-0">
                            
                            {/* INFO USUARIO */}
                            <td className="px-4 py-4 align-middle">
                                <div className="font-bold text-white text-base group-hover:text-red-400 transition-colors">{user.first_name} {user.last_name}</div>
                                <div className="text-xs text-gray-500 font-mono mt-1 flex items-center gap-2">
                                    <span className="bg-gray-700 px-1.5 rounded text-gray-300">🆔 {user.national_id}</span>
                                    {user.phone && <span>📞 {user.phone}</span>}
                                </div>
                            </td>
                            
                            {/* BIOMETRÍA - BOTÓN CENTRAL */}
                            <td className="px-4 py-4 text-center align-middle">
                                <button 
                                    onClick={() => handleRegisterBiometric(user)}
                                    className={`mx-auto p-2 rounded-full transition-all duration-300 border relative group/fp
                                        ${hasFingerprint 
                                            ? 'text-green-400 bg-green-900/20 border-green-800 hover:bg-green-900/40' 
                                            : 'text-gray-500 bg-gray-700/30 border-transparent hover:text-white hover:bg-gray-600'}`}
                                    title={hasFingerprint ? "Huella Registrada (Click para re-scanear)" : "Click para Registrar Huella"}
                                >
                                    <Fingerprint size={20} />
                                    {hasFingerprint && (
                                        <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-gray-800"></div>
                                    )}
                                </button>
                            </td>

                            {/* ESTADO DEL PLAN (Solo Atletas) */}
                            {activeTab === 'athlete' && (
                                <td className="px-4 py-4 text-center align-middle">
                                    {activeSub ? (
                                        <div className="flex flex-col items-center animate-fade-in">
                                            <span className="bg-green-500/10 text-green-400 text-[11px] font-bold px-3 py-1 rounded-full border border-green-500/20 flex items-center gap-1.5 shadow-sm mb-1">
                                                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                                                {activeSub.plan?.name || "Activo"}
                                            </span>
                                            {activeSub.sessions_remaining !== null && (
                                                <span className="text-[10px] text-gray-400">Quedan: {activeSub.sessions_remaining} clases</span>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex justify-center">
                                            <span className="text-gray-500 text-[11px] italic flex items-center gap-1 border border-gray-700 bg-gray-800 px-3 py-1 rounded-full">
                                                <AlertCircle size={12} /> Sin Plan
                                            </span>
                                        </div>
                                    )}
                                </td>
                            )}

                            {/* FECHAS (Solo Atletas) */}
                            {activeTab === 'athlete' && (
                                <td className="px-4 py-4 text-center text-xs align-middle">
                                    {activeSub ? (
                                        <div className="space-y-1">
                                            <div className="text-gray-400 flex items-center gap-1.5 justify-center" title="Fecha Inicio">
                                                <Calendar size={12} className="text-blue-400"/> 
                                                {new Date(activeSub.start_date).toLocaleDateString()}
                                            </div>
                                            <div className="text-gray-300 font-bold flex items-center gap-1.5 justify-center" title="Fecha Vencimiento">
                                                <Calendar size={12} className="text-red-400"/> 
                                                {new Date(activeSub.end_date).toLocaleDateString()}
                                            </div>
                                        </div>
                                    ) : <span className="text-gray-700 block text-center">-</span>}
                                </td>
                            )}

                            {/* MÉTODO DE PAGO (Solo Atletas) */}
                            {activeTab === 'athlete' && (
                                <td className="px-4 py-4 text-center text-xs align-middle">
                                    {lastPayment ? (
                                        <div className="flex flex-col items-center gap-1">
                                            {lastPayment.payment_method === 'Transferencia' ? (
                                                <span className="bg-blue-900/30 text-blue-300 px-2 py-0.5 rounded border border-blue-800/50 flex items-center gap-1" title="Transferencia">
                                                    <CreditCard size={12}/> Transf.
                                                </span>
                                            ) : (
                                                <span className="bg-green-900/30 text-green-300 px-2 py-0.5 rounded border border-green-800/50 flex items-center gap-1" title="Efectivo">
                                                    <Banknote size={12}/> Efec.
                                                </span>
                                            )}
                                            <span className="text-[10px] text-gray-500">
                                                {new Date(lastPayment.date).toLocaleDateString()}
                                            </span>
                                        </div>
                                    ) : <span className="text-gray-600 block text-center">-</span>}
                                </td>
                            )}

                            {/* ACCIONES */}
                            <td className="px-4 py-4 text-center align-middle">
                                <div className="flex items-center justify-center gap-2">
                                    
                                    {/* Botón Vender (Solo si es Atleta y NO tiene plan activo) */}
                                    {activeTab === 'athlete' && (
                                        !activeSub ? (
                                            <button 
                                                onClick={() => openSellModal(user)}
                                                className="bg-green-600 hover:bg-green-500 text-white px-3 py-1.5 rounded text-xs font-bold shadow-lg shadow-green-900/20 transition-all hover:-translate-y-0.5 flex items-center gap-1"
                                                title="Vender Nueva Suscripción"
                                            >
                                                <span>💲</span> <span className="hidden xl:inline">Vender</span>
                                            </button>
                                        ) : (
                                            <div className="w-16"></div> 
                                        )
                                    )}

                                    <div className="h-6 w-px bg-gray-700 mx-1"></div>

                                    <button 
                                        onClick={() => handleEdit(user)}
                                        className="p-2 bg-blue-500/10 text-blue-400 hover:bg-blue-600 hover:text-white rounded-lg transition-all"
                                        title="Editar Usuario"
                                    >
                                        <Edit size={16} />
                                    </button>
                                    
                                    <button 
                                        onClick={() => handleDelete(user.id)}
                                        className="p-2 bg-red-500/10 text-red-400 hover:bg-red-600 hover:text-white rounded-lg transition-all"
                                        title="Eliminar Usuario"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </td>
                        </tr>
                        );
                    })
                )}
                </tbody>
            </table>
            </div>
        </div>
      </div>

      {/* MODAL DE VENTA */}
      <SubscriptionModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        user={selectedUser}
        plans={plans}
      />
    </div>
  );
}