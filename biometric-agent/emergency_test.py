# emergency_test.py
import sys
sys.path.append('.')

from zk_driver import ZKDriver
import base64

def emergency_match_test():
    """Test de emergencia: captura y compara inmediatamente"""
    print("🚨 TEST DE EMERGENCIA - MATCH DIRECT")
    print("="*60)
    
    driver = ZKDriver()
    if not driver.init():
        print("❌ No se pudo inicializar")
        return
    
    # Capturar primera huella
    print("\n📸 CAPTURA 1 - Ponga el dedo...")
    input("Presione Enter cuando tenga el dedo en el sensor...")
    
    template1 = driver.capture_b64()
    if not template1:
        print("❌ Falló captura 1")
        driver.close()
        return
    
    raw1 = base64.b64decode(template1)
    print(f"✅ Template 1: {len(raw1)} bytes, {len(template1)} chars B64")
    
    # Capturar segunda huella (debería ser el mismo dedo)
    print("\n🤚 Levante el dedo...")
    input("Presione Enter cuando haya levantado el dedo...")
    
    print("\n📸 CAPTURA 2 - Ponga el MISMO dedo...")
    input("Presione Enter cuando tenga el dedo en el sensor...")
    
    template2 = driver.capture_b64()
    if not template2:
        print("❌ Falló captura 2")
        driver.close()
        return
    
    raw2 = base64.b64decode(template2)
    print(f"✅ Template 2: {len(raw2)} bytes, {len(template2)} chars B64")
    
    # Comparar
    print("\n🔍 COMPARANDO...")
    print(f"  Template 1 size: {len(raw1)} bytes")
    print(f"  Template 2 size: {len(raw2)} bytes")
    
    # Comparación manual simple
    min_size = min(len(raw1), len(raw2))
    if min_size > 0:
        bytes_equal = 0
        for i in range(min_size):
            if raw1[i] == raw2[i]:
                bytes_equal += 1
        
        similarity = (bytes_equal * 100) / min_size
        print(f"\n📊 SIMILITUD MANUAL: {similarity:.2f}%")
        print(f"  Bytes iguales: {bytes_equal}/{min_size}")
        
        if similarity > 60:
            print("✅✅ MUY SIMILARES (probablemente mismo dedo)")
        elif similarity > 40:
            print("✅ SIMILARES (posiblemente mismo dedo)")
        elif similarity > 20:
            print("⚠️ POCO SIMILARES (posible dedo diferente)")
        else:
            print("❌ MUY DIFERENTES (diferente dedo)")
    
    # Usar driver.match
    print("\n🔍 USANDO DRIVER.MATCH...")
    score = driver.match(template1, template2)
    print(f"📊 SCORE DEL DRIVER: {score}%")
    
    if score > 50:
        print("✅✅ DRIVER REPORT: MATCH")
    elif score > 30:
        print("✅ DRIVER REPORT: POSIBLE MATCH")
    else:
        print("❌ DRIVER REPORT: NO MATCH")
    
    # Guardar para análisis
    with open("emergency_template1.txt", "w") as f:
        f.write(template1)
    with open("emergency_template2.txt", "w") as f:
        f.write(template2)
    
    print(f"\n💾 Templates guardados en:")
    print(f"  emergency_template1.txt")
    print(f"  emergency_template2.txt")
    
    driver.close()

if __name__ == "__main__":
    emergency_match_test()