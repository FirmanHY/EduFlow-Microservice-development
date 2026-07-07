# Eduflow

Eduflow adalah platform kursus online berbasis microservice: registrasi/login, katalog kursus,
enrollment, tracking progress belajar, dan notifikasi — semua di belakang API gateway Traefik,
dihubungkan lewat REST (sinkron) dan MQTT (event asinkron), serta diawasi lewat stack monitoring
Prometheus + Grafana.

## Arsitektur

Diagram lengkap (request flow, event flow, observability flow) ada di
[`docs/architecture.md`](docs/architecture.md).

Ringkasnya: client memanggil semua endpoint lewat satu pintu masuk (Traefik, port 80). Traefik
melakukan routing berbasis path prefix dan menjalankan ForwardAuth (`GET /auth-service/verify`)
untuk endpoint yang butuh login. Antar service saling memanggil langsung lewat nama service Docker
untuk validasi data (mis. enrollment-service memvalidasi `courseId`/`userId` ke course-service dan
user-service). Event seperti "user enroll" dan "course selesai" dipublish ke broker MQTT
(Mosquitto) dan dikonsumsi notification-service secara asinkron.

## Daftar 15 container

| # | Container | Image / Build | Fungsi |
|---|---|---|---|
| 1 | `traefik` | `traefik:v3.7` | Reverse proxy & API gateway, routing berbasis path prefix, ForwardAuth JWT |
| 2 | `postgres` | `postgres:16-alpine` | Database relasional untuk `users` dan `enrollments` |
| 3 | `mongodb` | `mongo:7` | Database dokumen untuk `courses` dan `progress` |
| 4 | `redis` | `redis:7-alpine` | Blacklist JWT (logout) dan penyimpanan notifikasi |
| 5 | `mosquitto` | `eclipse-mosquitto:2` | Broker MQTT untuk event `user.enrolled` dan `course.completed` |
| 6 | `auth-service` | build `services/auth-service` | Register, login, verify token (ForwardAuth), logout |
| 7 | `user-service` | build `services/user-service` | CRUD profil user (list, detail, update) |
| 8 | `course-service` | build `services/course-service` | Katalog kursus (CRUD), auto-seed 3 kursus contoh |
| 9 | `enrollment-service` | build `services/enrollment-service` | Pendaftaran user ke kursus, validasi silang, publish event |
| 10 | `progress-service` | build `services/progress-service` | Tracking lesson selesai, hitung persentase, publish event |
| 11 | `notification-service` | build `services/notification-service` | Subscribe event MQTT, simpan & tampilkan notifikasi |
| 12 | `node-exporter` | `prom/node-exporter:latest` | Expose metrik host (CPU, memori, disk) ke Prometheus |
| 13 | `cadvisor` | `gcr.io/cadvisor/cadvisor:latest` | Expose metrik resource per-container ke Prometheus |
| 14 | `prometheus` | `prom/prometheus:latest` | Scrape & simpan metrik (node-exporter, cadvisor) |
| 15 | `grafana` | `grafana/grafana:latest` | Dashboard visualisasi metrik (auto-provisioned) |

## Routing Traefik

Semua request masuk lewat `http://localhost` (port 80). Endpoint dengan kolom **Auth = jwt-auth**
wajib header `Authorization: Bearer <token>` (divalidasi lewat ForwardAuth ke `auth-service`).

| Path prefix | Method | Router | Target | Auth |
|---|---|---|---|---|
| `/api/auth/*` | semua | `auth-service` | `auth-service:3001` | publik |
| `/api/users/*` | semua | `user-service` | `user-service:3002` | jwt-auth |
| `/api/courses` , `/api/courses/:id` | `GET` | `course-service-public` | `course-service:3003` | publik |
| `/api/courses` , `/api/courses/:id` | `POST` `PUT` `DELETE` | `course-service-protected` | `course-service:3003` | jwt-auth |
| `/api/enrollments/*` | semua | `enrollment-service` | `enrollment-service:3004` | jwt-auth |
| `/api/progress/*` | semua | `progress-service` | `progress-service:3005` | jwt-auth |
| `/api/notifications/*` | semua | `notification-service` | `notification-service:3006` | jwt-auth |

