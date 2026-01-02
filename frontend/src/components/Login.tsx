import { useState } from 'react';
import { Toaster, toast } from 'sonner';
import { Eye, EyeOff, Lock, User, Phone, Mail, CheckCircle, ShieldCheck } from 'lucide-react'; 
import logo from '../assets/logo.png';
import API_URL from '../api_config'; // <--- Importar

interface Props {
  onLoginSuccess: (token: string, role: string, name: string) => void;
}

export default function Login({ onLoginSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [loading, setLoading] = useState(false);
  
  // Estado para alternar visibilidad de contraseña
  const [showPassword, setShowPassword] = useState(false);

  // Estados Formulario Login
  const [cedula, setCedula] = useState('');
  const [password, setPassword] = useState('');

  // Estados Registro Admin
  const [regData, setRegData] = useState({
    national_id: '', first_name: '', last_name: '', email: '', phone: '',
    eps: '', emergency_contact_name: '', emergency_contact_phone: '', emergency_contact_email: '',
    password: '', confirmPassword: ''
  });

  // Estados Recuperación
  const [recoverData, setRecoverData] = useState({
    national_id: '',
    phone: '',
    new_password: ''
  });

  // --- LÓGICA LOGIN ---
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const formData = new URLSearchParams();
    formData.append('username', cedula);
    formData.append('password', password);

    try {
      const res = await fetch(`${API_URL}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        const payload = JSON.parse(atob(data.access_token.split('.')[1]));
        
        // --- MEJORA VISUAL: TOAST PERSONALIZADO ---
        toast.custom((t) => (
            <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 flex items-start gap-4 shadow-2xl min-w-[300px]">
                <div className="bg-green-900/30 p-2 rounded-full">
                    <ShieldCheck size={24} className="text-green-400" />
                </div>
                <div>
                    <h3 className="text-white font-bold text-lg">¡Bienvenido al Box!</h3>
                    <p className="text-gray-400 text-sm mt-1">
                        Hola, <span className="text-white font-semibold">{payload.name}</span>. 💪
                        <br/>Sistema listo para operar.
                    </p>
                </div>
            </div>
        ), { duration: 4000 });

        // Pequeña pausa para que se vea el mensaje antes de redirigir
        setTimeout(() => {
            onLoginSuccess(data.access_token, payload.role, payload.name); 
        }, 1500);

      } else {
        toast.error("Acceso Denegado", {
            description: "La cédula o la contraseña no son correctas.",
            duration: 4000
        });
      }
    } catch (err) {
      toast.error("Error de Conexión", { description: "No se pudo contactar con el servidor." });
    } finally {
      setLoading(false);
    }
  };

  // --- LÓGICA REGISTRO DIRECTO ---
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if(regData.password !== regData.confirmPassword) return toast.error("Las contraseñas no coinciden");

    // Bypass automático
    const payload = {
        national_id: regData.national_id,
        first_name: regData.first_name,
        last_name: regData.last_name,
        email: regData.email,
        phone: regData.phone,
        eps: regData.eps || null,
        emergency_contact_name: regData.emergency_contact_name || null,
        emergency_contact_phone: regData.emergency_contact_phone || null,
        emergency_contact_email: regData.emergency_contact_email || null,
        password: regData.password,
        role: 'admin',
        verification_code: "AUTO-REG" 
    };

    try {
        const res = await fetch(`${API_URL}/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if(res.ok) {
            // MEJORA: Toast en lugar de Alert
            toast.success("¡Registro Exitoso!", {
                description: "Administrador creado correctamente. Inicia sesión.",
                duration: 5000,
                icon: <CheckCircle className="text-green-500" />
            });

            setRegData({
                national_id: '', first_name: '', last_name: '', email: '', phone: '',
                eps: '', emergency_contact_name: '', emergency_contact_phone: '', emergency_contact_email: '',
                password: '', confirmPassword: ''
            });
            setMode('login');
        } else {
            const err = await res.json();
            const message = Array.isArray(err.detail) ? `Error: ${err.detail[0].msg}` : err.detail;
            toast.error("No se pudo registrar", { description: message });
        }
    } catch (error) {
        toast.error("Error de conexión");
    }
  };

  // --- LÓGICA RECUPERAR ---
  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverData.national_id || !recoverData.phone || !recoverData.new_password) {
        return toast.warning("Completa todos los campos");
    }

    try {
        const res = await fetch(`${API_URL}/token`, { 
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(recoverData)
        });

        if(res.ok) {
            // MEJORA: Toast en lugar de Alert
            toast.success("Contraseña Actualizada", {
                description: "Tu clave ha sido restablecida. Intenta ingresar ahora.",
                duration: 5000
            });
            setMode('login');
            setRecoverData({ national_id: '', phone: '', new_password: '' });
        } else {
            toast.error("Verificación Fallida", { description: "Los datos ingresados no coinciden con nuestros registros." });
        }
    } catch (e) {
        toast.error("Error de conexión");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[url('https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center relative">
      <div className="absolute inset-0 bg-black/85 backdrop-blur-sm"></div>
      <Toaster position="top-right" richColors theme="dark" />

      <div className="relative z-10 w-full max-w-lg bg-[#0f1115] border border-gray-800 p-8 rounded-2xl shadow-2xl animate-fade-in">
        
        <div className="flex flex-col items-center mb-6">
          <img src={logo} alt="RBT Logo" className="w-24 h-24 object-contain mb-2 drop-shadow-[0_0_15px_rgba(220,38,38,0.6)]" />
          <h1 className="text-3xl font-black text-white uppercase italic tracking-wider">RBT <span className="text-red-600">BOX</span></h1>
          <p className="text-gray-500 text-sm mt-1">
            {mode === 'login' && "Sistema de Gestión Deportiva"}
            {mode === 'register' && "Registro de Administrador"}
            {mode === 'recover' && "Restablecer Contraseña"}
          </p>
        </div>

        {/* --- VISTA LOGIN --- */}
        {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-5">
                <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <User className="text-gray-500" size={18} />
                    </div>
                    <input type="text" required 
                        className="w-full bg-gray-900/50 text-white pl-10 pr-4 py-3 rounded-lg border border-gray-700 focus:border-red-600 focus:ring-1 focus:ring-red-600 outline-none transition-all placeholder-gray-600" 
                        placeholder="Cédula de Ciudadanía" 
                        value={cedula} onChange={e => setCedula(e.target.value)} />
                </div>
                
                <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="text-gray-500" size={18} />
                    </div>
                    <input 
                        type={showPassword ? "text" : "password"} 
                        required 
                        className="w-full bg-gray-900/50 text-white pl-10 pr-10 py-3 rounded-lg border border-gray-700 focus:border-red-600 focus:ring-1 focus:ring-red-600 outline-none transition-all placeholder-gray-600" 
                        placeholder="Contraseña" 
                        value={password} onChange={e => setPassword(e.target.value)} 
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-white transition-colors" tabIndex={-1}>
                        {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                    </button>
                </div>

                <div className="flex justify-end">
                    <button type="button" onClick={() => setMode('recover')} className="text-xs text-gray-400 hover:text-red-500 transition-colors">
                        ¿Olvidaste tu contraseña?
                    </button>
                </div>

                <button disabled={loading} className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-lg shadow-lg hover:shadow-red-900/30 transition-all transform hover:-translate-y-0.5">
                    {loading ? "Verificando..." : "INGRESAR AL SISTEMA"}
                </button>

                <div className="text-center pt-4 border-t border-gray-800/50">
                    <button type="button" onClick={() => setMode('register')} className="text-sm text-gray-400 hover:text-white transition-colors">
                        ¿Primera vez? <span className="text-red-500 font-bold ml-1">Regístrate como Admin</span>
                    </button>
                </div>
            </form>
        )}

        {/* --- VISTA REGISTRO --- */}
        {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                    <div className="relative">
                        <User className="absolute top-3 left-3 text-gray-500" size={16} />
                        <input type="text" placeholder="Cédula" required className="w-full bg-gray-900 text-white pl-9 p-2.5 rounded border border-gray-700 focus:border-red-500 outline-none text-sm"
                            value={regData.national_id} onChange={e => setRegData({...regData, national_id: e.target.value})} />
                    </div>
                    <div className="relative">
                        <Phone className="absolute top-3 left-3 text-gray-500" size={16} />
                        <input type="text" placeholder="Celular" required className="w-full bg-gray-900 text-white pl-9 p-2.5 rounded border border-gray-700 focus:border-red-500 outline-none text-sm"
                            value={regData.phone} onChange={e => setRegData({...regData, phone: e.target.value})} />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <input type="text" placeholder="Nombres" required className="bg-gray-900 text-white p-2.5 rounded border border-gray-700 focus:border-red-500 outline-none text-sm"
                        value={regData.first_name} onChange={e => setRegData({...regData, first_name: e.target.value})} />
                    <input type="text" placeholder="Apellidos" required className="bg-gray-900 text-white p-2.5 rounded border border-gray-700 focus:border-red-500 outline-none text-sm"
                        value={regData.last_name} onChange={e => setRegData({...regData, last_name: e.target.value})} />
                </div>
                
                <div className="relative">
                    <Mail className="absolute top-3 left-3 text-gray-500" size={16} />
                    <input type="email" placeholder="Correo Electrónico" required className="w-full bg-gray-900 text-white pl-9 p-2.5 rounded border border-gray-700 focus:border-red-500 outline-none text-sm"
                        value={regData.email} onChange={e => setRegData({...regData, email: e.target.value})} />
                </div>

                {/* Contraseñas */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="relative">
                        <input type={showPassword ? "text" : "password"} placeholder="Contraseña" required 
                            className="w-full bg-gray-900 text-white p-2.5 pr-8 rounded border border-gray-700 text-sm focus:border-red-500 outline-none"
                            value={regData.password} onChange={e => setRegData({...regData, password: e.target.value})} />
                    </div>
                    
                    <div className="relative">
                        <input type={showPassword ? "text" : "password"} placeholder="Confirmar" required 
                            className="w-full bg-gray-900 text-white p-2.5 pr-8 rounded border border-gray-700 text-sm focus:border-red-500 outline-none"
                            value={regData.confirmPassword} onChange={e => setRegData({...regData, confirmPassword: e.target.value})} />
                        
                        <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-2.5 text-gray-500 hover:text-white" tabIndex={-1}>
                            {showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}
                        </button>
                    </div>
                </div>

                <button className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 rounded shadow-lg transition-colors mt-2">
                    REGISTRARSE AHORA
                </button>
                
                <button type="button" onClick={() => setMode('login')} className="w-full text-xs text-gray-500 mt-2 hover:text-white underline">Volver al Login</button>
            </form>
        )}

        {/* --- VISTA RECUPERAR --- */}
        {mode === 'recover' && (
            <form onSubmit={handleRecover} className="space-y-4">
                <div className="bg-yellow-900/20 border border-yellow-700/50 p-3 rounded text-xs text-yellow-200 mb-4">
                    Para tu seguridad, necesitamos validar tu identidad con tus datos registrados.
                </div>
                
                <div className="relative">
                    <User className="absolute top-3.5 left-3 text-gray-500" size={18} />
                    <input type="text" placeholder="Cédula de Ciudadanía" required 
                        className="w-full bg-gray-900/50 text-white pl-10 p-3 rounded border border-gray-700 focus:border-blue-500 outline-none"
                        value={recoverData.national_id} onChange={e => setRecoverData({...recoverData, national_id: e.target.value})} />
                </div>

                <div className="relative">
                    <Phone className="absolute top-3.5 left-3 text-gray-500" size={18} />
                    <input type="text" placeholder="Número de Celular Registrado" required 
                        className="w-full bg-gray-900/50 text-white pl-10 p-3 rounded border border-gray-700 focus:border-blue-500 outline-none"
                        value={recoverData.phone} onChange={e => setRecoverData({...recoverData, phone: e.target.value})} />
                </div>

                <div className="relative">
                    <Lock className="absolute top-3.5 left-3 text-gray-500" size={18} />
                    <input 
                         type={showPassword ? "text" : "password"} 
                         placeholder="Nueva Contraseña" required 
                         className="w-full bg-gray-900/50 text-white pl-10 pr-10 p-3 rounded border border-gray-700 focus:border-green-500 outline-none"
                         value={recoverData.new_password} onChange={e => setRecoverData({...recoverData, new_password: e.target.value})} 
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-white" tabIndex={-1}>
                        {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                    </button>
                </div>

                <button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded shadow-lg transition-colors">
                    RESTABLECER CONTRASEÑA
                </button>
                <button type="button" onClick={() => setMode('login')} className="w-full text-xs text-gray-500 mt-2 hover:text-white underline">Cancelar</button>
            </form>
        )}

      </div>
    </div>
  );
}