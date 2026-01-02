import { Users, CreditCard, CalendarCheck, TrendingUp } from 'lucide-react';

interface Props {
  stats: {
    // CORRECCIÓN 1: Cambiamos total_users por total_athletes para coincidir con el backend
    total_athletes?: number; 
    active_subscriptions?: number;
    todays_attendance?: number;
    monthly_revenue?: number;
    plan_distribution?: Array<{name: string, count: number}>;
  } | null;
  loading?: boolean;
}

export default function StatsCards({ stats, loading = false }: Props) {
  const cards = [
    {
      title: "Atletas Registrados",
      // CORRECCIÓN 2: Leemos la propiedad correcta
      value: stats?.total_athletes || 0, 
      icon: Users,
      color: "from-red-500 to-orange-500",
      bgColor: "bg-red-900/20",
      iconColor: "text-red-400",
      description: "Total de atletas activos"
    },
    {
      title: "Suscripciones Activas",
      value: stats?.active_subscriptions || 0,
      icon: CreditCard,
      color: "from-blue-500 to-cyan-500",
      bgColor: "bg-blue-900/20",
      iconColor: "text-blue-400",
      description: "Planes vigentes actualmente"
    },
    {
      title: "Accesos Hoy",
      value: stats?.todays_attendance || 0,
      icon: CalendarCheck,
      color: "from-green-500 to-emerald-500",
      bgColor: "bg-green-900/20",
      iconColor: "text-green-400",
      description: "Check-ins realizados hoy"
    },
    {
      title: "Ingresos del Mes",
      value: `$${stats?.monthly_revenue?.toLocaleString() || '0'}`,
      icon: TrendingUp,
      color: "from-purple-500 to-pink-500",
      bgColor: "bg-purple-900/20",
      iconColor: "text-purple-400",
      description: "Ingresos totales del mes"
    }
  ];

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-gray-800/50 border border-gray-700 rounded-xl p-5 animate-pulse">
            <div className="flex justify-between items-start">
              <div className="space-y-3">
                <div className="h-4 bg-gray-700 rounded w-24"></div>
                <div className="h-8 bg-gray-700 rounded w-16"></div>
                <div className="h-3 bg-gray-700 rounded w-32"></div>
              </div>
              <div className="w-10 h-10 bg-gray-700 rounded-lg"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, index) => (
        <div 
          key={index}
          className="bg-gray-800/50 border border-gray-700 rounded-xl p-5 hover:border-gray-600 transition-colors duration-300 group"
        >
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-gray-400 text-sm font-medium uppercase tracking-wider mb-2">
                {card.title}
              </h3>
              <div className="text-3xl font-black text-white mb-1">
                {card.value}
              </div>
              <p className="text-gray-500 text-sm">
                {card.description}
              </p>
            </div>
            
            <div className={`p-3 rounded-lg ${card.bgColor} group-hover:scale-110 transition-transform duration-300`}>
              <card.icon className={`w-6 h-6 ${card.iconColor}`} />
            </div>
          </div>
          
          {/* Barra de progreso decorativa */}
          <div className="mt-4">
            <div className="h-1 w-full bg-gray-700 rounded-full overflow-hidden">
              <div 
                className={`h-full bg-gradient-to-r ${card.color} rounded-full transition-all duration-1000`}
                style={{ 
                  width: `${Math.min(100, ((typeof card.value === 'number' ? card.value : 100) / 100) * 100)}%` 
                }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}