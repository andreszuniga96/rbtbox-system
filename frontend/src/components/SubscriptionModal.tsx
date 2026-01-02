import { useState, useEffect } from 'react';
import { User, Plan } from '../types';
import { X, Calendar, CreditCard, Banknote, Ticket, Clock, ShieldCheck, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  plans: Plan[];
}

interface PlanDetails {
  id: number;
  name: string;
  price: number;
  duration_days: number;
  session_limit: number | null;
  description?: string;
}

export default function SubscriptionModal({ isOpen, onClose, user, plans }: Props) {
  const [selectedPlanId, setSelectedPlanId] = useState<number | string>("");
  const [paymentMethod, setPaymentMethod] = useState<'Efectivo' | 'Transferencia' | 'Tarjeta'>('Efectivo');
  const [paymentDate, setPaymentDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [calculatedEndDate, setCalculatedEndDate] = useState<string>("");

  // Inicializar fecha
  useEffect(() => {
    if (isOpen && user) {
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      setPaymentDate(`${year}-${month}-${day}`);
      setSelectedPlanId("");
      setPaymentMethod('Efectivo');
      setShowConfirm(false);
    }
  }, [isOpen, user]);

  // Calcular fecha de vencimiento cuando se selecciona un plan
  useEffect(() => {
    if (selectedPlanId && paymentDate) {
      const selectedPlan = plans.find(p => p.id === Number(selectedPlanId));
      if (selectedPlan?.duration_days) {
        const startDate = new Date(paymentDate);
        const endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + selectedPlan.duration_days);
        
        const year = endDate.getFullYear();
        const month = String(endDate.getMonth() + 1).padStart(2, '0');
        const day = String(endDate.getDate()).padStart(2, '0');
        setCalculatedEndDate(`${year}-${month}-${day}`);
      } else {
        setCalculatedEndDate("");
      }
    }
  }, [selectedPlanId, paymentDate, plans]);

  if (!isOpen || !user) return null;

  const selectedPlan = plans.find(p => p.id === Number(selectedPlanId));

  const handleConfirmSale = async () => {
    if (!selectedPlanId) {
      toast.warning("Por favor selecciona un plan");
      return;
    }

    setLoading(true);
    const token = localStorage.getItem('rbt_token');

    try {
      const response = await fetch('http://127.0.0.1:8000/subscriptions/', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({
          user_id: user.id,
          plan_id: Number(selectedPlanId),
          start_date: paymentDate,
          payment_method: paymentMethod
        }),
      });

      if (response.ok) {
        toast.success(`¡Venta registrada exitosamente!`, { 
          description: `${user.first_name} ahora tiene acceso al ${selectedPlan?.name}.`,
          duration: 4000,
          icon: '🎉'
        });
        
        // Cerrar modal después de éxito
        setTimeout(() => {
          onClose();
          // Recargar datos después de 1 segundo
          setTimeout(() => window.location.reload(), 1000);
        }, 1500);
        
      } else {
        if (response.status === 401) {
          toast.error("Sesión expirada", { 
            description: "Por favor inicia sesión de nuevo.",
            icon: '🔐'
          });
          localStorage.removeItem('rbt_token');
          window.location.href = '/login';
          return;
        }
        
        const error = await response.json();
        toast.error("Error al registrar la venta", { 
          description: error.detail || "Por favor intenta nuevamente.",
          icon: '❌'
        });
      }
    } catch (err) {
      toast.error("Error de conexión", { 
        description: "No se pudo conectar con el servidor. Verifica tu conexión.",
        icon: '📡'
      });
    } finally {
      setLoading(false);
      setShowConfirm(false);
    }
  };

  const handleSell = () => {
    if (!selectedPlanId) {
      toast.warning("Selecciona un plan para continuar");
      return;
    }
    setShowConfirm(true);
  };

  const renderPaymentMethodButton = (method: 'Efectivo' | 'Transferencia' | 'Tarjeta', label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => setPaymentMethod(method)}
      className={`flex-1 flex flex-col items-center justify-center gap-1 text-xs font-bold py-3 rounded-lg transition-all ${
        paymentMethod === method
          ? method === 'Efectivo' ? 'bg-green-600/20 text-green-400 border-2 border-green-500' :
            method === 'Transferencia' ? 'bg-blue-600/20 text-blue-400 border-2 border-blue-500' :
            'bg-purple-600/20 text-purple-400 border-2 border-purple-500'
          : 'bg-gray-700/50 text-gray-400 border border-gray-600 hover:border-gray-500 hover:text-gray-300'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  const renderPlanCard = (plan: Plan) => (
    <div 
      key={plan.id}
      className={`p-4 rounded-xl border-2 cursor-pointer transition-all hover:scale-[1.02] ${
        selectedPlanId === plan.id
          ? plan.session_limit 
            ? 'border-amber-500 bg-amber-900/10' 
            : 'border-blue-500 bg-blue-900/10'
          : 'border-gray-700 bg-gray-800/30 hover:border-gray-600'
      }`}
      onClick={() => setSelectedPlanId(plan.id)}
    >
      <div className="flex justify-between items-start mb-2">
        <div>
          <h4 className="font-bold text-white">{plan.name}</h4>
          <p className="text-sm text-gray-400">{plan.name || plan.name}</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-black text-white">${plan.price.toLocaleString()}</div>
          <div className="text-xs text-gray-500">COP</div>
        </div>
      </div>
      
      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2 text-sm">
          <Clock size={14} className="text-gray-500" />
          <span className="text-gray-400">{plan.duration_days} días</span>
        </div>
        
        {plan.session_limit ? (
          <div className="flex items-center gap-2 text-sm">
            <Ticket size={14} className="text-amber-500" />
            <span className="text-amber-400">{plan.session_limit} sesiones</span>
            <span className="text-xs text-gray-500 ml-auto">(Tiquetera)</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <Calendar size={14} className="text-blue-500" />
            <span className="text-blue-400">Acceso ilimitado</span>
            <span className="text-xs text-gray-500 ml-auto">(Mensualidad)</span>
          </div>
        )}
      </div>
      
      {selectedPlanId === plan.id && (
        <div className="mt-3 pt-3 border-t border-gray-700">
          <div className="flex items-center gap-2 text-green-400 text-sm">
            <ShieldCheck size={14} />
            <span>Seleccionado</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-gradient-to-b from-gray-900 to-gray-800 rounded-2xl border border-gray-700 shadow-2xl w-full max-w-2xl overflow-hidden">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-gray-900 to-gray-800 p-6 border-b border-gray-700">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-black text-white">Nueva Venta - Asignar Plan</h2>
              <p className="text-gray-400 text-sm mt-1">
                Atleta: <span className="text-red-400 font-bold uppercase">{user.first_name} {user.last_name}</span>
                <span className="ml-4 text-gray-500">ID: {user.id}</span>
              </p>
            </div>
            <button 
              onClick={onClose}
              className="text-gray-500 hover:text-white transition-colors p-2 hover:bg-gray-700 rounded-lg"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          
          {/* Selección de Planes */}
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-3">
              Selecciona el Plan a Vender
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto p-1">
              {plans.map(renderPlanCard)}
            </div>
          </div>

          {/* Información del Plan Seleccionado */}
          {selectedPlan && (
            <div className="bg-gray-800/50 p-5 rounded-xl border border-gray-700 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldCheck size={20} className="text-green-400" />
                  Resumen del Plan
                </h4>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  selectedPlan.session_limit 
                    ? 'bg-amber-900/30 text-amber-400 border border-amber-700'
                    : 'bg-blue-900/30 text-blue-400 border border-blue-700'
                }`}>
                  {selectedPlan.session_limit ? '🎫 PLAN POR SESIONES' : '📅 PLAN MENSUALIDAD'}
                </span>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Duración:</span>
                    <span className="text-white font-medium">{selectedPlan.duration_days} días</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Sesiones incluidas:</span>
                    <span className={`font-bold ${
                      selectedPlan.session_limit ? 'text-amber-400' : 'text-blue-400'
                    }`}>
                      {selectedPlan.session_limit || 'Ilimitadas'}
                    </span>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Fecha inicio:</span>
                    <span className="text-white font-mono">{paymentDate}</span>
                  </div>
                  {calculatedEndDate && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Fecha vencimiento:</span>
                      <span className="text-white font-mono">{calculatedEndDate}</span>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Precio */}
              <div className="pt-4 border-t border-gray-700">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-gray-400">Total a cobrar:</span>
                    <p className="text-sm text-gray-500">IVA incluido</p>
                  </div>
                  <div className="text-right">
                    <div className="text-4xl font-black text-white">${selectedPlan.price.toLocaleString()}</div>
                    <div className="text-sm text-gray-400">Pesos Colombianos</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Fecha y Método de Pago */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2 flex items-center gap-1">
                <Calendar size={14}/> Fecha de Pago
              </label>
              <input 
                type="date" 
                required
                className="w-full bg-gray-700 text-white border border-gray-600 rounded-lg p-3 focus:ring-2 focus:ring-red-600 outline-none transition-colors"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
              />
              <p className="text-xs text-gray-500 mt-1">Fecha en que se realiza el pago</p>
            </div>
            
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">
                Medio de Pago
              </label>
              <div className="grid grid-cols-3 gap-2">
                {renderPaymentMethodButton('Efectivo', 'Efectivo', <Banknote size={18} />)}
                {renderPaymentMethodButton('Transferencia', 'Transferencia', <CreditCard size={18} />)}
                {renderPaymentMethodButton('Tarjeta', 'Tarjeta', <CreditCard size={18} />)}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                {paymentMethod === 'Efectivo' ? '💵 Pago en efectivo en caja' :
                 paymentMethod === 'Transferencia' ? '🏦 Transferencia bancaria' :
                 '💳 Pago con tarjeta débito/crédito'}
              </p>
            </div>
          </div>

          {/* Información Importante */}
          <div className="bg-gradient-to-r from-blue-900/20 to-blue-800/10 border border-blue-700/30 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <AlertCircle size={20} className="text-blue-400 mt-0.5" />
              <div>
                <h5 className="text-white font-bold text-sm mb-1">Información Importante</h5>
                <ul className="text-gray-400 text-sm space-y-1">
                  <li>• El acceso biométrico se activará inmediatamente después de confirmar la venta</li>
                  <li>• Para planes por sesiones, el sistema restará automáticamente cada acceso</li>
                  <li>• El atleta recibirá notificación de su nueva suscripción</li>
                  <li>• El registro es irreversible, verifique los datos antes de confirmar</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Footer - Botones */}
        <div className="p-6 pt-0 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-bold transition-colors duration-200"
            disabled={loading}
          >
            Cancelar
          </button>
          
          <button
            onClick={showConfirm ? handleConfirmSale : handleSell}
            disabled={loading || !selectedPlanId}
            className={`flex-[2] px-4 py-3 text-white font-bold rounded-lg transition-all duration-200 flex justify-center items-center gap-2 ${
              loading 
                ? 'bg-gray-700 cursor-not-allowed' 
                : showConfirm
                  ? 'bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 shadow-lg'
                  : 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 shadow-lg hover:shadow-red-900/30'
            }`}
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>Procesando...</span>
              </>
            ) : showConfirm ? (
              <>
                <ShieldCheck size={18} />
                <span>CONFIRMAR VENTA DEFINITIVA</span>
              </>
            ) : (
              <>
                <span className="text-lg">🚀</span>
                <span>CONFIRMAR VENTA</span>
              </>
            )}
          </button>
        </div>

        {/* Confirmación Modal */}
        {showConfirm && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 animate-fade-in">
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-md w-full">
              <div className="text-center mb-6">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-red-500 to-orange-500 flex items-center justify-center">
                  <ShieldCheck size={32} className="text-white" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Confirmar Venta</h3>
                <p className="text-gray-400">
                  ¿Estás seguro de registrar la venta del plan <span className="text-white font-bold">{selectedPlan?.name}</span> a <span className="text-red-400 font-bold">{user.first_name} {user.last_name}</span> por <span className="text-green-400 font-bold">${selectedPlan?.price.toLocaleString()}</span>?
                </p>
              </div>
              
              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Método de pago:</span>
                  <span className="text-white font-medium">{paymentMethod}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Fecha de inicio:</span>
                  <span className="text-white font-medium">{paymentDate}</span>
                </div>
                {calculatedEndDate && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Fecha de vencimiento:</span>
                    <span className="text-white font-medium">{calculatedEndDate}</span>
                  </div>
                )}
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirm(false)}
                  className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors"
                >
                  Revisar
                </button>
                <button
                  onClick={handleConfirmSale}
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-lg font-bold transition-all flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      <span>Procesando...</span>
                    </>
                  ) : (
                    <>
                      <span>✅</span>
                      <span>Sí, Confirmar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}