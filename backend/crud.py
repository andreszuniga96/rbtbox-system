from sqlalchemy.orm import Session
from datetime import date, timedelta, datetime 
import models, schemas
from sqlalchemy import func, extract, desc, or_
from security import get_password_hash

# ==========================================
# GESTIÓN DE USUARIOS
# ==========================================

def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def get_users(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.User).order_by(models.User.id.desc()).offset(skip).limit(limit).all()

def create_user(db: Session, user: schemas.UserCreate):
    pwd = user.password if user.password else "123456"
    fake_password = get_password_hash(pwd) 

    # --- CORRECCIÓN CRÍTICA DE ROL ---
    # El frontend envía "Atleta (Cliente)", pero la base de datos y el dashboard
    # necesitan la palabra clave "athlete" para poder contarlos.
    # Aquí forzamos la conversión antes de guardar.
    
    role_normalized = "athlete" # Valor por defecto seguro
    
    if user.role:
        role_input = user.role.lower()
        if "admin" in role_input:
            role_normalized = "admin"
        elif "coach" in role_input or "entrenador" in role_input:
            role_normalized = "coach"
        else:
            # Cualquier otra cosa (incluyendo "Atleta (Cliente)") se guarda como "athlete"
            role_normalized = "athlete"

    db_user = models.User(
        national_id=user.national_id,
        first_name=user.first_name,
        last_name=user.last_name,
        email=user.email,
        phone=user.phone,
        eps=user.eps,
        emergency_contact_name=user.emergency_contact_name,
        emergency_contact_phone=user.emergency_contact_phone,
        emergency_contact_email=user.emergency_contact_email,
        role=role_normalized, # <--- Aquí guardamos el valor corregido
        hashed_password=fake_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def get_user_by_national_id(db: Session, national_id: str):
    return db.query(models.User).filter(models.User.national_id == national_id).first()

def update_user(db: Session, user_id: int, user_update: schemas.UserUpdate):
    db_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not db_user: return None
    
    update_data = user_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_user, key, value)
    
    db.commit()
    db.refresh(db_user)
    return db_user

def delete_user(db: Session, user_id: int):
    """
    Elimina usuario y limpia TODA su data en cascada.
    Esto actualiza los contadores de 'Atletas' y 'Suscripciones' al instante.
    """
    db_user = db.query(models.User).filter(models.User.id == user_id).first()
    if db_user:
        db.query(models.Booking).filter(models.Booking.user_id == user_id).delete()
        db.query(models.Payment).filter(models.Payment.user_id == user_id).delete()
        db.query(models.Subscription).filter(models.Subscription.user_id == user_id).delete()
        db.query(models.Attendance).filter(models.Attendance.user_id == user_id).delete()
        db.query(models.Fingerprint).filter(models.Fingerprint.user_id == user_id).delete()
        
        db.delete(db_user)
        db.commit()
        return True
    return False

# ==========================================
# SUSCRIPCIONES Y FINANZAS
# ==========================================

def create_subscription(db: Session, subscription: schemas.SubscriptionBase):
    # 1. Verificar plan activo
    active_sub = db.query(models.Subscription).filter(
        models.Subscription.user_id == subscription.user_id,
        models.Subscription.status == "Active"
    ).first()

    if active_sub:
        plan_name = active_sub.plan.name if active_sub.plan else "Desconocido"
        return {"error": f"El usuario ya tiene un plan activo ({plan_name})."}

    # 2. Buscar Plan
    plan = db.query(models.Plan).filter(models.Plan.id == subscription.plan_id).first()
    if not plan: return None

    # 3. Manejo de Fechas
    if isinstance(subscription.start_date, str):
        try:
            start_date = datetime.strptime(subscription.start_date, "%Y-%m-%d")
        except ValueError:
            start_date = datetime.now()
    else:
        start_date = subscription.start_date or datetime.now()

    end_date = start_date + timedelta(days=plan.duration_days)
    sessions_init = plan.session_limit if (plan.session_limit and plan.session_limit > 0) else None

    # 4. Crear Suscripción
    db_subscription = models.Subscription(
        user_id=subscription.user_id,
        plan_id=subscription.plan_id,
        start_date=start_date,
        end_date=end_date,
        sessions_remaining=sessions_init, 
        status="Active"
    )
    db.add(db_subscription)
    
    # 5. REGISTRAR PAGO (Restaurado del código original que funcionaba)
    # Esto llena la tabla "Ingresos del Mes" y la columna "Último Pago"
    payment_method = getattr(subscription, "payment_method", "Efectivo") or "Efectivo"
    
    new_payment = models.Payment(
        user_id=subscription.user_id,
        amount=plan.price,
        date=datetime.now(),
        payment_method=payment_method,
        concept=f"Suscripción: {plan.name}"
    )
    db.add(new_payment)

    db.commit()
    db.refresh(db_subscription)
    return db_subscription

