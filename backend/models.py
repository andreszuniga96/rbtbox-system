from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, DateTime, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

# ... (Clases Plan, Subscription, Attendance, ClassSession, Booking se mantienen IGUAL) ...

class Plan(Base):
    __tablename__ = "plans"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    price = Column(Float)
    duration_days = Column(Integer)
    session_limit = Column(Integer, nullable=True)
    subscriptions = relationship("Subscription", back_populates="plan")

class Subscription(Base):
    __tablename__ = "subscriptions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    plan_id = Column(Integer, ForeignKey("plans.id"))
    start_date = Column(DateTime)
    end_date = Column(DateTime)
    sessions_remaining = Column(Integer, nullable=True)
    status = Column(String) 
    
    user = relationship("User", back_populates="subscriptions")
    plan = relationship("Plan", back_populates="subscriptions")

class Attendance(Base):
    __tablename__ = "attendance"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    check_in = Column(DateTime(timezone=True), server_default=func.now())
    access_granted = Column(Boolean)
    
    user = relationship("User", back_populates="attendance")

class Booking(Base):
    __tablename__ = "bookings"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    class_session_id = Column(Integer, ForeignKey("class_sessions.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    user = relationship("User", back_populates="bookings")
    class_session = relationship("ClassSession", back_populates="bookings")

class ClassSession(Base):
    __tablename__ = "class_sessions"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    coach_name = Column(String)
    date_time = Column(DateTime)
    capacity = Column(Integer)
    
    bookings = relationship("Booking", back_populates="class_session")

class Payment(Base):
    __tablename__ = "payments"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    amount = Column(Float)
    date = Column(DateTime(timezone=True), server_default=func.now())
    payment_method = Column(String)
    concept = Column(String)
    
    user = relationship("User", back_populates="payments")

# --- NUEVA TABLA: HUELLAS DACTILARES ---
class Fingerprint(Base):
    __tablename__ = "fingerprints"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    template_data = Column(String, nullable=False) # El hash largo de la huella
    finger_name = Column(String, nullable=True) # Ej: "Indice Derecho"
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="fingerprints")

# --- USUARIO ACTUALIZADO ---
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    national_id = Column(String, unique=True, index=True, nullable=False)
    
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True)
    phone = Column(String)
    
    eps = Column(String, nullable=True)
    emergency_contact_name = Column(String, nullable=True)
    emergency_contact_phone = Column(String, nullable=True)
    emergency_contact_email = Column(String, nullable=True)
    
    hashed_password = Column(String, nullable=True)
    role = Column(String, default="athlete") 
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    subscriptions = relationship("Subscription", back_populates="user")
    attendance = relationship("Attendance", back_populates="user")
    bookings = relationship("Booking", back_populates="user")
    payments = relationship("Payment", back_populates="user")
    fingerprints = relationship("Fingerprint", back_populates="user") # Relación 1 a N