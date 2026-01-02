# backend/cleanup_fingerprints.py
import sys
sys.path.append('.')

from sqlalchemy.orm import Session
from database import SessionLocal
import models

def cleanup_fingerprints_for_user(user_id: int):
    """Elimina todas las huellas de un usuario"""
    db = SessionLocal()
    try:
        # Buscar huellas del usuario
        fingerprints = db.query(models.Fingerprint).filter(
            models.Fingerprint.user_id == user_id
        ).all()
        
        count = len(fingerprints)
        if count > 0:
            # Eliminar huellas
            for fp in fingerprints:
                db.delete(fp)
            db.commit()
            print(f"✅ Eliminadas {count} huellas del usuario {user_id}")
        else:
            print(f"ℹ️ No hay huellas para el usuario {user_id}")
            
        return count
    except Exception as e:
        print(f"❌ Error eliminando huellas: {e}")
        db.rollback()
        return 0
    finally:
        db.close()

def sync_with_agent(user_id: int):
    """Notifica al agente para eliminar huellas locales"""
    try:
        import requests
        # Notificar al agente para limpiar cache local
        response = requests.post(
            f"http://127.0.0.1:5000/clear-user/{user_id}",
            timeout=5
        )
        if response.status_code == 200:
            print(f"✅ Agente notificado para usuario {user_id}")
        else:
            print(f"⚠️ No se pudo notificar al agente: {response.status_code}")
    except Exception as e:
        print(f"⚠️ Error notificando agente: {e}")

if __name__ == "__main__":
    if len(sys.argv) > 1:
        user_id = int(sys.argv[1])
        print(f"🧹 Limpiando huellas del usuario {user_id}")
        deleted = cleanup_fingerprints_for_user(user_id)
        sync_with_agent(user_id)
    else:
        print("Uso: python cleanup_fingerprints.py <user_id>")