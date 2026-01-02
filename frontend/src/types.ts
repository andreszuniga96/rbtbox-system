// Define la estructura de un Plan tal como viene del Backend
export interface Plan {
    id: number;
    name: string;
    price: number;
    duration_days: number;
    session_limit: number | null; // Puede ser null si es ilimitado
}

// ... (Lo que ya tenías de Plan)

export interface User {
    id: number;
    national_id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    eps?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    emergency_contact_email?: string; // <--- AGREGAR ESTA LÍNEA
    role: string;
    is_active: boolean;
}

export interface UserCreate {
    national_id: string; // Nuevo
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    eps: string;
    emergency_contact_name: string;
    emergency_contact_phone: string;
    emergency_contact_email: string;
    role: string;
    password?: string; // Opcional
}