# Database Design

Database name: `hospital_db` (MongoDB, accessed with Mongoose). Every collection has `createdAt` / `updatedAt` timestamps.

## Relationships

```
users ──(patient)──▶ patients ◀──(patient)── appointments ──(doctor)──▶ doctors ──(specialization)──▶ specializations
users ──(doctor)───▶ doctors                      ▲
                                                  └──(appointment)── bills ──(patient)──▶ patients
```

## Collections and schemas

### users (logins)
| Field | Type | Rules |
|-------|------|-------|
| name | String | required |
| email | String | required, unique, lowercase, valid format |
| password | String | bcrypt hash (min 6 characters before hashing) |
| role | String | `admin`, `doctor`, `receptionist`, `patient` |
| patient | ObjectId → patients | only for patient accounts |
| doctor | ObjectId → doctors | only for doctor accounts (a doctor sees only their own appointments) |
| active | Boolean | default true; inactive accounts cannot sign in |
| lastLogin | Date | set on every login |

### patients
| Field | Type | Rules |
|-------|------|-------|
| code | String | unique hospital ID, auto generated (`PT-1001`), read-only |
| name | String | required |
| age | Number | required, 0 to 120 |
| gender | String | required: Male, Female, Other |
| phone | String | required, exactly 10 digits |
| email | String | valid format |
| bloodGroup | String | A+, A-, B+, B-, AB+, AB-, O+, O- |
| address, allergies, conditions | String | optional medical / contact info |
| emergencyName, emergencyPhone | String | emergency contact (phone 10 digits) |

### specializations (departments)
| Field | Type | Rules |
|-------|------|-------|
| name | String | required, unique |
| description | String | optional |
| icon | String | icon key used by the UI (heart, bone, brain...) |

### doctors
| Field | Type | Rules |
|-------|------|-------|
| name | String | required |
| gender, qualification, bio | String | optional |
| phone | String | required, 10 digits |
| email | String | valid format |
| experience | Number | ≥ 0 |
| fee | Number | required, ≥ 0 |
| specialization | ObjectId → specializations | required |
| availableDays | [String] | Mon … Sun; bookings on other days are refused |
| active | Boolean | inactive doctors are hidden from online booking |

### appointments
| Field | Type | Rules |
|-------|------|-------|
| patient | ObjectId → patients | required |
| doctor | ObjectId → doctors | required |
| date | String | required, `YYYY-MM-DD` |
| time | String | required, `HH:MM`, one of the 30 minute slots (09:00–16:30, lunch 13:00–14:00 closed) |
| type | String | Consultation, Follow-up, Check-up, Emergency |
| reason | String | optional |
| status | String | Scheduled → Checked-in → Completed, or Cancelled / No-show |
| vitals | Object | bp, pulse, temperature, weight, spo2 |
| symptoms, diagnosis, advice | String | written by the doctor |
| medicines | [Object] | name (required), dosage, frequency, duration |
| followUp | String | `YYYY-MM-DD` |

Unique partial index on `{ doctor, date, time }` for active statuses (Scheduled, Checked-in, Completed) - the database itself prevents double booking, while cancelled slots can be booked again.

### bills (invoices)
| Field | Type | Rules |
|-------|------|-------|
| invoiceNo | String | unique, auto generated (`INV-2026-0001`) |
| patient | ObjectId → patients | required (filled from the appointment if not sent) |
| appointment | ObjectId → appointments | optional, must belong to the same patient |
| items | [{ description, amount }] | at least one |
| discount | Number | ≥ 0, not more than the subtotal |
| taxRate | Number | percent, 0–100 |
| subtotal, tax, total | Number | **always calculated on the server** |
| status | String | Pending, Paid, Cancelled |
| paymentMethod | String | Cash, Card, UPI, Insurance |
| paidAt | Date | set automatically when marked Paid |
| notes | String | optional |

### counters
Atomic sequence numbers (`{ _id: 'patient', seq }`) used to generate patient codes and invoice numbers.

## Integrity rules (delete guards)
- A department with doctors cannot be deleted.
- A doctor with appointments or a login cannot be deleted (mark inactive instead).
- A patient with appointments, bills or a login cannot be deleted.
- An appointment with bills cannot be deleted.
- Only the admin can delete anything.
