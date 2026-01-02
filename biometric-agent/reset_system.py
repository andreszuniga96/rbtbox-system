# reset_system.py
import os
import sys

def reset_system():
    """Limpia el sistema y reinicia"""
    print("🧹 LIMPIANDO SISTEMA...")
    
    # Archivos a eliminar
    files_to_remove = [
        "emergency_template1.txt",
        "emergency_template2.txt",
        "template_1.txt",
        "template_2.txt",
        "template_3.txt",
        "test_template.txt",
        "match_results.json"
    ]
    
    for file in files_to_remove:
        if os.path.exists(file):
            os.remove(file)
            print(f"✅ Eliminado: {file}")
    
    print("\n🔧 REINICIANDO AGENTE...")
    print("Ejecute: py agent.py")
    
    # Opcional: matar proceso si está corriendo
    try:
        os.system("taskkill /F /IM python.exe 2>nul")
    except:
        pass

if __name__ == "__main__":
    reset_system()