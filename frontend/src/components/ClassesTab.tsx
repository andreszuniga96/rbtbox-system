import { useState, useEffect } from 'react';
import { Clock, Users, PlusCircle, Dumbbell, Trash2, Edit, X, Save, Calendar, Search } from 'lucide-react';
import { User } from '../types';
import { Toaster, toast } from 'sonner';
import API_URL from '../api_config'; // <--- Importar

interface ClassSession {
  id: number;
  name: string;
  coach_name: string;
  date_time: string;
  capacity: number;
  booked_count: number;
}

export default function ClassesTab() {
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Estado del usuario actual
  const [currentUser, setCurrentUser] = useState<{ role: string, sub: string } | null>(null);
  
  // Estado para edición
  const [editingId, setEditingId] = useState<number | null>(null);
  
  // Formulario (Dual: Crear / Editar)
  const [formData, setFormData] = useState({
    name: "WOD Crossfit",
    coach_name: "",
    date_time: "",
    capacity: 20
  });

  // 1. Cargar Token y Datos Iniciales
  useEffect(() => {
    const token = localStorage.getItem('rbt_token');
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            setCurrentUser(payload);
        } catch (e) { console.error("Error token"); }
    }
    fetchClasses();
    fetchUsers();
  }, []);

  // --- FETCHERS ---
  const fetchClasses = async () => {
    setLoading(true);
    try {
        const res = await fetch('${API_URL}/classes/');
        if (!res.ok) throw new Error("Error al cargar clases");
        const data = await res.json();
        
        // Ordenar cronológicamente (antiguas arriba, nuevas abajo, o viceversa según prefieras)
        // Aquí ordenamos ascendente (fechas pasadas -> futuras)
        const sorted = Array.isArray(data) ? data.sort((a: ClassSession, b: ClassSession) => new Date(a.date_time).getTime() - new Date(b.date_time).getTime()) : [];
        setClasses(sorted); 
    } catch (error) {
        toast.error("Error cargando clases");
        setClasses([]);
    } finally {
        setLoading(false);
    }
  };
  
  const fetchUsers = async () => {
    const token = localStorage.getItem('rbt_token');
    try {
        const res = await fetch('${API_URL}/users/', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if(res.ok) {
            const data = await res.json();
            setUsers(Array.isArray(data) ? data : []);
        }
    } catch (error) { console.error(error); }
  };

  const coachesList = users.filter(u => u.role === 'admin' || u.role === 'coach');

  // --- GESTIÓN DE CLASES ---

  const handleEditClick = (cls: ClassSession) => {
    setEditingId(cls.id);
    const date = new Date(cls.date_time);
    // Ajuste zona horaria para input
    const dateString = new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
    
    setFormData({
        name: cls.name,
        coach_name: cls.coach_name,
        date_time: dateString,
        capacity: cls.capacity
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({ name: "WOD Crossfit", coach_name: "", date_time: "", capacity: 20 });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('rbt_token');
    const method = editingId ? 'PUT' : 'POST';
    const url = editingId ? `http://127.0.0.1:8000/classes/${editingId}` : 'http://127.0.0.1:8000/classes/';

    try {
        const res = await fetch(url, {
            method: method,
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify(formData)
        });
        
        if (res.ok) {
            const updatedClass = await res.json();
            toast.success(editingId ? "Clase actualizada" : "Clase creada");
            
            // Actualización optimista de la lista
            if (editingId) {
                setClasses(prev => prev.map(c => c.id === updatedClass.id ? updatedClass : c));
            } else {
                setClasses(prev => [...prev, updatedClass].sort((a,b) => new Date(a.date_time).getTime() - new Date(b.date_time).getTime()));
            }
            handleCancelEdit(); 
        } else {
            const err = await res.json();
            toast.error("Error al guardar", { description: err.detail });
        }
    } catch (error) { toast.error("Error de conexión"); }
  };

  const handleDelete = async (id: number) => {
    if(!confirm("¿Eliminar esta clase del historial?")) return;
    const token = localStorage.getItem('rbt_token');
    try {
        const res = await fetch('${API_URL}/classes/${id}', {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if(res.ok) {
            toast.success("Clase eliminada");
            setClasses(prev => prev.filter(c => c.id !== id));
        }
    } catch (e) { toast.error("Error de conexión"); }
  };

  // --- AGRUPACIÓN POR FECHAS ---
  // Esta función agrupa las clases por día para mostrarlas en lista ordenada
  const groupedClasses = classes.reduce((groups, cls) => {
      // Usamos la fecha como clave YYYY-MM-DD
      const dateKey = cls.date_time.split('T')[0];
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(cls);
      return groups;
  }, {} as Record<string, ClassSession[]>);

  // Ordenamos las fechas (descendente para ver lo más nuevo primero, o ascendente para agenda)
  // Usaremos Descendente (Más nuevo arriba) para que el admin vea lo último creado/editado arriba.
  const sortedDateKeys = Object.keys(groupedClasses).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  return (
    <div className="space-y-8 animate-fade-in pb-10">
      <Toaster position="top-center" richColors theme="dark" />

      {/* --- FORMULARIO (SOLO ADMIN) --- */}
      {currentUser?.role === 'admin' && (
          <div className={`p-6 rounded-xl border shadow-lg transition-all ${editingId ? 'bg-yellow-900/10 border-yellow-600/50' : 'bg-gray-800 border-gray-700'}`}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    {editingId ? <Edit className="text-yellow-500" size={24} /> : <PlusCircle className="text-red-500" size={24} />}
                    <h3 className={`text-xl font-bold ${editingId ? 'text-yellow-500' : 'text-white'}`}>
                        {editingId ? "Editar Programación" : "Programar Nueva Clase"}
                    </h3>
                </div>
                {editingId && (
                    <button onClick={handleCancelEdit} className="text-xs flex items-center gap-1 text-gray-400 hover:text-white bg-gray-700 px-3 py-1 rounded">
                        <X size={14}/> Cancelar
                    </button>
                )}
            </div>
            
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div className="lg:col-span-1">
                  <label className="text-xs text-gray-400 uppercase font-bold">Nombre WOD</label>
                  <input type="text" placeholder="Ej: WOD Murph" className="w-full bg-gray-700 text-white p-2 rounded mt-1 border border-gray-600 focus:border-red-500 outline-none" 
                      value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
              </div>
              
              <div>
                  <label className="text-xs text-gray-400 uppercase font-bold">Coach</label>
                  <select 
                    className="w-full bg-gray-700 text-white p-2 rounded mt-1 border border-gray-600 focus:border-red-500 outline-none"
                    value={formData.coach_name} onChange={e => setFormData({...formData, coach_name: e.target.value})} required
                  >
                      <option value="">-- Seleccionar --</option>
                      {coachesList.map(c => (
                          <option key={c.id} value={`${c.first_name} ${c.last_name}`}>
                              {c.first_name} {c.last_name}
                          </option>
                      ))}
                      <option value="Staff RBT">Staff RBT</option>
                  </select>
              </div>

              <div>
                    <label className="text-xs text-gray-400 uppercase font-bold">Fecha y Hora</label>
                    <input type="datetime-local" className="w-full bg-gray-700 text-white p-2 rounded mt-1 border border-gray-600 focus:border-red-500 outline-none" 
                      value={formData.date_time} onChange={e => setFormData({...formData, date_time: e.target.value})} required />
              </div>

               {/* Cupos se mantiene interno por requerimiento de BD, pero visualmente discreto */}
               <div className="hidden">
                    <input type="number" value={formData.capacity} onChange={e => setFormData({...formData, capacity: Number(e.target.value)})} />
              </div>
                                                                    
              <button className={`w-full font-bold p-2.5 rounded transition-all shadow-lg flex items-center justify-center gap-2
                  ${editingId ? 'bg-yellow-600 hover:bg-yellow-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}`}>
                  {editingId ? <><Save size={18}/> Actualizar</> : <><PlusCircle size={18}/> Crear Clase</>}
              </button>
            </form>
          </div>
      )}

      {/* --- LISTADO POR DÍAS --- */}
      <div className="flex items-center gap-2 mb-4 mt-8">
        <Calendar className="text-red-500" />
        <h3 className="text-2xl font-black text-white uppercase italic">
            Agenda de Clases
        </h3>
      </div>

      {loading ? (
           <p className="text-gray-500 text-center animate-pulse mt-10">Cargando historial...</p>
      ) : classes.length === 0 ? (
           <div className="text-center py-12 bg-gray-800/30 rounded-xl border border-dashed border-gray-700">
               <Dumbbell className="mx-auto text-gray-600 mb-3" size={48} />
               <p className="text-gray-400">No hay clases registradas.</p>
           </div>
      ) : (
        <div className="space-y-8">
            {sortedDateKeys.map(dateKey => {
                const dateObj = new Date(dateKey + 'T12:00:00'); // Truco para evitar desfase de zona horaria al solo mostrar fecha
                const dayClasses = groupedClasses[dateKey].sort((a,b) => new Date(a.date_time).getTime() - new Date(b.date_time).getTime());
                const isToday = new Date().toISOString().split('T')[0] === dateKey;

                return (
                    <div key={dateKey} className="animate-fade-in-up">
                        {/* Encabezado del Día */}
                        <div className={`flex items-center gap-3 mb-3 pb-2 border-b ${isToday ? 'border-red-500' : 'border-gray-700'}`}>
                            <div className={`text-lg font-bold capitalize ${isToday ? 'text-red-500' : 'text-gray-400'}`}>
                                {dateObj.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}
                            </div>
                            {isToday && <span className="text-xs bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">HOY</span>}
                        </div>

                        {/* Lista de Clases del Día */}
                        <div className="grid grid-cols-1 gap-3">
                            {dayClasses.map(cls => (
                                <div key={cls.id} className="bg-gray-800 hover:bg-gray-750 border border-gray-700 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all group">
                                    
                                    {/* Info Principal */}
                                    <div className="flex items-start gap-4">
                                        <div className="bg-gray-900 p-3 rounded-lg text-center min-w-[70px] border border-gray-700">
                                            <Clock size={16} className="mx-auto text-blue-400 mb-1" />
                                            <span className="text-white font-bold text-sm">
                                                {new Date(cls.date_time).toLocaleTimeString('es-CO', { hour: '2-digit', minute:'2-digit', timeZone: 'UTC' })}
                                            </span>
                                        </div>
                                        <div>
                                            <h4 className="text-white font-bold text-lg group-hover:text-blue-400 transition-colors">
                                                {cls.name}
                                            </h4>
                                            <div className="flex items-center gap-4 mt-1 text-sm text-gray-400">
                                                <span className="flex items-center gap-1">
                                                    <Users size={14} /> Coach: {cls.coach_name}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Acciones (Solo Admin) */}
                                    {currentUser?.role === 'admin' && (
                                        <div className="flex items-center gap-2 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                            <button 
                                                onClick={() => handleEditClick(cls)}
                                                className="p-2 bg-yellow-600/20 text-yellow-500 hover:bg-yellow-600 hover:text-white rounded-lg transition-colors border border-yellow-600/30"
                                                title="Editar Clase"
                                            >
                                                <Edit size={18} />
                                            </button>
                                            <button 
                                                onClick={() => handleDelete(cls.id)}
                                                className="p-2 bg-red-600/20 text-red-500 hover:bg-red-600 hover:text-white rounded-lg transition-colors border border-red-600/30"
                                                title="Eliminar Clase"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
      )}
    </div>
  );
}