def update_subscription(db: Session, sub_id: int, update_data: schemas.SubscriptionUpdate):
    sub = db.query(models.Subscription).filter(models.Subscription.id == sub_id).first()
    if not sub: return None

    # Si cambia el plan, actualizar precio en el último pago
    if update_data.plan_id:
        plan = db.query(models.Plan).filter(models.Plan.id == update_data.plan_id).first()
        if plan:
            sub.plan_id = plan.id
            if not update_data.end_date:
                start = sub.start_date if sub.start_date else datetime.now()
                sub.end_date = start + timedelta(days=plan.duration_days)
            sub.sessions_remaining = plan.session_limit
            
            # Actualizar pago para coherencia financiera
            last_payment = db.query(models.Payment).filter(
                models.Payment.user_id == sub.user_id
            ).order_by(models.Payment.id.desc()).first()
            
            if last_payment:
                last_payment.amount = plan.price
                last_payment.concept = f"Suscripción: {plan.name} (Editado)"

    if update_data.start_date:
        if isinstance(update_data.start_date, str):
            sub.start_date = datetime.strptime(update_data.start_date, "%Y-%m-%d")
        else:
            sub.start_date = update_data.start_date
    
    if update_data.end_date:
        if isinstance(update_data.end_date, str):
            sub.end_date = datetime.strptime(update_data.end_date, "%Y-%m-%d")
        else:
            sub.end_date = update_data.end_date

    if update_data.status:
        sub.status = update_data.status

    db.commit()
    db.refresh(sub)
    return sub

# ==========================================
# CONTROL DE ASISTENCIA (Helper)
# ==========================================

def register_attendance(db: Session, user_id: int):
    # Lógica auxiliar para endpoints legacy
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        return {"status": "error", "message": "Usuario no encontrado", "access_granted": False}

    subscription = db.query(models.Subscription).filter(
        models.Subscription.user_id == user_id,
        models.Subscription.status == "Active"
    ).order_by(models.Subscription.id.desc()).first()

    if not subscription:
        log = models.Attendance(user_id=user_id, check_in=datetime.now(), access_granted=False)
        db.add(log); db.commit()
        return {"status": "denied", "message": "No tienes plan activo.", "access_granted": False}

    now = datetime.now()
    sub_end = subscription.end_date
    if isinstance(sub_end, date) and not isinstance(sub_end, datetime):
        sub_end = datetime.combine(sub_end, datetime.min.time())
    
    if sub_end < now:
        subscription.status = "Expired"
        log = models.Attendance(user_id=user_id, check_in=now, access_granted=False)
        db.add(log); db.commit()
        return {"status": "denied", "message": "Tu plan ha vencido.", "access_granted": False}

    remaining_msg = ""
    if subscription.sessions_remaining is not None:
        if subscription.sessions_remaining <= 0:
            subscription.status = "Completed"
            log = models.Attendance(user_id=user_id, check_in=now, access_granted=False)
            db.add(log); db.commit()
            return {"status": "denied", "message": "Clases agotadas.", "access_granted": False}
        
        subscription.sessions_remaining -= 1
        remaining_msg = f"Quedan {subscription.sessions_remaining} clases."

    log = models.Attendance(user_id=user_id, check_in=now, access_granted=True)
    db.add(log); db.commit()
    
    return {
        "status": "success", 
        "message": f"¡Bienvenido {user.first_name}! {remaining_msg}", 
        "access_granted": True,
        "plan": subscription.plan.name
    }
    
# ==========================================
# ESTADÍSTICAS DEL DASHBOARD (REAL-TIME)
# ==========================================

def get_dashboard_stats(db: Session):
    # 1. ATLETAS REGISTRADOS
    # Contamos explícitamente a los que tienen rol 'athlete'.
    # Como ahora create_user convierte "Atleta (Cliente)" -> "athlete", esto funcionará.
    total_athletes = db.query(models.User).filter(models.User.role == "athlete").count()

    # 2. SUSCRIPCIONES ACTIVAS
    # Join con User para ignorar datos basura de usuarios borrados
    active_subs = db.query(models.Subscription).join(models.User).filter(
        models.Subscription.status == "Active"
    ).count()

    # 3. ACCESOS HOY
    today = date.today()
    todays_attendance = db.query(models.Attendance).join(models.User).filter(
        func.date(models.Attendance.check_in) == today,
        models.Attendance.access_granted == True
    ).count()

    # 4. INGRESOS DEL MES
    now = datetime.now()
    first_day = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    
    # Suma de pagos del mes actual
    monthly_revenue = db.query(func.sum(models.Payment.amount)).join(models.User).filter(
        models.Payment.date >= first_day
    ).scalar() or 0

    return {
        "active_members": total_athletes,       
        "total_athletes": total_athletes,
        "active_subscriptions": active_subs,    
        "todays_attendance": todays_attendance, 
        "total_revenue": monthly_revenue,       
        "monthly_revenue": monthly_revenue
    }

# ==========================================
# GESTIÓN DE CLASES
# ==========================================

def create_class_session(db: Session, session: schemas.ClassSessionBase):
    db_session = models.ClassSession(**session.dict())
    db.add(db_session); db.commit(); db.refresh(db_session)
    return db_session

