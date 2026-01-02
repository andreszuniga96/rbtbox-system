from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
import security
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, date # <-- Importante
from typing import List, Optional 

from pydantic import BaseModel
from jose import JWTError, jwt
import random 

import models, schemas, crud 
from database import engine, get_db
from init_db import init_db

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# Crear todas las tablas
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="RBT BOX Management System", version="1.0.0")

# ==========================================
# 1. ARRANQUE
# ==========================================
@app.on_event("startup")
def startup_event():
    print("🏁 Iniciando servidor RBT BOX...")
    init_db() 
    
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # En producción idealmente pones tu dominio de Vercel
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    return JSONResponse(status_code=422, content={"detail": exc.errors()})

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

# ==========================================
# 2. MODELOS REQUEST
# ==========================================
class CheckInRequest(BaseModel):
    user_id: int

class Token(BaseModel):
    access_token: str
    token_type: str

class PasswordResetRequest(BaseModel):
    national_id: str
    phone: str
    new_password: str

class PlanUpdate(BaseModel):
    price: float
    duration_days: int
    session_limit: Optional[int] = None

class ClassUpdate(BaseModel):
    name: str  # <--- AGREGAR ESTO
    date_time: datetime
    coach_name: str
    capacity: int

class BiometricEnrollRequest(BaseModel):
    template_data: str
    finger_name: str = "Huella Principal"

# ==========================================
# 3. SEGURIDAD
# ==========================================
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No se pudieron validar las credenciales",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, security.SECRET_KEY, algorithms=[security.ALGORITHM])
        national_id: str = payload.get("sub")
        if national_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = crud.get_user_by_national_id(db, national_id=national_id)
    if user is None:
        raise credentials_exception
    return user

def get_current_active_admin(current_user: models.User = Depends(get_current_user)):
    if current_user.role != "admin":
         raise HTTPException(status_code=403, detail="No tienes permisos de administrador")
    return current_user

# ==========================================
# 4. AUTH Y PUBLIC
# ==========================================
@app.get("/")
def read_root():
    return {"message": "Sistema RBT BOX Operativo", "status": "OK"}

