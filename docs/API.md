# REST API

Base URL: `http://localhost:5000/api`. Protected routes need the header `Authorization: Bearer <token>`.

## Public (no login)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /health | Server check |
| GET | /public/specializations | All departments |
| GET | /public/doctors | Active doctors with department, experience, fee, consulting days |
| GET | /public/stats | Counts for the home page |
| GET | /public/slots?doctor=ID&date=YYYY-MM-DD | `{ offDay, slots: [{ time, booked, available }] }` |
| POST | /auth/register | Patient sign-up (name, email, password, phone, age, gender, bloodGroup) |
| POST | /auth/login | Returns `{ token, user }` for patients and staff |

## Any logged-in user

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /auth/me | Current user |
| PUT | /auth/password | Change password (`currentPassword`, `newPassword`) |

## Patient portal (role: patient)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET, PUT | /portal/me | My patient record / update my details |
| GET | /portal/appointments | My appointments with doctor and prescription |
| POST | /portal/appointments | Book (doctor, date, time, reason, type). 400 past / off-day, 409 slot taken or already booked with that doctor that day |
| PUT | /portal/appointments/:id/cancel | Cancel my scheduled appointment |
| GET | /portal/bills | My invoices |

## Staff

| Endpoint | Read | Create / update | Delete |
|----------|------|-----------------|--------|
| /dashboard/stats (GET) | admin, receptionist, doctor (own numbers only, no revenue) | - | - |
| /records/patients/:id (GET) - full medical file | admin, receptionist, doctor | - | - |
| /patients | all staff | all staff | admin |
| /doctors | all staff | admin | admin |
| /specializations | all staff | admin | admin |
| /appointments | all staff (doctor: own only) | all staff (doctor: own only) | admin |
| /bills | admin, receptionist | admin, receptionist | admin |
| /users - staff accounts | admin | admin | admin |

Each resource supports `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`.
List filters: `/appointments?status=&date=&doctor=&patient=`, `/bills?status=&patient=`.

## Status codes

| Code | Meaning |
|------|---------|
| 200 / 201 | Success / created |
| 400 | Validation error (message lists every problem) |
| 401 | Not logged in or token expired |
| 403 | Role not allowed, or account deactivated |
| 404 | Not found |
| 409 | Duplicate value, double-booked slot, or delete blocked by linked records |