def get_classes(db: Session):
    sessions = db.query(models.ClassSession).order_by(models.ClassSession.date_time).all()
    for session in sessions:
        session.booked_count = len(session.bookings)
    return sessions

def create_booking(db: Session, booking: schemas.BookingBase):
    session = db.query(models.ClassSession).filter(models.ClassSession.id == booking.class_session_id).first()
    if not session: return {"error": "Clase no encontrada"}
    
    current_bookings = db.query(models.Booking).filter(models.Booking.class_session_id == session.id).count()
    if current_bookings >= session.capacity: return {"error": "Clase llena"}

    existing = db.query(models.Booking).filter(
        models.Booking.user_id == booking.user_id,
        models.Booking.class_session_id == booking.class_session_id
    ).first()
    if existing: return {"error": "Ya reservaste esta clase"}

    db_booking = models.Booking(**booking.dict())
    db.add(db_booking); db.commit(); db.refresh(db_booking)
    return db_booking

def delete_class_session(db: Session, class_id: int):
    cls = db.query(models.ClassSession).filter(models.ClassSession.id == class_id).first()
    if cls:
        db.query(models.Booking).filter(models.Booking.class_session_id == class_id).delete()
        db.delete(cls); db.commit()
        return True
    return False

def update_class_session(db: Session, class_id: int, name: str, start_time: datetime, coach_name: str, capacity: int):
    cls = db.query(models.ClassSession).filter(models.ClassSession.id == class_id).first()
    if cls:
        cls.name = name # <--- AGREGAR ESTO
        cls.date_time = start_time
        cls.coach_name = coach_name
        cls.capacity = capacity
        db.commit(); db.refresh(cls)
        return cls
    return None

# ==========================================
# REPORTES Y GRÁFICOS
# ==========================================

def get_revenue_chart_data(db: Session):
    thirty_days_ago = datetime.now() - timedelta(days=30)
    results = db.query(
        func.date(models.Payment.date).label("payment_date"),
        func.sum(models.Payment.amount).label("total_revenue")
    ).join(models.User).filter(
        models.Payment.date >= thirty_days_ago
    ).group_by("payment_date").order_by("payment_date").all()
    
    return [{"date": str(r.payment_date), "revenue": r.total_revenue} for r in results]

def get_plan_distribution(db: Session):
    results = db.query(
        models.Plan.name,
        func.count(models.Subscription.id).label("count")
    ).join(models.Subscription).join(models.User).filter(
        models.Subscription.status == "Active"
    ).group_by(models.Plan.name).all()
    return [{"name": r.name, "value": r.count} for r in results]

def get_expiring_alerts(db: Session):
    now = datetime.now()
    alerts = []
    active_subs = db.query(models.Subscription).join(models.User).filter(models.Subscription.status == "Active").all()

    for sub in active_subs:
        if sub.end_date:
            end_dt = sub.end_date
            if isinstance(end_dt, date) and not isinstance(end_dt, datetime):
                end_dt = datetime.combine(end_dt, datetime.min.time())
            
            days_left = (end_dt - now).days
            if 0 <= days_left <= 5:
                alerts.append({
                    "user": f"{sub.user.first_name} {sub.user.last_name}",
                    "plan": sub.plan.name,
                    "type": "Vencimiento",
                    "detail": f"Vence en {days_left} días",
                    "phone": sub.user.phone
                })
                continue 
        
        if sub.sessions_remaining is not None and sub.sessions_remaining <= 2:
            alerts.append({
                "user": f"{sub.user.first_name} {sub.user.last_name}",
                "plan": sub.plan.name,
                "type": "Agotamiento",
                "detail": f"Quedan {sub.sessions_remaining} clases",
                "phone": sub.user.phone
            })
    return alerts

def get_todays_attendance_list(db: Session):
    today = date.today()
    logs = db.query(models.Attendance).join(models.User).filter(
        func.date(models.Attendance.check_in) == today,
        models.Attendance.access_granted == True
    ).order_by(desc(models.Attendance.check_in)).limit(10).all()
    
    output = []
    for log in logs:
        plan_name = "Sin Plan"
        if log.user.subscriptions:
            last_sub = log.user.subscriptions[-1] 
            if last_sub.plan:
                plan_name = last_sub.plan.name
        
        output.append({
            "user": f"{log.user.first_name} {log.user.last_name}", 
            "time": log.check_in, 
            "plan": plan_name
        })
    return output

# ==========================================
# SEGURIDAD Y CONFIG
# ==========================================

def reset_password_secure(db: Session, national_id: str, phone: str, new_password: str):
    user = db.query(models.User).filter(models.User.national_id == national_id, models.User.phone == phone).first()
    if not user: return False
    user.hashed_password = get_password_hash(new_password)
    db.commit()
    return True

def update_plan(db: Session, plan_id: int, price: float, duration: int, sessions: int = None):
    plan = db.query(models.Plan).filter(models.Plan.id == plan_id).first()
    if plan:
        plan.price = price
        plan.duration_days = duration
        plan.session_limit = sessions
        db.commit(); db.refresh(plan)
        return plan
    return None