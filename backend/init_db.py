from database import SessionLocal, engine
import models
from security import get_password_hash # Necesario para encriptar la clave del admin

# Asegurarse de que las tablas existan
models.Base.metadata.create_all(bind=engine)

def init_db():
    db = SessionLocal()
    
    # ==========================================
    # 1. SEMBRADO DE PLANES (Tarifas)
    # ==========================================
    plans_data = [
        {
            "name": "Mensualidad",
            "price": 120000,
            "duration_days": 30,
            "session_limit": None 
        },
        {
            "name": "Estudiantil",
            "price": 100000,
            "duration_days": 30,
            "session_limit": None 
        },
        {
            "name": "Tiquetera (12 Entrenamientos)",
            "price": 100000,
            "duration_days": 60,
            "session_limit": 12 
        },
        {
            "name": "Entreno (Día)",
            "price": 15000,
            "duration_days": 1,
            "session_limit": 1
        }
    ]

    print("🌱 Iniciando sembrado de datos...")

    for plan_data in plans_data:
        existing_plan = db.query(models.Plan).filter(models.Plan.name == plan_data["name"]).first()
        
        if not existing_plan:
            new_plan = models.Plan(**plan_data)
            db.add(new_plan)
            print(f"   ✅ Plan creado: {plan_data['name']}")
        else:
            print(f"   ⚠️ El plan {plan_data['name']} ya existe. Saltando...")

    # ==========================================
    # 2. SEMBRADO DE SUPER ADMIN (Usuario Base)
    # ==========================================
    # Datos del Admin por defecto
    admin_cedula = "123456789"  # Cédula genérica
    admin_email = "admin@rbtbox.com"
    
    existing_admin = db.query(models.User).filter(models.User.national_id == admin_cedula).first()

    if not existing_admin:
        print("   👤 Creando Super Admin por defecto...")
        admin_user = models.User(
            national_id=admin_cedula,          # <--- NUEVO CAMPO OBLIGATORIO
            first_name="Super",
            last_name="Admin",
            email=admin_email,
            phone="3001234567",
            eps="Sura",                        # Dato de relleno
            emergency_contact_name="Soporte",  # Dato de relleno
            emergency_contact_phone="000",     # Dato de relleno
            emergency_contact_email="soporte@rbtbox.com", # Dato de relleno
            hashed_password=get_password_hash("admin123"), # Clave: admin123
            role="admin",
            is_active=True
        )
        db.add(admin_user)
        print(f"   ✅ Admin creado exitosamente. Cédula: {admin_cedula} | Pass: admin123")
    else:
        print("   ⚠️ El usuario Admin ya existe. Saltando...")

    db.commit()
    db.close()
    print("🚀 Base de datos inicializada con éxito.")

if __name__ == "__main__":
    init_db()