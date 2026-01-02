import ctypes
from ctypes import create_string_buffer, byref, c_int, c_uint, c_void_p, POINTER, c_ubyte, cast, memmove, memset
import base64
import os

class ZKDriver:
    def __init__(self, dll_name="libzkfp.dll"):
        self.zkfp = None
        self.dev_handle = None
        self.is_connected = False
        self.temp_size = 2048
        self.img_size = 256 * 1024
        self.dll_name = dll_name
        
        # Buffers
        self.img_buf = None
        self.tmp_buf = None
        self.buf1 = None
        self.buf2 = None
        
        self.load_driver()

    def load_driver(self):
        """Carga la DLL"""
        base_path = os.path.dirname(os.path.abspath(__file__))
        dll_path = os.path.join(base_path, self.dll_name)
        
        if not os.path.exists(dll_path):
            print(f"❌ No se encuentra {dll_path}")
            return False

        try:
            if hasattr(os, 'add_dll_directory'):
                os.add_dll_directory(base_path)
            
            self.zkfp = ctypes.WinDLL(dll_path)
            
            # Configurar funciones
            self.zkfp.ZKFPM_Init.restype = c_int
            self.zkfp.ZKFPM_Terminate.restype = c_int
            self.zkfp.ZKFPM_GetDeviceCount.restype = c_int
            self.zkfp.ZKFPM_OpenDevice.argtypes = [c_int]
            self.zkfp.ZKFPM_OpenDevice.restype = c_void_p
            self.zkfp.ZKFPM_CloseDevice.argtypes = [c_void_p]
            self.zkfp.ZKFPM_CloseDevice.restype = c_int
            
            # Captura
            self.zkfp.ZKFPM_AcquireFingerprint.argtypes = [
                c_void_p,
                POINTER(c_ubyte),
                c_uint,
                POINTER(c_ubyte),
                POINTER(c_uint)
            ]
            self.zkfp.ZKFPM_AcquireFingerprint.restype = c_int
            
            # Match (si existe)
            if hasattr(self.zkfp, 'ZKFPM_MatchFinger'):
                self.zkfp.ZKFPM_MatchFinger.argtypes = [
                    c_void_p,
                    POINTER(c_ubyte),
                    POINTER(c_ubyte)
                ]
                self.zkfp.ZKFPM_MatchFinger.restype = c_int
                print("✅ Función ZKFPM_MatchFinger encontrada")
            
            return True
            
        except Exception as e:
            print(f"❌ Error cargando driver: {e}")
            return False

    def init_sdk(self):
        """Inicializa SDK"""
        if not self.zkfp:
            return False
        
        try:
            ret = self.zkfp.ZKFPM_Init()
            
            if ret != 0 and ret != 1:
                print(f"❌ Error SDK: {ret}")
                return False
            
            count = self.zkfp.ZKFPM_GetDeviceCount()
            if count == 0:
                print("❌ No hay dispositivos conectados")
                return False
            
            self.dev_handle = self.zkfp.ZKFPM_OpenDevice(0)
            if not self.dev_handle:
                print("❌ No se pudo abrir dispositivo")
                return False
            
            # Inicializar buffers
            self.img_buf = create_string_buffer(self.img_size)
            self.tmp_buf = create_string_buffer(self.temp_size)
            self.buf1 = create_string_buffer(self.temp_size)
            self.buf2 = create_string_buffer(self.temp_size)
            
            self.is_connected = True
            print("✅ Sensor inicializado correctamente")
            return True
            
        except Exception as e:
            print(f"❌ Error init_sdk: {e}")
            return False

    def init(self):
        """Inicializa driver"""
        if not self.is_connected:
            return self.init_sdk()
        return True

    def capture_template(self):
        """Captura template"""
        if not self.is_connected:
            print("❌ Dispositivo no conectado")
            return None, 0
        
        try:
            sz = c_uint(self.temp_size)
            memset(self.tmp_buf, 0, self.temp_size)
            
            p_img = cast(self.img_buf, POINTER(c_ubyte))
            p_tmp = cast(self.tmp_buf, POINTER(c_ubyte))
            
            ret = self.zkfp.ZKFPM_AcquireFingerprint(
                self.dev_handle, 
                p_img, 
                len(self.img_buf),
                p_tmp, 
                byref(sz)
            )
            
            if ret == 0 and sz.value > 100:
                return self.tmp_buf.raw[:sz.value], sz.value
            else:
                print(f"❌ Error en captura: código {ret}, tamaño: {sz.value}")
                
        except Exception as e:
            print(f"❌ Excepción en capture_template: {e}")
        
        return None, 0

    def capture_b64(self):
        """Captura template en base64"""
        raw, size = self.capture_template()
        if raw and size > 0:
            try:
                b64_data = base64.b64encode(raw).decode('utf-8')
                if len(b64_data) > 50:
                    return b64_data
            except Exception as e:
                print(f"❌ Error codificando base64: {e}")
        
        return None

    def match(self, template_1, template_2):
        """
        Compara dos templates - ALGORITMO MEJORADO para 3 capturas.
        """
        if not self.is_connected:
            return 0
        
        try:
            # Decodificar templates
            if isinstance(template_1, str):
                b1 = base64.b64decode(template_1)
            else:
                b1 = template_1
                
            if isinstance(template_2, str):
                b2 = base64.b64decode(template_2)
            else:
                b2 = template_2
            
            if len(b1) < 100 or len(b2) < 100:
                return 0
            
            # 1. INTENTAR CON HARDWARE PRIMERO
            if hasattr(self.zkfp, 'ZKFPM_MatchFinger'):
                memset(self.buf1, 0, self.temp_size)
                memset(self.buf2, 0, self.temp_size)
                
                memmove(self.buf1, b1, min(len(b1), self.temp_size))
                memmove(self.buf2, b2, min(len(b2), self.temp_size))
                
                p1 = cast(self.buf1, POINTER(c_ubyte))
                p2 = cast(self.buf2, POINTER(c_ubyte))
                
                score = self.zkfp.ZKFPM_MatchFinger(self.dev_handle, p1, p2)
                
                if score >= 0:
                    print(f"  📊 Score hardware: {score}%")
                    return min(100, max(0, score))
                else:
                    print(f"  ⚠️ Hardware error: {score}, usando software")
            
            # 2. ALGORITMO SOFTWARE MEJORADO
            min_len = min(len(b1), len(b2))
            max_len = max(len(b1), len(b2))
            
            # Estrategia 1: Comparación de CABECERA (primeros 100 bytes)
            # Las huellas tienen patrones fijos al inicio
            header_size = min(100, min_len)
            header_equal = 0
            for i in range(header_size):
                if b1[i] == b2[i]:
                    header_equal += 1
            header_similarity = (header_equal * 100) / header_size
            
            # Estrategia 2: Comparación de ZONAS CLAVE (bytes 100-300)
            # Zona donde están las características principales
            if min_len > 300:
                zone_start = 100
                zone_end = min(300, min_len)
                zone_size = zone_end - zone_start
                zone_equal = 0
                for i in range(zone_start, zone_end):
                    if b1[i] == b2[i]:
                        zone_equal += 1
                zone_similarity = (zone_equal * 100) / zone_size
            else:
                zone_similarity = header_similarity * 0.8
            
            # Estrategia 3: Similitud de ESTRUCTURA (patrones de bytes)
            # Buscar patrones similares en todo el template
            pattern_matches = 0
            scan_steps = min_len // 10

            if scan_steps > 10:
                for step in range(0, min_len - 10, scan_steps):
                    # Comparar pequeños bloques
                    block1 = b1[step:step+5]
                    block2 = b2[step:step+5]
                    if block1 == block2:
                        pattern_matches += 1
                pattern_similarity = (pattern_matches * 100) / (min_len // scan_steps)
            else:
                pattern_similarity = 50
            
            # Estrategia 4: Similitud de tamaño (menos peso)
            size_similarity = 100 - (abs(len(b1) - len(b2)) * 100 / max_len)
            
            # PONDERACIÓN MEJORADA para huellas dactilares
            # Cabecera es lo más importante (40%), luego zona (30%), patrones (20%), tamaño (10%)
            final_score = (
                header_similarity * 0.4 +
                zone_similarity * 0.3 +
                pattern_similarity * 0.2 +
                size_similarity * 0.1
            )
            
            # BONUS: Si la cabecera es muy similar (>70%), aumentar score
            if header_similarity > 70:
                final_score = min(100, final_score * 1.2)
            
            # BONUS: Si son del mismo tamaño aproximado, aumentar
            if abs(len(b1) - len(b2)) < 50:
                final_score = min(100, final_score * 1.1)
            
            print(f"  🔍 Software: {int(final_score)}% (cab: {int(header_similarity)}%, zona: {int(zone_similarity)}%)")
            return int(final_score)
            
        except Exception as e:
            print(f"❌ Error en match: {e}")
            return 0

    def close(self):
        """Cierra dispositivo"""
        if self.is_connected and self.dev_handle:
            try:
                self.zkfp.ZKFPM_CloseDevice(self.dev_handle)
                self.zkfp.ZKFPM_Terminate()
                self.is_connected = False
                print("✅ Dispositivo cerrado correctamente")
            except Exception as e:
                print(f"Error cerrando dispositivo: {e}")

    def __del__(self):
        self.close()