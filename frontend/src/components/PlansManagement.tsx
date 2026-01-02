import { useState, useEffect } from 'react';
import { Edit } from 'lucide-react';
import { Plan } from '../types';
import { toast } from 'sonner';

export default function PlansManagement() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<any>({});
  const token = localStorage.getItem('rbt_token');

  useEffect(() => {
    fetch('http://127.0.0.1:8000/plans/')
      .then(res => res.json())
      .then(data => setPlans(data));
  }, []);

  const handleSave = async (id: number) => {
    const res = await fetch(`http://127.0.0.1:8000/plans/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(editData)
    });
    if(res.ok) {
        toast.success("Tarifa actualizada");
        setEditingId(null);
        // Recargar
        const data = await (await fetch('http://127.0.0.1:8000/plans/')).json();
        setPlans(data);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
        <h2 className="text-3xl font-black text-white italic uppercase mb-6">Gestión de Tarifas</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {plans.map((plan) => (
                <div key={plan.id} className="bg-gray-800 rounded-xl border border-gray-700 p-6 shadow-lg relative group">
                    {editingId === plan.id ? (
                        <div className="space-y-3">
                            <input className="w-full bg-gray-700 text-white p-2 rounded" type="number" 
                                value={editData.price} onChange={e => setEditData({...editData, price: Number(e.target.value)})} placeholder="Precio"/>
                            <div className="flex items-center gap-2 text-sm text-gray-400">
                                <span>Días:</span>
                                <input className="w-20 bg-gray-700 text-white p-1 rounded" type="number" 
                                    value={editData.duration_days} onChange={e => setEditData({...editData, duration_days: Number(e.target.value)})}/>
                            </div>
                             <div className="flex items-center gap-2 text-sm text-gray-400">
                                <span>Sesiones:</span>
                                <input className="w-20 bg-gray-700 text-white p-1 rounded" type="number" 
                                    value={editData.session_limit || 0} onChange={e => setEditData({...editData, session_limit: Number(e.target.value) || null})}/>
                            </div>
                            <button onClick={() => handleSave(plan.id)} className="w-full bg-green-600 text-white font-bold p-2 rounded">Guardar</button>
                            <button onClick={() => setEditingId(null)} className="w-full bg-gray-600 text-white text-xs p-1 rounded">Cancelar</button>
                        </div>
                    ) : (
                        <>
                            <h3 className="text-xl font-bold text-white mb-2">{plan.name}</h3>
                            <div className="text-3xl font-extrabold text-white mb-4">${plan.price.toLocaleString()}</div>
                            <ul className="text-sm text-gray-400 space-y-2 pt-4 border-t border-gray-700">
                                <li>⏱️ {plan.duration_days} días vigencia</li>
                                <li>🏋️ {plan.session_limit === null ? "Ilimitadas" : `${plan.session_limit} Sesiones`}</li>
                            </ul>
                            <button 
                                onClick={() => { setEditingId(plan.id); setEditData(plan); }}
                                className="absolute top-4 right-4 text-gray-500 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                                <Edit size={18} />
                            </button>
                        </>
                    )}
                </div>
            ))}
        </div>
    </div>
  );
}