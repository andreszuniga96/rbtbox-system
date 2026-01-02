from zk_driver import ZKDriver
import time

print("=== PRUEBA ZK9500 ===")

zk = ZKDriver("libzkfp.dll")
zk.load_driver()
zk.init()

print("\nColoca el dedo...\n")

while True:
    ret, img, tpl = zk.capture()
    print(f"RET={ret} - image={len(img)} bytes - tpl={len(tpl)} bytes")

    if ret == 0:
        print("✅ Huella capturada correctamente.")
        break

    time.sleep(0.2)

zk.close()
