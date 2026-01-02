import { useState, useRef, useEffect } from 'react';
import { Fingerprint, Scan, CheckCircle, XCircle, AlertTriangle, Ticket, Calendar } from 'lucide-react';
import { toast } from 'sonner';

interface AccessResponse {
  access_granted: boolean;
  message: string;
  detail?: string;
  plan?: string;
  sessions_remaining?: number;
  user_id?: number;
  score?: number;
  error?: string;
}

// Estilos CSS adicionales para animaciones
const styles = `
@keyframes scan {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}

.animate-scan {
  animation: scan 2s linear infinite;
}

@keyframes fade-in-up {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in-up {
  animation: fade-in-up 0.5s ease-out;
}

@keyframes pulse-glow {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.animate-pulse-glow {
  animation: pulse-glow 2s ease-in-out infinite;
}
`;

// Agregar estilos al documento
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.innerText = styles;
  document.head.appendChild(styleSheet);
}

export default function AccessMonitor() {
  const [status, setStatus] = useState<'idle' | 'scanning' | 'success' | 'denied'>('idle');
  const [accessData, setAccessData] = useState<AccessResponse | null>(null);
  const [agentStatus, setAgentStatus] = useState<'online' | 'offline' | 'checking'>('checking');
  const [scanCount, setScanCount] = useState(0);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Verificar estado del agente al cargar y periódicamente
  useEffect(() => {
    checkAgentStatus();
    const interval = setInterval(checkAgentStatus, 30000); // Verificar cada 30 segundos
    
    return () => {
      clearInterval(interval);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const checkAgentStatus = async () => {
    try {
      const res = await fetch('http://localhost:5000/status', { 
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(3000)
      });
      const data = await res.json();
      setAgentStatus(data.online && data.sensor ? 'online' : 'offline');
    } catch {
      setAgentStatus('offline');
    }
  };

  const resetState = () => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      setStatus('idle');
      setAccessData(null);
    }, 5000);
  };

  // --- FUNCIONES DE SONIDO ---
  const playSound = (type: 'success' | 'error' | 'scan') => {
    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      const audio = new Audio();
      
      // Usar sonidos básicos sin depender de internet
      if (type === 'success') {
        // Beep de éxito
        const context = new (window.AudioContext || (window as any).webkitAudioContext)();
        const oscillator = context.createOscillator();
        const gainNode = context.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(context.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.5);
        
        oscillator.start(context.currentTime);
        oscillator.stop(context.currentTime + 0.5);
        
      } else if (type === 'error') {
        // Beep de error
        const context = new (window.AudioContext || (window as any).webkitAudioContext)();
        const oscillator = context.createOscillator();
        const gainNode = context.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(context.destination);
        
        oscillator.frequency.value = 400;
        oscillator.type = 'sawtooth';
        
        gainNode.gain.setValueAtTime(0.3, context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.8);
        
        oscillator.start(context.currentTime);
        oscillator.stop(context.currentTime + 0.8);
      }
    }
  };

  // --- VALIDACIÓN BIOMÉTRICA ---
  const handleBiometricScan = async () => {
    if (status === 'scanning') return;
    
    setStatus('scanning');
    setScanCount(prev => prev + 1);
    playSound('scan');

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 segundos timeout
      
      const res = await fetch('http://localhost:5000/identify', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      const data: AccessResponse = await res.json();

      if (data.access_granted) {
        setStatus('success');
        
        // Mostrar mensaje personalizado basado en el tipo de plan
        let displayMessage = data.message || "ACCESO CONCEDIDO";
        let displayDetail = data.detail || "Disfruta tu entrenamiento";
        
        // Extraer nombre del mensaje (ej: "¡Bienvenido Iván!")
        const welcomeMatch = data.message?.match(/¡Bienvenido\s+(.+)!/);
        const userName = welcomeMatch ? welcomeMatch[1] : "";
        
        setAccessData({
          ...data,
          message: displayMessage,
          detail: displayDetail
        });

        playSound('success');
        
      } else {
        setStatus('denied');
        
        // Mensajes específicos según el tipo de denegación
        let displayMessage = data.message || "ACCESO DENEGADO";
        let displayDetail = data.detail || "No autorizado";
        
        if (data.message?.includes("Sin plan activo")) {
          displayMessage = "⛔ SIN PLAN ACTIVO";
          displayDetail = "Por favor adquiera un plan en recepción";
        } else if (data.message?.includes("Plan Vencido")) {
          displayMessage = "⛔ PLAN VENCIDO";
          displayDetail = data.detail || "Renueve su plan en recepción";
        } else if (data.message?.includes("Sesiones Agotadas")) {
          displayMessage = "⛔ SESIONES AGOTADAS";
          displayDetail = "Ha consumido todas las sesiones de su plan";
        } else if (data.message?.includes("Huella no reconocida")) {
          displayMessage = "🔍 HUELLA NO RECONOCIDA";
        }
        
        setAccessData({
          ...data,
          message: displayMessage,
          detail: displayDetail
        });

        playSound('error');
      }

    } catch (error: any) {
      console.error('Error en escaneo biométrico:', error);
      setStatus('denied');
      setAccessData({
        access_granted: false,
        message: error.name === 'AbortError' ? "TIMEOUT" : "ERROR DE CONEXIÓN",
        detail: error.name === 'AbortError' 
          ? "El sensor tardó demasiado en responder" 
          : "Verifique que el Agente Biométrico esté corriendo",
        error: String(error)
      });
      
      playSound('error');
      
      if (error.name !== 'AbortError') {
        toast.error("No se detectó el Agente Biométrico", {
          description: "Ejecute: py agent.py en la terminal",
          duration: 5000
        });
      }
    }

    resetState();
  };

  // --- VALIDACIÓN MANUAL (BACKUP) ---
  const handleManualCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const userId = inputRef.current?.value;
    if (!userId) return;
    
    setStatus('scanning');
    playSound('scan');

    try {
      const token = localStorage.getItem('rbt_token');
      const res = await fetch('http://127.0.0.1:8000/attendance/check-in', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ user_id: Number(userId) }),
      });
      
      const data: AccessResponse = await res.json();
      
      if (data.access_granted) {
        setStatus('success');
        playSound('success');
      } else {
        setStatus('denied');
        playSound('error');
      }
      
      setAccessData(data);
      
    } catch (error) {
      console.error('Error en check-in manual:', error);
      setStatus('denied');
      setAccessData({
        access_granted: false,
        message: "ERROR DE COMUNICACIÓN",
        detail: "No se pudo conectar con el servidor",
        error: String(error)
      });
      playSound('error');
    }
    
    if (inputRef.current) inputRef.current.value = "";
    resetState();
  };

  // --- ESTILOS DINÁMICOS ---
  let containerStyles = "bg-gray-900 border-gray-700";
  let icon = <Fingerprint size={120} className="text-gray-500 animate-pulse" />;
  let statusText = "";
  
  if (status === 'scanning') {
    containerStyles = "bg-blue-900/80 border-blue-500 shadow-[0_0_50px_rgba(59,130,246,0.5)]";
    icon = <Scan size={120} className="text-blue-400 animate-spin" />;
    statusText = "LEYENDO HUELLA...";
  } else if (status === 'success') {
    containerStyles = "bg-gradient-to-br from-green-900/90 to-emerald-800/90 border-green-400 shadow-[0_0_50px_rgba(34,197,94,0.6)]";
    icon = <CheckCircle size={140} className="text-white drop-shadow-lg" />;
    statusText = "ACCESO CONCEDIDO";
  } else if (status === 'denied') {
    containerStyles = "bg-gradient-to-br from-red-900/90 to-rose-900/90 border-red-400 shadow-[0_0_50px_rgba(239,68,68,0.6)]";
    icon = <XCircle size={140} className="text-white drop-shadow-lg" />;
    statusText = "ACCESO DENEGADO";
  }

  // --- RENDERIZADO DE DETALLES ---
  const renderDetailInfo = () => {
    if (!accessData) return null;
    
    if (accessData.access_granted) {
      return (
        <div className="mt-6 space-y-3">
          {/* Información del plan */}
          {accessData.plan && (
            <div className="flex items-center justify-center gap-2 text-lg">
              <span className="px-4 py-2 bg-black/30 rounded-full border border-white/20 text-white font-medium">
                📋 {accessData.plan}
              </span>
            </div>
          )}
          
          {/* Sesiones restantes (para planes tiquetera) */}
          {accessData.sessions_remaining !== undefined && accessData.sessions_remaining !== null && (
            <div className="flex items-center justify-center gap-2 animate-pulse">
              <Ticket className="text-yellow-400" size={20} />
              <span className="text-yellow-300 font-bold text-xl">
                🎫 {accessData.sessions_remaining} {accessData.sessions_remaining === 1 ? 'sesión restante' : 'sesiones restantes'}
              </span>
            </div>
          )}
          
          {/* Mensaje detallado */}
          {accessData.detail && (
            <div className="mt-4 px-6 py-3 bg-black/40 rounded-2xl border border-white/10">
              <p className="text-white/90 text-lg">{accessData.detail}</p>
            </div>
          )}
        </div>
      );
    } else {
      return (
        <div className="mt-6 space-y-3">
          {/* Score si existe */}
          {accessData.score !== undefined && (
            <div className="text-center">
              <span className="px-4 py-2 bg-red-900/40 rounded-full text-white font-mono">
                HUELLA REGISTRADA
              </span>
            </div>
          )}
          
          {/* Detalle del error */}
          {accessData.detail && (
            <div className="mt-4 px-6 py-3 bg-black/40 rounded-2xl border border-red-500/30">
              <p className="text-red-200 text-lg">{accessData.detail}</p>
            </div>
          )}
          
          {/* Consejo si es huella no reconocida */}
          {accessData.message?.includes("HUELLA NO RECONOCIDA") && (
            <div className="flex items-center gap-2 text-amber-300 text-sm justify-center">
              <AlertTriangle size={16} />
              <span>Intente limpiar el dedo y el sensor, o presione más fuerte</span>
            </div>
          )}
        </div>
      );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* ENCABEZADO CON ESTADO DEL SISTEMA */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black text-white italic uppercase tracking-wide">
            Monitor de <span className="text-red-600">Acceso</span>
          </h2>
          <p className="text-gray-400 text-sm">Punto de Control Biométrico ZK9500</p>
        </div>
        
        {/* PANEL DE ESTADO */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Estado del Agente */}
          <div className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 ${
            agentStatus === 'online' ? 'bg-green-900/50 text-green-400 border border-green-700' :
            agentStatus === 'offline' ? 'bg-red-900/50 text-red-400 border border-red-700' :
            'bg-yellow-900/50 text-yellow-400 border border-yellow-700'
          }`}>
            <div className={`w-2 h-2 rounded-full animate-pulse ${
              agentStatus === 'online' ? 'bg-green-500' :
              agentStatus === 'offline' ? 'bg-red-500' : 'bg-yellow-500'
            }`} />
            {agentStatus === 'online' ? 'AGENTE CONECTADO' :
             agentStatus === 'offline' ? 'AGENTE OFFLINE' : 'VERIFICANDO...'}
          </div>
          
          {/* Contador de escaneos */}
          <div className="px-3 py-1.5 rounded-full bg-gray-800 border border-gray-700 text-xs text-gray-400">
            📊 {scanCount} escaneos
          </div>
          
          {/* Input Manual */}
          <form onSubmit={handleManualCheckIn} className="flex gap-2">
            <input 
              ref={inputRef} 
              type="number" 
              placeholder="ID Manual" 
              className="bg-gray-800 text-white p-2 rounded text-xs w-28 border border-gray-700 outline-none focus:border-red-500 transition-colors"
              min="1"
              onWheel={(e) => (e.target as HTMLInputElement).blur()} // Evitar scroll en input number
            />
          </form>
        </div>
      </div>

      {/* ÁREA INTERACTIVA PRINCIPAL */}
      <div 
        onClick={handleBiometricScan}
        className={`
          w-full h-[550px] rounded-3xl border-4 flex flex-col items-center justify-center 
          transition-all duration-500 cursor-pointer relative overflow-hidden group select-none
          hover:scale-[1.01] active:scale-[0.99]
          ${containerStyles}
        `}
      >
        {/* FONDO CON EFECTO */}
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/20 to-black/40"></div>
        
        {/* ÍCONO CENTRAL */}
        <div className="mb-8 transform group-hover:scale-105 transition-transform duration-300 z-10">
          {icon}
        </div>

        {/* CONTENIDO PRINCIPAL */}
        <div className="text-center z-10 px-4 w-full">
          {/* NOMBRE DEL USUARIO (solo en éxito) */}
          {status === 'success' && accessData?.message && (
            <h1 className="text-5xl md:text-6xl font-black text-white mb-6 animate-fade-in-up drop-shadow-lg">
              {accessData.message.includes('¡Bienvenido') ? 
                accessData.message : 
                `USUARIO ${accessData.user_id || ''}`
              }
            </h1>
          )}
          
          {/* ESTADO PRINCIPAL */}
          <h2 className="text-4xl md:text-5xl font-bold text-white uppercase tracking-widest drop-shadow-lg mb-2">
            {statusText || "SISTEMA LISTO"}
          </h2>
          
          {/* MENSAJE DE INSTRUCCIÓN */}
          {status === 'idle' && (
            <div className="mt-6">
              <p className="text-gray-300 text-xl font-medium animate-pulse-glow">
                👆 TOQUE LA PANTALLA PARA LEER HUELLA
              </p>
              <p className="text-gray-500 text-sm mt-2">
                Use el dedo índice o medio, presione firmemente
              </p>
            </div>
          )}
          
          {/* INFORMACIÓN DETALLADA */}
          {renderDetailInfo()}
        </div>

        {/* INDICADOR INFERIOR */}
        {status === 'idle' && (
          <div className="absolute bottom-8 animate-bounce">
            <div className="flex items-center gap-2 text-gray-400">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-bold uppercase tracking-widest">SENSOR ACTIVO</span>
            </div>
          </div>
        )}
        
        {/* EFECTO DE ESCANEO */}
        {status === 'scanning' && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent animate-scan"></div>
        )}
      </div>

      {/* PANEL INFORMATIVO INFERIOR */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
        {/* TARJETA 1: INSTRUCCIONES */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4">
          <h4 className="text-white font-bold mb-2 flex items-center gap-2">
            <AlertTriangle size={16} className="text-yellow-500" />
            Instrucciones
          </h4>
          <ul className="text-gray-400 text-sm space-y-1">
            <li className="flex items-start gap-2">
              <span className="text-red-400">•</span>
              <span>Limpie el dedo antes de escanear</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-400">•</span>
              <span>Presione firmemente sobre el sensor</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-400">•</span>
              <span>Use dedo índice o medio</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-400">•</span>
              <span>Espere el tono de confirmación</span>
            </li>
          </ul>
        </div>
        
        {/* TARJETA 2: ESTADO DEL SISTEMA */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4">
          <h4 className="text-white font-bold mb-2">Estado del Sistema</h4>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-sm">Agente Biométrico:</span>
              <span className={`px-2 py-1 rounded text-xs font-bold ${
                agentStatus === 'online' ? 'bg-green-900/50 text-green-400' :
                'bg-red-900/50 text-red-400'
              }`}>
                {agentStatus === 'online' ? '✅ CONECTADO' : '❌ DESCONECTADO'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-sm">Escaneos hoy:</span>
              <span className="text-white font-bold">{scanCount}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-sm">Umbral match:</span>
              <span className="text-white font-bold">55%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-sm">Modo:</span>
              <span className="text-blue-400 font-bold">BIOMÉTRICO</span>
            </div>
          </div>
        </div>
        
        {/* TARJETA 3: CONTACTO SOPORTE */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4">
          <h4 className="text-white font-bold mb-2">Soporte Técnico</h4>
          <p className="text-gray-400 text-sm mb-3">
            Si el sistema no responde o muestra errores:
          </p>
          <div className="space-y-1 text-sm">
            <div className="flex items-center gap-2 text-gray-300">
              <div className="w-1 h-1 bg-red-500 rounded-full"></div>
              <span>Verifique que agent.py esté ejecutándose</span>
            </div>
            <div className="flex items-center gap-2 text-gray-300">
              <div className="w-1 h-1 bg-red-500 rounded-full"></div>
              <span>Reinicie el sensor ZK9500</span>
            </div>
            <div className="flex items-center gap-2 text-gray-300">
              <div className="w-1 h-1 bg-red-500 rounded-full"></div>
              <span>Contacte al administrador del sistema</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ELIMINA ESTA LÍNEA DUPLICADA SI EXISTE:
// export default AccessMonitor; // ← ESTA ES LA LÍNEA DUPLICADA QUE CAUSA EL ERROR