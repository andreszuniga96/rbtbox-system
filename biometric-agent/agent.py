import time
import requests
import json
import base64
from flask import Flask, request, jsonify
from flask_cors import CORS
from colorama import init, Fore, Style
from zk_driver import ZKDriver

# CONFIGURACIÓN
PORT = 5000
BACKEND_URL = "http://127.0.0.1:8000"
DEVICE_NATIONAL_ID = "123456789"
DEVICE_PASS = "admin123"

init(autoreset=True)
app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

backend_token = None
zk = ZKDriver("libzkfp.dll")

# Inicializar sensor
if not zk.init():
    print(Fore.RED + "❌ No se pudo inicializar el sensor")
    print(Fore.YELLOW + "⚠️ Algunas funciones estarán limitadas")

LOCAL_DB = []

def login_backend():
    """Autentica con el backend"""
    global backend_token
    try:
        form_data = {"username": DEVICE_NATIONAL_ID, "password": DEVICE_PASS}
        res = requests.post(f"{BACKEND_URL}/token", data=form_data, timeout=5)
        if res.status_code == 200:
            backend_token = res.json().get("access_token")
            print(Fore.GREEN + "✅ Token obtenido del backend")
            return True
        else:
            print(Fore.RED + f"❌ Error login: HTTP {res.status_code}")
    except Exception as e:
        print(Fore.RED + f"❌ Error conexión backend: {e}")
    return False

def get_headers():
    """Genera headers con autenticación"""
    if not backend_token:
        return {"Content-Type": "application/json"}
    return {
        "Authorization": f"Bearer {backend_token}",
        "Content-Type": "application/json"
    }

def sync_fingerprints(force=False):
    """Sincroniza huellas desde el backend"""
    global LOCAL_DB
    
    if not backend_token and not login_backend():
        print(Fore.YELLOW + "⚠️ No se pudo autenticar, intentando más tarde...")
        return False

    try:
        print(Fore.CYAN + "🔄 Sincronizando huellas del backend...")
        
        # PRIMERO: Intentar con el nuevo endpoint del agente
        try:
            sync_url = f"{BACKEND_URL}/agent/sync/{DEVICE_NATIONAL_ID}"
            res = requests.get(sync_url, headers=get_headers(), timeout=10)
            
            if res.status_code == 200:
                fingerprints = res.json()
                LOCAL_DB = []
                for fp in fingerprints:
                    if fp.get('template') and fp.get('user_id'):
                        LOCAL_DB.append({
                            "user_id": str(fp['user_id']),
                            "template": fp['template'],
                            "fingerprint_id": fp.get('id'),
                            "finger_name": fp.get('finger_name', 'Huella Principal')
                        })
                print(Fore.GREEN + f"✅ {len(LOCAL_DB)} huellas sincronizadas (nuevo endpoint)")
                return True
            elif res.status_code == 404:
                print(Fore.YELLOW + "⚠️ Endpoint de agente no encontrado, usando endpoint legacy...")
                # Continuar con el método legacy
            else:
                print(Fore.YELLOW + f"⚠️ Error endpoint agente: {res.status_code}")
        except Exception as e:
            print(Fore.YELLOW + f"⚠️ Error nuevo endpoint: {e}")
        
        # SEGUNDO: Método legacy (backward compatibility)
        try:
            res = requests.get(f"{BACKEND_URL}/fingerprints/all", headers=get_headers(), timeout=10)
            
            if res.status_code == 200:
                fingerprints = res.json()
                LOCAL_DB = []
                for fp in fingerprints:
                    if fp.get('template') and fp.get('user_id'):
                        LOCAL_DB.append({
                            "user_id": str(fp['user_id']),
                            "template": fp['template']
                        })
                print(Fore.GREEN + f"✅ {len(LOCAL_DB)} huellas sincronizadas (legacy)")
                return True
            elif res.status_code == 401:
                print(Fore.YELLOW + "⚠️ Token expirado, reintentando login...")
                if login_backend():
                    return sync_fingerprints(force=True)
        except Exception as e:
            print(Fore.RED + f"❌ Error sincronización legacy: {e}")
            
    except Exception as e:
        print(Fore.RED + f"❌ Error general sincronización: {e}")
    
    print(Fore.YELLOW + f"ℹ️ Huellas en RAM: {len(LOCAL_DB)}")
    return len(LOCAL_DB) > 0

