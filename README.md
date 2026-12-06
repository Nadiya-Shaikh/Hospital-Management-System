# MediCare - Hospital Management System (MERN Mini Project)

Web Technology Lab, Sem-I, AY 2026-27 (Experiment 9 & 10)
Team: Ashraf Shaikh, Saif, Nadiya

A full-stack hospital website and management system built with **MongoDB, Express.js, React.js and Node.js**.

## Who uses it

| User | What they can do |
|------|------------------|
| Visitor (no login) | Browse departments and doctors, see consulting days and fees, start a booking |
| Patient | Register, book with live slots (step-by-step wizard), cancel, view prescriptions, download invoices, keep their profile up to date, print their outpatient card |
| Receptionist | Dashboard, register patients, book / reschedule / check in, day board, billing and payments |
| Doctor | Own schedule only, patient history, consultations (vitals, diagnosis, prescription, follow-up), print prescriptions |
| Admin | Everything above, plus doctors, departments, staff accounts and deleting records |

## Features

| # | Module | What it does |
|---|--------|--------------|
| 1 | Public website | "Today in the OPD" board built from live doctor schedules, quick booking, department directory, doctor cards with consulting days, visiting information |
| 2 | Authentication | JWT login, patient self-registration, 4 roles, deactivated accounts, change password |
| 3 | Online booking | Department → doctor → date strip → live slots; off days, past and booked slots blocked; no double booking: a doctor slot is protected by a unique database index, and a patient cannot hold two visits at the same time (server check) |
| 4 | Dashboard | KPIs, 14-day appointment chart, today's status, busiest departments, 6-month revenue chart, today's queue, upcoming visits |
| 5 | Appointments | List with date/status/doctor filters and search, **day board** (doctors × time slots), guided booking form (patient search, register-and-book, follow-up shortcut, live summary), check-in, no-show, reschedule, cancel |
| 6 | Consultation | Vitals, symptoms, diagnosis, medicines (with quick picks), advice, follow-up; A4 prescription PDF with dosing in words ("1-0-1" = morning and night) |
| 7 | Patients | Auto patient IDs (PT-1001), allergies / conditions alerts, emergency contact, full medical file with visit timeline |
| 8 | Doctors & departments | Qualification, fee, consulting days, active / inactive, department icons |
| 9 | Billing | Invoices with line items, discount and tax (calculated on the server), payment methods, A4 invoice PDF with amount in words, "visits to bill" list |
| 10 | Staff accounts | Admin creates admin / doctor / receptionist logins, links doctors, resets passwords, deactivates |
| 11 | UI | Responsive layout, light / dark theme, toasts, confirm dialogs, skeleton loaders, empty states, unsaved-changes warning, print / save as PDF |

## Tech stack

- Frontend: React 19 (functional components, hooks, props, context), Vite, hand-written CSS design system (no UI library), inline SVG icons and charts
- Backend: Node.js, Express 5, JWT, bcryptjs
- Database: MongoDB with Mongoose

## Prerequisites

- Node.js 18 or newer
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI in `backend/.env`)

## Installation and run

Open two terminals.

**1. Backend**

```bash
cd backend
npm install
npm run seed      # WIPES the database and inserts ~5 months of realistic sample data
npm run dev       # API on http://localhost:5000
```

`backend/.env` (copy from `.env.example` if missing):

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hospital_db
JWT_SECRET=change_this_secret
```

**2. Frontend**

```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
```

**3. Demo logins** (also one-click on the login page)

| Role | Email | Password |
|------|-------|----------|
| Patient | patient@hospital.com | patient123 |
| Admin | admin@hospital.com | admin123 |
| Doctor | doctor@hospital.com | doctor123 |
| Receptionist | reception@hospital.com | staff123 |

New patients can register from the login page. Staff accounts are created by the admin (Staff accounts page).

## Project structure

```
hospital-mern/
  backend/
    server.js            routes + per-role permissions and business rules
    seed.js              realistic sample data
    models/              User, Patient, Doctor, Specialization, Appointment, Bill, Counter
    routes/
      crud.js            reusable CRUD router (roles, scope, filters, hooks)
      auth.js            register, login, me, change password
      public.js          departments, doctors, stats, free slots (no login)
      portal.js          patient's own profile, appointments, bills
      dashboard.js       statistics for the dashboard
      records.js         full patient medical file
      users.js           staff accounts (admin)
      checkSlot.js, slots.js, guards.js   booking rules and delete guards
    middleware/          auth.js (JWT + roles), errorHandler.js
  frontend/src/
    App.jsx              hash routing: visitor / patient / staff, theme
    api.js               fetch wrapper with JWT
    lib/                 useFetch, useRoute hooks, formatting, print helper
    components/          Icon, ui (Modal, FormModal, Badge, StatCard, toasts...), charts, SlotPicker, Shell
    pages/               Home, Login
    pages/staff/         Dashboard, Appointments, Patients, PatientProfile, Doctors, Departments, Billing, Staff
    pages/portal/        PortalHome, Book, MyAppointments, MyBills, Profile
  docs/                  DATABASE.md, API.md
```

## Lab requirement checklist

| Requirement | Where |
|-------------|-------|
| Functional components, useState, useEffect | every file in `frontend/src/pages` and `components` |
| Custom hooks / context | `lib/useFetch.js`, `lib/useRoute.js`, `FeedbackProvider` in `components/ui.jsx` |
| Props between components | `FormModal fields/initial/onSubmit`, `SlotPicker doctor/date/onTime`, `Shell nav/user`, `StatCard`, `BarChart data` |
| Form handling and validation | `validate()` + `FormModal` in `ui.jsx`, `Login.jsx`, `ConsultModal`, `BillForm`; server-side Mongoose validation |
| REST API with GET, POST, PUT, DELETE | `routes/crud.js`, `routes/portal.js`, `routes/users.js` |
| MongoDB schemas and CRUD | `backend/models/`, `docs/DATABASE.md` |
| Frontend to backend integration | `frontend/src/api.js`, Vite proxy |
| Error handling and user feedback | `errorHandler.js`, toasts, inline field errors, error notices with retry |
| At least four major functionalities | Eleven modules above |

## Screenshots

Put screenshots in a `screenshots/` folder: home, login, patient booking, my appointments, staff dashboard, patients, doctors, appointments, billing, MongoDB Compass collections.

## Design notes

- The look is based on hospital direction signs: one deep "sign" blue for the sidebar, top strip and footer, one hospital blue for buttons and links, and red only for emergencies.
- Typeface: [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/), drawn by the Braille Institute for low-vision readers. It loads from Google Fonts; without internet the app falls back to the system font and still works.
- All colours are CSS variables at the top of `frontend/src/index.css`; the dark theme swaps them (`data-theme="dark"`).

## Printing and PDFs

Invoices, prescriptions and the patient's outpatient card print as exact A4 pages. Open one and click **Print or save PDF**, then choose **Save as PDF** in the print dialog. The file name is filled in for you (for example `INV-2026-0473 Suresh Gaikwad.pdf`).

- Layout: `frontend/src/components/DocSheet.jsx` (letterhead, footer) and the "printable documents" section of `index.css`
- Printing: `frontend/src/lib/print.js` copies just the document into a clean page, so the printout has no app screens, browser URL or date in it