Setiap router memakai middleware `stripprefix` (backend menerima path tanpa prefix `/api/...`) dan,
kalau perlu, middleware `jwt-auth` (ForwardAuth ke `http://auth-service:3001/verify`, meneruskan
header `X-User-Id` dan `X-User-Email` ke backend).

## Daftar endpoint tiap service

### auth-service (`/api/auth`)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/register` | Body `{email, password, name}` → 201 (tanpa password) |
| POST | `/login` | Body `{email, password}` → `{token}` (JWT, exp 1 jam) |
| GET | `/verify` | Dipakai Traefik ForwardAuth. Header `Authorization: Bearer` → 200 + `X-User-Id`/`X-User-Email`, atau 401 |
| POST | `/logout` | Header `Authorization: Bearer` → blacklist token di Redis |

### user-service (`/api/users`, butuh token)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/` | List semua user |
| GET | `/:id` | Detail user |
| PUT | `/:id` | Update profil sendiri (`name`/`email`), 403 jika bukan pemilik |

### course-service (`/api/courses`, GET publik / mutasi butuh token)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/` | List kursus (publik) |
| GET | `/:id` | Detail kursus + lessons (publik) |
| POST | `/` | Buat kursus baru (protected) |
| PUT | `/:id` | Update kursus (protected) |
| DELETE | `/:id` | Hapus kursus (protected) |

### enrollment-service (`/api/enrollments`, butuh token)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/` | Body `{courseId}`. Validasi ke course-service + user-service, insert, publish `user.enrolled` |
| GET | `/` | List enrollment milik user (`X-User-Id`), dukung filter `?courseId=` |
| GET | `/:id` | Detail enrollment (403 jika bukan pemilik) |

### progress-service (`/api/progress`, butuh token)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/complete` | Body `{courseId, lessonOrder}`. Validasi enrollment, upsert progress, publish `course.completed` di 100% |
| GET | `/:courseId` | Progress user di kursus tersebut |

### notification-service (`/api/notifications`, butuh token)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/` | List notifikasi milik user (`X-User-Id`), hasil dari event MQTT |

## Cara menjalankan (satu perintah)

```bash
make up
# atau tanpa make:
./deploy.sh up
```

Ini akan build image semua service dan menyalakan 15 container dari `.env` yang sudah tersedia
(nilai dev-only, ganti untuk production). Verifikasi status:

```bash
docker compose ps
```

Perintah lain yang tersedia (`make <target>` atau `./deploy.sh <target>`):

| Perintah | Fungsi |
|---|---|
| `up` | Build + start semua container |
| `down` | Stop & hapus semua container (volume tetap ada) |
| `logs` | Tail log semua container |
| `restart` | Restart semua container |
| `seed` | Paksa reseed 3 kursus contoh di course-service |
| `test` | Jalankan `test.sh` (skenario end-to-end otomatis) |

## Cara test

```bash
make test
# atau:
./test.sh
```

`test.sh` menjalankan skenario penuh secara otomatis: register → login → simpan token → list
courses → enroll → complete semua lesson sampai 100% → cek notifications. Tiap langkah dicetak
`[PASS]`/`[FAIL]` berwarna, diakhiri ringkasan jumlah pass/fail (exit code 0 kalau semua lulus).

Target default `http://localhost`; override dengan `BASE_URL=http://host:port ./test.sh` kalau
Traefik listen di alamat lain.

## Monitoring

| Tujuan | URL |
|---|---|
| Prometheus targets | http://localhost:9090/targets |
| Grafana (login `admin` / lihat `GRAFANA_ADMIN_PASSWORD` di `.env`) | http://localhost:3100 |
| Dashboard Node Exporter Full | http://localhost:3100/d/rYdddlPWk/node-exporter-full |
| Dashboard Cadvisor exporter | http://localhost:3100/d/pMEd7m0Mz/cadvisor-exporter |
| Traefik dashboard | http://localhost:8080 |

Kedua dashboard Grafana ter-provision otomatis (folder **Eduflow**) — tidak perlu import manual.
