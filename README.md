# Todo REST API — UAS Cloud Computing

Aplikasi REST API sederhana untuk manajemen tugas (to-do), dibangun sebagai
proyek akhir mata kuliah Cloud Computing. Aplikasi ini mendemonstrasikan
implementasi arsitektur multi-container menggunakan Docker, Docker Compose,
dan pipeline CI/CD dengan GitHub Actions.

## Arsitektur

```
Pengguna → REST API (Flask, container "api") → Database (MariaDB, container "db")
```

Arsitektur terdiri atas dua service yang berjalan sebagai container terpisah,
dihubungkan melalui Docker network internal (`todo-network`):

- **`api`** — Container aplikasi Flask yang menyediakan endpoint REST untuk
  operasi CRUD tugas. Dibangun dari `Dockerfile` khusus berbasis image
  `python:3.12-slim`, dijalankan menggunakan Gunicorn (WSGI server production).
- **`db`** — Container database MariaDB 11 yang menyimpan seluruh data tugas.
  Data disimpan pada Docker volume bernama `db_data` sehingga tetap ada
  (persisten) meskipun container dihentikan atau dihapus.

Kedua service saling terhubung melalui Docker Compose:
- `depends_on` dengan `condition: service_healthy` memastikan container `api`
  baru start setelah `db` benar-benar siap menerima koneksi (bukan sekadar
  container sudah berjalan).
- Environment variable (kredensial database, nama database) disuntikkan lewat
  file `.env`, tidak pernah di-hardcode di source code atau di Dockerfile.
- Health check tersedia di kedua service: endpoint `/health` untuk `api`,
  dan `healthcheck.sh` bawaan image MariaDB untuk `db`.

## Struktur Proyek

```
todo-api/
├── app/
│   ├── __init__.py      # Application factory, konfigurasi DB
│   ├── models.py         # Model SQLAlchemy (Task)
│   └── routes.py         # Endpoint REST + validasi input
├── tests/
│   └── test_app.py       # 7 automated test (pytest, in-memory SQLite)
├── .github/workflows/
│   └── ci-cd.yml          # Pipeline GitHub Actions
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── requirements-dev.txt
├── .env.example
├── .gitignore
└── run.py
```

## Menjalankan Secara Lokal

1. Salin file environment:
   ```bash
   cp .env.example .env
   ```
   Lalu edit `.env` dan isi dengan password sendiri.

2. Build dan jalankan seluruh service:
   ```bash
   docker compose up -d --build
   ```

3. Cek status container:
   ```bash
   docker compose ps
   ```

4. Tes endpoint health check:
   ```bash
   curl http://localhost:5000/health
   ```

## Endpoint API

| Method | Endpoint         | Deskripsi                     |
|--------|------------------|--------------------------------|
| GET    | `/health`        | Cek status aplikasi & koneksi DB |
| GET    | `/tasks`         | Ambil semua tugas               |
| GET    | `/tasks/<id>`    | Ambil satu tugas                |
| POST   | `/tasks`         | Buat tugas baru (`title` wajib) |
| PUT    | `/tasks/<id>`    | Update tugas                    |
| DELETE | `/tasks/<id>`    | Hapus tugas                     |

Contoh membuat tugas baru:
```bash
curl -X POST http://localhost:5000/tasks \
  -H "Content-Type: application/json" \
  -d '{"title": "Belajar Docker Compose", "description": "Untuk UAS"}'
```

## Testing

Test otomatis menggunakan `pytest` dan SQLite in-memory (supaya cepat dan
tidak butuh koneksi MariaDB saat berjalan di CI):

```bash
pip install -r requirements-dev.txt
pytest -v
```

Cakupan test meliputi:
1. Health check endpoint
2. Pembuatan tugas berhasil
3. Validasi input (judul kosong ditolak, HTTP 400)
4. Daftar tugas
5. Update tugas
6. Hapus tugas
7. Tugas yang tidak ada mengembalikan 404

## Simulasi Ketahanan Layanan

Untuk mensimulasikan kegagalan dan pemulihan otomatis:
```bash
docker compose stop db
docker compose ps          # status "api" akan berubah menjadi unhealthy
docker compose start db
docker compose ps          # status kembali healthy setelah beberapa detik
```
Karena `restart: unless-stopped` diset pada kedua service, Docker akan
mencoba menghidupkan ulang container yang berhenti tanpa perintah eksplisit
dari pengguna.

## CI/CD Pipeline

Pipeline (`.github/workflows/ci-cd.yml`) berjalan otomatis setiap kali ada
push atau pull request ke branch `main`, terdiri dari dua job:

1. **test** — checkout kode, install dependency, jalankan seluruh test
   dengan pytest.
2. **build** — (berjalan setelah `test` sukses) build Docker image dari
   `Dockerfile` untuk memverifikasi image dapat dibangun tanpa error.

## Keamanan & Praktik yang Diterapkan

- Kredensial database tidak pernah ditulis langsung di kode; semua lewat
  environment variable dari `.env` (yang di-`.gitignore`-kan).
- `.env.example` disediakan sebagai template tanpa nilai rahasia asli.
- Data database persisten lewat named volume `db_data`, tidak hilang saat
  container di-restart atau di-recreate.
