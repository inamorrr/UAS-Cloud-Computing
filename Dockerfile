FROM python:3.12-slim

# Working directory di dalam container
WORKDIR /app

# Install dependency lebih dulu supaya layer cache Docker efisien
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code aplikasi
COPY app/ ./app/
COPY run.py .

# Default port aplikasi
EXPOSE 5000

# Jalankan pakai gunicorn (production-grade WSGI server)
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "run:app"]
