// Si estamos en Vercel (Producción), usa la URL de la nube.
// Si estamos en local, usa localhost.
const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export default API_URL;