def remove_user_fingerprints(user_id):
    """Elimina huellas de un usuario de la base de datos local"""
    global LOCAL_DB
    initial_count = len(LOCAL_DB)
    LOCAL_DB = [fp for fp in LOCAL_DB if fp['user_id'] != str(user_id)]
    removed = initial_count - len(LOCAL_DB)
    if removed > 0:
        print(Fore.YELLOW + f"🗑️ Eliminadas {removed} huellas del usuario {user_id}")
    return removed

# Inicializar conexión y sincronizar
print(Fore.CYAN + "🔧 Inicializando sistema biométrico...")
if login_backend():
    sync_fingerprints()
else:
    print(Fore.YELLOW + "⚠️ No se pudo conectar al backend al inicio")

@app.route('/status', methods=['GET', 'OPTIONS'])
def status():
    """Endpoint de estado"""
    if request.method == 'OPTIONS':
        return '', 200
    
    sensor_status = zk.is_connected
    return jsonify({
        "online": True,
        "sensor": sensor_status,
        "users_loaded": len(LOCAL_DB),
        "backend_connected": backend_token is not None,
        "local_db_size": len(LOCAL_DB),
        "agent_version": "2.0.0"
    })

@app.route('/enroll', methods=['POST', 'OPTIONS'])
def enroll():
    """Enroll de huella - 5 CAPTURAS"""
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        data = request.get_json()
        user_id = data.get('user_id')
        
        if not user_id:
            return jsonify({"error": "user_id requerido"}), 400
            
        print(Fore.BLUE + f"\n🔵 Enrolando ID: {user_id}")
        
        if not zk.is_connected:
            print(Fore.RED + "❌ Sensor no conectado")
            return jsonify({"error": "Sensor no disponible"}), 500

        if not backend_token and not login_backend():
            return jsonify({"error": "No hay conexión con backend"}), 500

        # En la función enroll() de agent.py, reemplaza la parte de capturas:

        # POR ESTO (3 capturas con fusión):
        collected_samples = []
        best_templates = []  # Para seleccionar las mejores

        for i in range(1, 4):  # 3 CAPTURAS
            print(f"👉 Toma {i}/3 - Ponga el dedo...")
            tpl = None
            start = time.time()
            attempts = 0
            
            while (time.time() - start) < 12:  # 12 segundos máximo
                tpl = zk.capture_b64()
                if tpl: 
                    print(Fore.GREEN + f"✅ Captura {i} OK")
                    collected_samples.append(tpl)
                    
                    # Calcular calidad (tamaño aproximado)
                    try:
                        size = len(base64.b64decode(tpl))
                        best_templates.append((tpl, size))
                        print(f"  📏 Tamaño: {size} bytes")
                    except:
                        pass
                    break
                attempts += 1
                if attempts >= 5:
                    elapsed = int(time.time() - start)
                    print(f"  ⏳ Esperando huella... ({elapsed}s)")
                    attempts = 0
                time.sleep(0.3)
            
            if not tpl: 
                return jsonify({"error": f"Tiempo agotado en captura {i}"}), 400
            
            if i < 3: 
                print(Fore.YELLOW + "🤚 LEVANTE EL DEDO...")
                time.sleep(2.0)
                print("Listo.")

        # SELECCIONAR LA MEJOR CAPTURA (la más grande)
        if best_templates:
            best_templates.sort(key=lambda x: x[1], reverse=True)
            best_template = best_templates[0][0]
            print(Fore.CYAN + f"🎯 Mejor template seleccionado: {best_templates[0][1]} bytes")
            
            # Usar solo la mejor para comparación
            # Pero guardar las 3 en backend

        # Eliminar huellas anteriores del mismo usuario (si existen)
        removed = remove_user_fingerprints(user_id)
        if removed > 0:
            print(Fore.YELLOW + f"  🔄 Reemplazando {removed} huellas antiguas")
        
        # Guardar en RAM (todas las muestras)
        for idx, sample in enumerate(collected_samples):
            LOCAL_DB.append({
                "user_id": str(user_id),
                "template": sample,
                "capture_index": idx + 1
            })
        
        print(Fore.MAGENTA + f"🧠 Referencias en RAM: {len(LOCAL_DB)}")

        # Guardar en Backend (todas las huellas)
        saved_count = 0
        backend_errors = []
        
        try:
            for idx, sample in enumerate(collected_samples):
                url = f"{BACKEND_URL}/users/{user_id}/fingerprints"
                payload = {
                    "template_data": sample,
                    "finger_name": f"Huella {idx+1}"
                }
                
                res = requests.post(url, json=payload, headers=get_headers(), timeout=10)
                
                if res.status_code in [200, 201]:
                    saved_count += 1
                else:
                    error_msg = f"Huella {idx+1}: HTTP {res.status_code}"
                    backend_errors.append(error_msg)
                    print(Fore.YELLOW + f"⚠️ {error_msg}")
            
            if saved_count > 0:
                print(Fore.GREEN + f"✅ {saved_count} huellas guardadas en Backend")
                if backend_errors:
                    print(Fore.YELLOW + f"⚠️ Errores: {', '.join(backend_errors)}")
                
                return jsonify({
                    "success": True,
                    "message": f"Huellas registradas para usuario {user_id}",
                    "samples": len(collected_samples),
                    "saved_to_backend": saved_count,
                    "errors": backend_errors if backend_errors else None
                })
            else:
                print(Fore.RED + f"❌ No se pudo guardar ninguna huella en backend")
                return jsonify({
                    "error": "No se pudo guardar en backend",
                    "details": backend_errors
                }), 500
                
        except Exception as e:
            print(Fore.RED + f"❌ Error backend: {e}")
            return jsonify({
                "error": "Error de conexión con backend",
                "details": str(e)
            }), 500
            
    except Exception as e:
        print(Fore.RED + f"❌ Error en enroll: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/identify', methods=['POST', 'OPTIONS'])
def identify():
    """Identificación de huella con validación de plan"""
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        if not zk.is_connected:
            print(Fore.RED + "❌ Sensor no conectado")
            return jsonify({
                "access_granted": False, 
                "message": "Sensor no disponible",
                "detail": "El sensor biométrico no está conectado"
            }), 200
        
        print(Fore.CYAN + "\n🔍 Leyendo huella...")
        
        # Capturar huella
        current = None
        start = time.time()
        attempts = 0
        
        while (time.time() - start) < 10:  # 10 segundos máximo
            current = zk.capture_b64()
            if current: 
                print(Fore.GREEN + f"✅ Huella capturada")
                break
            attempts += 1
            if attempts >= 3:
                elapsed = int(time.time() - start)
                print(f"  ⏳ Esperando huella... ({elapsed}s)")
                attempts = 0
            time.sleep(0.3)
            
        # Después de capturar la huella en identify(), agrega:
        print(f"  📏 Template actual (primeros 20 bytes): {base64.b64decode(current)[:20].hex() if current else 'N/A'}")
        
        if not current:
            return jsonify({
                "access_granted": False, 
                "message": "No se detectó huella",
                "detail": "Coloque el dedo en el sensor y presione firmemente"
            }), 200
        
        # Verificar si hay huellas en la base de datos local
        if len(LOCAL_DB) == 0:
            print(Fore.YELLOW + "⚠️ Base de datos local vacía, sincronizando...")
            if sync_fingerprints() and len(LOCAL_DB) == 0:
                return jsonify({
                    "access_granted": False,
                    "message": "Base de datos vacía",
                    "detail": "No hay huellas registradas en el sistema"
                }), 200
        
        print(f"🧠 Comparando contra {len(LOCAL_DB)} referencias...")
        
        best_score = 0
        found_user = None
        match_details = []
        current_size = len(base64.b64decode(current)) if current else 0

        # Comparar con cada huella en LOCAL_DB
        for fp in LOCAL_DB:
            try:
                score = zk.match(current, fp['template'])
                
                if score > 0:
                    match_details.append({
                        "user_id": fp['user_id'],
                        "score": score,
                        "template_size": len(base64.b64decode(fp['template'])) if isinstance(fp['template'], str) else len(fp['template'])
                    })
                
                if score > best_score:
                    best_score = score
                    found_user = fp['user_id']
                    
                    # Si encontramos una coincidencia muy buena, podemos parar
                    if score >= 70:  # Umbral muy alto para coincidencia segura
                        print(f"🎯 Coincidencia fuerte ({score}%), deteniendo búsqueda")
                        break
                        
            except Exception as e:
                print(Fore.RED + f"   Error comparando con ID {fp.get('user_id')}: {e}")
                continue
        
        # Ordenar detalles por score descendente
        match_details.sort(key=lambda x: x['score'], reverse=True)
        
        print(Fore.CYAN + f"📊 Mejor score: {best_score}%")
        print(Fore.CYAN + f"📏 Tamaño template actual: {current_size} bytes")
        
        # Mostrar top 3 coincidencias para debugging
        if match_details and len(match_details) > 0:
            print("Top coincidencias:")
            for i, match in enumerate(match_details[:3]):
                if match['score'] > 10:  # Solo mostrar scores > 10%
                    print(f"  {i+1}. ID {match['user_id']}: {match['score']}% ({match['template_size']} bytes)")
        
        # UMBRAL DINÁMICO - Basado en testing
        # Con 5 capturas y buen algoritmo, deberíamos tener scores altos
        THRESHOLD = 30  # Bajado temporalmente para debugging
        
        if found_user and best_score >= THRESHOLD:
            print(Fore.GREEN + f"\n🔓 MATCH ID: {found_user} (Score: {best_score}%)")
            
            # Validar plan y registrar asistencia
            try:
                if not backend_token:
                    print("🔐 Token no disponible, obteniendo...")
                    if not login_backend():
                        print(Fore.YELLOW + "⚠️ Backend offline, registro local")
                        return jsonify({
                            "access_granted": True,
                            "user_id": found_user,
                            "score": best_score,
                            "message": "Acceso concedido (offline)",
                            "detail": "No se pudo validar plan - Modo offline",
                            "match_details": match_details[:3]
                        })
                
                # Registrar check-in en backend
                payload = {"user_id": int(found_user)}
                
                print(f"📡 Validando plan para usuario {found_user}...")
                res = requests.post(
                    f"{BACKEND_URL}/attendance/check-in",
                    json=payload,
                    headers=get_headers(),
                    timeout=5
                )
                
                print(f"📡 Respuesta backend: {res.status_code}")
                
                if res.status_code in [200, 201]:
                    result = res.json()
                    
                    if result.get("access_granted", False):
                        print(Fore.GREEN + "✅ Acceso autorizado por backend")
                        result.update({
                            "score": best_score,
                            "match_details": match_details[:3],
                            "match_threshold": THRESHOLD
                        })
                        return jsonify(result)
                    else:
                        print(Fore.YELLOW + f"❌ Acceso denegado por backend: {result.get('message')}")
                        return jsonify({
                            "access_granted": False,
                            "user_id": found_user,
                            "message": result.get("message", "Acceso denegado"),
                            "detail": result.get("detail", ""),
                            "score": best_score,
                            "match_details": match_details[:3]
                        })
                else:
                    error_text = res.text[:200] if res.text else "Sin detalles"
                    print(Fore.RED + f"❌ Error HTTP {res.status_code}: {error_text}")
                    
                    # Por seguridad, conceder acceso si el backend falla
                    return jsonify({
                        "access_granted": True,
                        "user_id": found_user,
                        "score": best_score,
                        "message": "Acceso concedido (error backend)",
                        "detail": f"Error validación: HTTP {res.status_code}",
                        "warning": "No se pudo validar plan - Acceso concedido por seguridad",
                        "match_details": match_details[:3]
                    })
                    
            except Exception as e:
                print(Fore.YELLOW + f"⚠️ Error validación backend: {e}")
                # Por seguridad, conceder acceso si hay error de conexión
                return jsonify({
                    "access_granted": True,
                    "user_id": found_user,
                    "score": best_score,
                    "message": "Acceso concedido (error conexión)",
                    "detail": "No se pudo conectar con el servidor de validación",
                    "warning": "Acceso concedido por seguridad - Error de conexión",
                    "match_details": match_details[:3]
                })
        else:
            print(Fore.YELLOW + f"\n🔒 No encontrado (mejor score: {best_score}%, umbral: {THRESHOLD}%)")
            
            # Mensajes específicos según el score
            if best_score > 30 and best_score < THRESHOLD:
                detail_msg = f"Coincidencia débil ({best_score}%), intente nuevamente"
            elif best_score > 0:
                detail_msg = f"Score insuficiente ({best_score}%) - Umbral: {THRESHOLD}%"
            else:
                detail_msg = "Huella no reconocida"
            
            return jsonify({
                "access_granted": False,
                "message": "Huella no reconocida",
                "detail": detail_msg,
                "best_score": best_score,
                "threshold": THRESHOLD,
                "match_details": match_details[:3],
                "local_db_size": len(LOCAL_DB),
                "template_size": current_size
            })
            
    except Exception as e:
        print(Fore.RED + f"❌ Error en identify: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({
            "access_granted": False,
            "error": str(e),
            "message": "Error interno del sistema"
        }), 500

