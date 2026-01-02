from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime

# ==========================================
# 1. PLANES
# ==========================================
class PlanBase(BaseModel):
    name: str
    price: float
    duration_days: int
    session_limit: Optional[int] = None

class Plan(PlanBase):
    id: int
    class Config:
        from_attributes = True

# ==========================================
# 2. PAGOS (Historial Financiero)
# ==========================================
class Payment(BaseModel):
    id: int
    amount: float
    date: datetime
    payment_method: str
    concept: str
    
    class Config:
        from_attributes = True

# ==========================================
# 3. BIOMETRÍA (Huellas Dactilares)
# ==========================================
class FingerprintSchema(BaseModel):
    id: int
    template_data: str
    finger_name: Optional[str] = "Huella Principal"
    
    class Config:
        from_attributes = True

# Esquema para recibir la huella desde el Agente Python
class BiometricEnrollRequest(BaseModel):
    template_data: str
    finger_name: str = "Huella Principal"

# ==========================================
# 4. SUSCRIPCIONES
# ==========================================
class SubscriptionBase(BaseModel):
    user_id: int
    plan_id: int
    start_date: Optional[str] = None 
    payment_method: Optional[str] = "Efectivo" 

# Esquema para editar una suscripción existente
class SubscriptionUpdate(BaseModel):
    plan_id: Optional[int] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None

class Subscription(BaseModel):
    id: int
    user_id: int
    plan_id: int
    start_date: datetime 
    end_date: datetime
    sessions_remaining: Optional[int]
    status: str
    plan: Plan 

    class Config:
        from_attributes = True

# ==========================================
# 5. USUARIOS
# ==========================================
class UserBase(BaseModel):
    national_id: str
    first_name: str
    last_name: str
    email: str
    phone: str
    eps: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_email: Optional[str] = None
    role: Optional[str] = "athlete"

class UserCreate(UserBase):
    password: Optional[str] = None 

class UserUpdate(BaseModel):
    national_id: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    eps: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_email: Optional[str] = None
    role: Optional[str] = None
    # Campo opcional por si se actualiza huella simple (legacy)
    fingerprint_template: Optional[str] = None 

class User(UserBase):
    id: int
    is_active: bool
    created_at: datetime
    
    # Campo legacy (simple)
    fingerprint_template: Optional[str] = None 
    
    # Relaciones Completas
    subscriptions: List[Subscription] = [] 
    payments: List[Payment] = [] 
    fingerprints: List[FingerprintSchema] = [] # Lista de huellas registradas
    
    class Config:
        from_attributes = True

class AdminRegister(UserBase):
    password: str
    verification_code: str 

# ==========================================
# 6. CLASES Y RESERVAS (WOD)
# ==========================================
class ClassSessionBase(BaseModel):
    name: str
    coach_name: str
    date_time: datetime
    capacity: int

class ClassSession(ClassSessionBase):
    id: int
    booked_count: int = 0 
    class Config:
        from_attributes = True

class BookingBase(BaseModel):
    user_id: int
    class_session_id: int

class Booking(BookingBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True