@app.post("/token", response_model=Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = crud.get_user_by_national_id(db, national_id=form_data.username)
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")
    
    access_token_expires = timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        data={"sub": user.national_id, "role": user.role, "name": user.first_name},
        expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/auth/request-code")
def request_verification_code(email: str):
    code = str(random.randint(10000, 99999))
    print(f"📧 [SIMULACIÓN] Código enviado a {email}: {code}")
    return {"message": "Código enviado", "mock_code": code}

@app.post("/auth/register-admin")
def register_admin(user: schemas.AdminRegister, db: Session = Depends(get_db)):
    if crud.get_user_by_national_id(db, user.national_id):
        raise HTTPException(status_code=400, detail="Esta cédula ya está registrada")
    user.role = "admin"
    return crud.create_user(db, user)

@app.post("/auth/reset-password-secure")
def reset_password_secure_endpoint(req: PasswordResetRequest, db: Session = Depends(get_db)):
    success = crud.reset_password_secure(db, req.national_id, req.phone, req.new_password)
    if not success:
        raise HTTPException(status_code=400, detail="Datos no coinciden")
    return {"message": "Contraseña actualizada correctamente"}

# ==========================================
# 5. GESTIÓN DE USUARIOS
# ==========================================
@app.get("/users/", response_model=List[schemas.User])
def read_users(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    return crud.get_users(db, skip=skip, limit=limit)

@app.post("/users/", response_model=schemas.User)
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    if crud.get_user_by_email(db, email=user.email):
        raise HTTPException(status_code=400, detail="El email ya está registrado")
    if crud.get_user_by_national_id(db, national_id=user.national_id):
        raise HTTPException(status_code=400, detail="La cédula ya está registrada")
    return crud.create_user(db=db, user=user)

@app.put("/users/{user_id}", response_model=schemas.User)
def update_user_endpoint(user_id: int, user: schemas.UserUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    updated_user = crud.update_user(db, user_id, user)
    if not updated_user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return updated_user

# En main.py, en la función delete_user_endpoint

@app.delete("/users/{user_id}")
def delete_user_endpoint(user_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    # Primero eliminar huellas del usuario
    fingerprints = db.query(models.Fingerprint).filter(models.Fingerprint.user_id == user_id).all()
    
    for fp in fingerprints:
        db.delete(fp)
    
    # Luego eliminar el usuario
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    db.delete(user)
    db.commit()
    
    # Notificar al agente para limpiar cache local (opcional)
    try:
        import requests
        requests.post(f"http://127.0.0.1:5000/clear-user/{user_id}", timeout=2)
    except:
        pass  # Si el agente no está disponible, continuar
    
    return {"message": "Usuario y huellas eliminados exitosamente"}

@app.get("/agent/sync/{device_id}")
def agent_sync_endpoint(device_id: str, db: Session = Depends(get_db)):
    """
    Endpoint para que el agente sincronice huellas
    """
    # Verificar que el device_id sea válido
    device_user = db.query(models.User).filter(
        models.User.national_id == device_id,
        models.User.role == "admin"
    ).first()
    
    if not device_user:
        raise HTTPException(status_code=401, detail="Dispositivo no autorizado")
    
    # Devolver todas las huellas
    fingerprints = db.query(models.Fingerprint).all()
    return [
        {
            "id": fp.id,
            "user_id": fp.user_id,
            "template": fp.template_data,
            "created_at": fp.created_at.isoformat() if fp.created_at else None,
            "finger_name": fp.finger_name
        }
        for fp in fingerprints
    ]

@app.delete("/agent/clean-user/{user_id}")
def agent_clean_user_endpoint(user_id: int, device_id: str, db: Session = Depends(get_db)):
    """
    Endpoint para que el agente notifique eliminación
    """
    # Verificar dispositivo
    device_user = db.query(models.User).filter(
        models.User.national_id == device_id,
        models.User.role == "admin"
    ).first()
    
    if not device_user:
        raise HTTPException(status_code=401, detail="Dispositivo no autorizado")
    
    # Eliminar huellas del usuario
    count = db.query(models.Fingerprint).filter(models.Fingerprint.user_id == user_id).delete()
    db.commit()
    
    return {"cleaned": True, "count": count, "user_id": user_id}

# --- BIOMETRÍA ---
@app.post("/users/{user_id}/fingerprints")
def add_fingerprint(user_id: int, data: BiometricEnrollRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    new_fp = models.Fingerprint(
        user_id=user_id,
        template_data=data.template_data,
        finger_name=data.finger_name
    )
    db.add(new_fp)
    db.commit()
    return {"message": "Huella registrada", "total_fingerprints": len(user.fingerprints) + 1}

@app.get("/fingerprints/all")
def get_all_fingerprints(db: Session = Depends(get_db)):
    results = db.query(models.Fingerprint).all()
    return [{"user_id": fp.user_id, "template": fp.template_data} for fp in results]

# ==========================================
# 6. PLANES Y SUSCRIPCIONES
# ==========================================
@app.get("/plans/", response_model=List[schemas.Plan])
def read_plans(db: Session = Depends(get_db)):
    return db.query(models.Plan).all()

@app.put("/plans/{plan_id}")
def update_plan(plan_id: int, data: PlanUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    return crud.update_plan(db, plan_id, data.price, data.duration_days, data.session_limit)

@app.post("/subscriptions/", response_model=schemas.Subscription)
def create_subscription(subscription: schemas.SubscriptionBase, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    # 1. Obtener el plan
    plan = db.query(models.Plan).filter(models.Plan.id == subscription.plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan no encontrado")

    # 2. Manejo de fechas
    if isinstance(subscription.start_date, str):
        try:
            start_date_obj = datetime.strptime(subscription.start_date, "%Y-%m-%d").date()
        except ValueError:
            start_date_obj = datetime.now().date()
    else:
        start_date_obj = subscription.start_date

    end_date = start_date_obj + timedelta(days=plan.duration_days)

    # 3. Lógica de Tiquetera/Sesiones
    sessions_initial = None
    if plan.session_limit and plan.session_limit > 0:
        sessions_initial = plan.session_limit
    
    # 4. Desactivar planes anteriores
    active_subs = db.query(models.Subscription).filter(
        models.Subscription.user_id == subscription.user_id,
        models.Subscription.status == "Active"
    ).all()
    for sub in active_subs:
        sub.status = "Cancelled"
    
    # 5. Crear la Suscripción
    new_sub = models.Subscription(
        user_id=subscription.user_id,
        plan_id=subscription.plan_id,
        start_date=start_date_obj,
        end_date=end_date,
        status="Active",
        sessions_remaining=sessions_initial
    )
    db.add(new_sub)
    
    # 6. REGISTRAR EL PAGO (¡ESTO FALTABA!)     # Sin esto, los "Ingresos del Mes" siempre serán $0
    new_payment = models.Payment(
        user_id=subscription.user_id,
        amount=plan.price,
        date=datetime.now(),
        payment_method="Suscripción", # Opcional: podrías recibirlo del frontend si lo envían
        concept=f"Plan: {plan.name}"
    )
    db.add(new_payment)
    
    # 7. Guardar todo
    db.commit()
    db.refresh(new_sub)
    return new_sub

@app.put("/subscriptions/{sub_id}", response_model=schemas.Subscription)
def update_subscription_endpoint(sub_id: int, sub_data: schemas.SubscriptionUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    updated = crud.update_subscription(db, sub_id, sub_data)
    if not updated: raise HTTPException(status_code=404, detail="Suscripción no encontrada")
    return updated

# ==========================================
# 7. CLASES Y RESERVAS
# ==========================================
@app.get("/classes/", response_model=List[schemas.ClassSession])
def read_classes(db: Session = Depends(get_db)):
    return crud.get_classes(db)

@app.post("/classes/", response_model=schemas.ClassSession)
def create_class(session: schemas.ClassSessionBase, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    return crud.create_class_session(db, session)

@app.put("/classes/{class_id}")
def update_class(class_id: int, data: ClassUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    # Agregamos data.name aquí abajo v
    return crud.update_class_session(db, class_id, data.name, data.date_time, data.coach_name, data.capacity)

@app.delete("/classes/{class_id}")
def delete_class(class_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    success = crud.delete_class_session(db, class_id)
    if not success: raise HTTPException(status_code=404, detail="Clase no encontrada")
    return {"message": "Clase eliminada"}

@app.post("/bookings/")
def create_booking(booking: schemas.BookingBase, db: Session = Depends(get_db)):
    result = crud.create_booking(db, booking)
    if isinstance(result, dict) and "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result

# ==========================================
# 8. ACCESO Y REPORTES (LÓGICA DE NEGOCIO)
# ==========================================

@app.post("/attendance/check-in")
def check_in(request: CheckInRequest, db: Session = Depends(get_db)):
    """
    Endpoint BLINDADO para registro de asistencia.
    """
    try:
        # 1. Buscar Usuario
        user = db.query(models.User).filter(models.User.id == request.user_id).first()
        if not user:
            return {
                "access_granted": False, 
                "message": "Usuario no encontrado en BD", 
                "detail": f"Esta huella no esta registrada en nuestra base de datos",
                "color": "red"
            }

        # 2. Buscar Suscripción Activa
        active_sub = db.query(models.Subscription).filter(
            models.Subscription.user_id == user.id,
            models.Subscription.status == 'Active'
        ).order_by(models.Subscription.id.desc()).first()
        
        if not active_sub:
            # Registrar intento fallido en el log
            fail_log = models.Attendance(
                user_id=user.id,
                check_in=datetime.now(),
                access_granted=False # Acceso denegado
            )
            db.add(fail_log)
            db.commit()

            return {
                "access_granted": False, 
                "message": "⛔ Sin plan activo", 
                "detail": "No tiene suscripción activa.",
                "color": "red"
            }

        # 3. Validar Fechas
        today = datetime.now().date()
        sub_end_date = active_sub.end_date
        if isinstance(sub_end_date, datetime):
            sub_end_date = sub_end_date.date()
            
        if sub_end_date < today:
            active_sub.status = 'Expired'
            
            # Registrar intento fallido
            fail_log = models.Attendance(
                user_id=user.id,
                check_in=datetime.now(),
                access_granted=False
            )
            db.add(fail_log)
            db.commit()

            return {
                "access_granted": False, 
                "message": "⛔ Plan Vencido", 
                "detail": f"Expiró el {sub_end_date}",
                "color": "red"
            }

        # 4. Lógica de Tiquetera
        plan_name = active_sub.plan.name
        detail_msg = ""
        is_session_based = active_sub.plan.session_limit is not None and active_sub.plan.session_limit > 0
        
        if is_session_based:
            if active_sub.sessions_remaining is None:
                active_sub.sessions_remaining = 0

            if active_sub.sessions_remaining <= 0:
                # Registrar intento fallido
                fail_log = models.Attendance(
                    user_id=user.id,
                    check_in=datetime.now(),
                    access_granted=False
                )
                db.add(fail_log)
                db.commit()

                return {
                    "access_granted": False, 
                    "message": "⛔ Tiquetera Agotada", 
                    "detail": "Sin clases disponibles.",
                    "color": "orange"
                }
            
            # Restar sesión
            active_sub.sessions_remaining -= 1
            if active_sub.sessions_remaining == 0:
                active_sub.status = 'Completed' 
                detail_msg = "¡Última clase!"
            else:
                detail_msg = f"Quedan: {active_sub.sessions_remaining}"     
        else:
            days_left = (sub_end_date - today).days
            detail_msg = f"Días: {days_left}"

        # 5. REGISTRAR ASISTENCIA (CORREGIDO SEGÚN MODELS.PY) 
        new_attendance = models.Attendance(
            user_id=user.id,
            check_in=datetime.now(),  # <--- Corregido: 'check_in' en lugar de 'date'
            access_granted=True       # <--- Corregido: Boolean en lugar de String "Present"
        )
        db.add(new_attendance)
        
        # 6. Guardar todo
        db.commit()

        return {
            "access_granted": True, 
            "message": f"¡Bienvenido {user.first_name}!", 
            "detail": f"{plan_name} | {detail_msg}",
            "plan": plan_name,
            "color": "green"
        }

    except Exception as e:
        print(f"❌ ERROR CHECK-IN: {str(e)}")
        return JSONResponse(status_code=500, content={"detail": f"Error interno: {str(e)}"})
    
@app.get("/dashboard/stats")
def get_stats(db: Session = Depends(get_db)):
    return crud.get_dashboard_stats(db)

@app.get("/reports/revenue")
def report_revenue(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    return crud.get_revenue_chart_data(db)

@app.get("/reports/plan-distribution")
def report_distribution(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    return crud.get_plan_distribution(db)

@app.get("/reports/alerts")
def report_alerts(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    return crud.get_expiring_alerts(db)

@app.get("/reports/daily-attendance")
def report_attendance(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_active_admin)):
    return crud.get_todays_attendance_list(db)