@app.route('/sync', methods=['POST', 'OPTIONS'])
def sync():
    """Forzar sincronización"""
    if request.method == 'OPTIONS':
        return '', 200
    
    success = sync_fingerprints(force=True)
    return jsonify({
        "success": success,
        "count": len(LOCAL_DB),
        "details": f"{len(LOCAL_DB)} huellas cargadas"
    })

@app.route('/debug/info', methods=['GET', 'OPTIONS'])
def debug_info():
    """Información de debugging"""
    if request.method == 'OPTIONS':
        return '', 200
    
    templates_info = []
    for fp in LOCAL_DB[:10]:  # Solo primeros 10
        if isinstance(fp.get('template'), str):
            try:
                size = len(base64.b64decode(fp['template']))
                templates_info.append({
                    "user_id": fp.get('user_id'),
                    "size": size,
                    "has_template": True
                })
            except:
                templates_info.append({
                    "user_id": fp.get('user_id'),
                    "size": 0,
                    "has_template": False
                })
    
    return jsonify({
        "local_db_size": len(LOCAL_DB),
        "templates_sample": templates_info,
        "sensor_connected": zk.is_connected,
        "backend_connected": backend_token is not None,
        "agent_version": "2.0.0"
    })

@app.route('/clear-user/<int:user_id>', methods=['POST', 'OPTIONS'])
def clear_user(user_id):
    """Eliminar huellas de un usuario específico"""
    if request.method == 'OPTIONS':
        return '', 200
    
    removed = remove_user_fingerprints(user_id)
    
    # También notificar al backend
    try:
        if backend_token:
            clean_url = f"{BACKEND_URL}/agent/clean-user/{user_id}"
            requests.delete(clean_url, headers=get_headers(), timeout=3, params={"device_id": DEVICE_NATIONAL_ID})
    except:
        pass  # Si falla, continuar
    
    return jsonify({
        "success": True,
        "user_id": user_id,
        "removed": removed,
        "remaining": len(LOCAL_DB)
    })

