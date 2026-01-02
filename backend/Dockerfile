# 1. Usar una imagen ligera de Python
FROM python:3.10-slim

# 2. Evitar que Python genere archivos .pyc y logs en buffer
ENV PYTHONDONTWRITEBYTECODE 1
ENV PYTHONUNBUFFERED 1

# 3. Crear directorio de trabajo
WORKDIR /app

# 4. Instalar dependencias del sistema necesarias para PostgreSQL
RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc libpq-dev \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# 5. Copiar requirements e instalar librerías de Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 6. Copiar el resto del código
COPY . .

# 7. Comando para iniciar la API (Uvicorn)
# Host 0.0.0.0 es necesario para Docker
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]