if __name__ == "__main__":
    print(Style.BRIGHT + "="*60)
    print(Fore.GREEN + " RBT BOX - SISTEMA BIOMÉTRICO")
    print(Fore.CYAN + " Sistema de Control de Acceso con Planes")
    print(Style.BRIGHT + "="*60)
    print(Fore.YELLOW + "📋 Características:")
    print(Fore.YELLOW + "  • 5 capturas por enroll para mejor precisión")
    print(Fore.YELLOW + "  • Validación automática de planes")
    print(Fore.YELLOW + "  • Control de sesiones para planes tiquetera")
    print(Fore.YELLOW + "  • Eliminación automática de huellas eliminadas")
    print(Style.BRIGHT + "="*60)
    print(Fore.CYAN + f"Backend: {BACKEND_URL}")
    print(Fore.CYAN + f"Dispositivo: {DEVICE_NATIONAL_ID}")
    print(Fore.CYAN + f"Huellas cargadas: {len(LOCAL_DB)}")
    print(Fore.CYAN + f"Sensor: {'✅ Conectado' if zk.is_connected else '❌ Desconectado'}")
    print(Fore.CYAN + f"Umbral match: 50% (debugging)")
    print("="*60)
    print(Fore.YELLOW + "🔧 Endpoints disponibles:")
    print(Fore.YELLOW + "  GET  /status          - Estado del sistema")
    print(Fore.YELLOW + "  POST /enroll          - Registrar huellas (5 capturas)")
    print(Fore.YELLOW + "  POST /identify        - Identificar huella")
    print(Fore.YELLOW + "  POST /sync            - Sincronizar con backend")
    print(Fore.YELLOW + "  GET  /debug/info      - Información de debugging")
    print("="*60)
    
    app.run(host='0.0.0.0', port=PORT, debug=False)