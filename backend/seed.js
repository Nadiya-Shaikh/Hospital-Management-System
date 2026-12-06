// Run once with:  npm run seed   (wipes the database and inserts realistic sample data)
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Patient = require('./models/Patient');
const Doctor = require('./models/Doctor');
const Specialization = require('./models/Specialization');
const Appointment = require('./models/Appointment');
const Bill = require('./models/Bill');
const Counter = require('./models/Counter');
const { SLOTS, todayStr, nowTime, weekday, addDays } = require('./routes/slots');

// small deterministic random generator, so every seed gives the same data
let state = 42;
const rand = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const DEPARTMENTS = [
  ['Cardiology', 'Heart and blood vessel care, ECG, echo and cardiac rehab', 'heart'],
  ['Orthopedics', 'Bones, joints, sports injuries and fracture care', 'bone'],
  ['Pediatrics', 'Complete care for newborns, children and teens', 'baby'],
  ['Neurology', 'Brain, spine and nervous system disorders', 'brain'],
  ['Dermatology', 'Skin, hair and nail conditions and cosmetic care', 'sparkles'],
  ['General Medicine', 'Fever, infections, diabetes and everyday illness', 'stethoscope'],
  ['Gynecology', "Women's health, pregnancy and maternity care", 'female'],
  ['ENT', 'Ear, nose and throat treatment and hearing care', 'ear'],
  ['Ophthalmology', 'Eye check-ups, vision correction and cataract care', 'eye'],
  ['Pulmonology', 'Asthma, breathing and lung conditions', 'lungs'],
];

const DOCTORS = [
  ['Dr. Anil Rao', 'Male', 'MBBS, MD, DM (Cardiology)', 'Cardiology', 18, 900, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']],
  ['Dr. Rohan Desai', 'Male', 'MBBS, MD (Medicine), DNB (Cardiology)', 'Cardiology', 9, 800, ['Mon', 'Wed', 'Fri', 'Sat']],
  ['Dr. Meera Iyer', 'Female', 'MBBS, MS (Orthopaedics)', 'Orthopedics', 12, 700, ['Mon', 'Tue', 'Thu', 'Sat']],
  ['Dr. Kavita Shah', 'Female', 'MBBS, MD (Pediatrics)', 'Pediatrics', 10, 600, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']],
  ['Dr. Joseph Fernandes', 'Male', 'MBBS, MD, DM (Neurology)', 'Neurology', 20, 1000, ['Tue', 'Thu', 'Sat']],
  ['Dr. Neha Kulkarni', 'Female', 'MBBS, MD (Dermatology)', 'Dermatology', 7, 550, ['Mon', 'Wed', 'Fri', 'Sat']],
  ['Dr. Imran Qureshi', 'Male', 'MBBS, MD (General Medicine)', 'General Medicine', 14, 500, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']],
  ['Dr. Sneha Patil', 'Female', 'MBBS, MD (Medicine)', 'General Medicine', 6, 450, ['Tue', 'Wed', 'Thu', 'Fri', 'Sun']],
  ['Dr. Priya Nair', 'Female', 'MBBS, MS (Obstetrics & Gynaecology)', 'Gynecology', 15, 750, ['Mon', 'Wed', 'Thu', 'Sat']],
  ['Dr. Sameer Joshi', 'Male', 'MBBS, MS (ENT)', 'ENT', 11, 600, ['Tue', 'Wed', 'Fri', 'Sat']],
  ['Dr. Farah Ansari', 'Female', 'MBBS, MS (Ophthalmology)', 'Ophthalmology', 8, 650, ['Mon', 'Tue', 'Thu', 'Fri']],
  ['Dr. Vikram Menon', 'Male', 'MBBS, MD (Pulmonary Medicine)', 'Pulmonology', 13, 800, ['Mon', 'Wed', 'Fri']],
];

const PATIENTS = [
  ['Aarav Mehta', 34, 'Male', 'O+', 'Thane West, Maharashtra', 'Penicillin', ''],
  ['Sana Khan', 28, 'Female', 'A+', 'Mumbra, Thane', '', ''],
  ['Rahul Das', 52, 'Male', 'B+', 'Kalyan East', '', 'Type 2 Diabetes'],
  ['Ananya Kulkarni', 8, 'Female', 'AB+', 'Dombivli', 'Peanuts', ''],
  ['Mohammed Shaikh', 61, 'Male', 'O-', 'Bhiwandi', '', 'Hypertension'],
  ['Pooja Sharma', 31, 'Female', 'B-', 'Ghatkopar, Mumbai', '', ''],
  ['Vikas Pawar', 45, 'Male', 'A-', 'Mulund West', 'Sulfa drugs', 'Asthma'],
  ['Fatima Siddiqui', 39, 'Female', 'O+', 'Kurla, Mumbai', '', ''],
  ['Rohit Verma', 26, 'Male', 'B+', 'Vashi, Navi Mumbai', '', ''],
  ['Lakshmi Pillai', 67, 'Female', 'A+', 'Chembur', '', 'Arthritis, Hypertension'],
  ['Arjun Nair', 12, 'Male', 'O+', 'Airoli', '', ''],
  ['Zoya Patel', 24, 'Female', 'AB-', 'Thane East', 'Dust', ''],
  ['Suresh Gaikwad', 58, 'Male', 'B+', 'Ambernath', '', 'Type 2 Diabetes'],
  ['Neha Joshi', 35, 'Female', 'A+', 'Powai, Mumbai', '', 'Thyroid'],
  ['Kabir Malhotra', 41, 'Male', 'O+', 'Andheri East', '', ''],
  ['Ayesha Qureshi', 29, 'Female', 'B+', 'Kausa, Mumbra', '', ''],
  ['Deepak Yadav', 50, 'Male', 'A+', 'Ulhasnagar', 'Aspirin', 'High cholesterol'],
  ['Ritika Bose', 33, 'Female', 'O-', 'Kharghar', '', ''],
  ['Ganesh Shinde', 72, 'Male', 'B-', 'Badlapur', '', 'COPD'],
  ['Meher Kapoor', 5, 'Female', 'A+', 'Thane West', '', ''],
  ['Nikhil Rane', 38, 'Male', 'AB+', 'Panvel', '', ''],
  ['Shabana Ansari', 44, 'Female', 'O+', 'Mumbra', '', 'Migraine'],
  ['Tejas Kulkarni', 19, 'Male', 'B+', 'Dombivli West', '', ''],
  ['Priyanka Deshmukh', 27, 'Female', 'A-', 'Kalwa', '', ''],
];

// what each department typically sees: [reason, diagnosis, medicines, advice]
const CASES = {
  Cardiology: [
    ['Chest discomfort on exertion', 'Stable angina', [['Aspirin', '75 mg', '0-1-0', '30 days'], ['Atorvastatin', '20 mg', '0-0-1', '30 days']], 'Avoid heavy exertion. TMT test advised.'],
    ['Palpitations', 'Sinus tachycardia', [['Propranolol', '10 mg', '1-0-1', '14 days']], 'Reduce caffeine. Review with ECG.'],
    ['BP review', 'Essential hypertension', [['Amlodipine', '5 mg', '1-0-0', '30 days']], 'Low salt diet, 30 min walk daily.'],
  ],
  Orthopedics: [
    ['Knee pain while climbing stairs', 'Early osteoarthritis knee', [['Aceclofenac', '100 mg', '1-0-1', '7 days'], ['Calcium + Vit D3', '500 mg', '0-1-0', '30 days']], 'Quadriceps exercises. Avoid squatting.'],
    ['Lower back pain', 'Lumbar muscle strain', [['Thiocolchicoside', '4 mg', '1-0-1', '5 days'], ['Paracetamol', '650 mg', 'SOS', '5 days']], 'Hot fomentation, posture correction.'],
    ['Ankle twisted while playing', 'Grade 1 ankle sprain', [['Ibuprofen', '400 mg', '1-0-1', '5 days']], 'RICE protocol, crepe bandage for a week.'],
  ],
  Pediatrics: [
    ['Fever and cough for 3 days', 'Viral upper respiratory infection', [['Paracetamol syrup', '5 ml', '1-1-1', '3 days'], ['Cetirizine syrup', '2.5 ml', '0-0-1', '5 days']], 'Plenty of fluids. Return if fever persists.'],
    ['Routine vaccination', 'Healthy child, immunisation given', [], 'Next vaccine due as per schedule.'],
    ['Loose motions', 'Acute gastroenteritis', [['ORS', '1 sachet', 'after each stool', '3 days'], ['Zinc syrup', '5 ml', '1-0-0', '14 days']], 'Light diet, ORS after every loose stool.'],
  ],
  Neurology: [
    ['Recurring headaches', 'Migraine without aura', [['Naproxen', '500 mg', 'SOS', '10 days'], ['Flunarizine', '10 mg', '0-0-1', '30 days']], 'Maintain headache diary, regular sleep.'],
    ['Tingling in hands', 'Peripheral neuropathy', [['Methylcobalamin', '1500 mcg', '1-0-0', '30 days']], 'Check HbA1c and Vitamin B12.'],
  ],
  Dermatology: [
    ['Itchy rash on arms', 'Contact dermatitis', [['Levocetirizine', '5 mg', '0-0-1', '10 days'], ['Mometasone cream', 'thin layer', '1-0-1', '7 days']], 'Avoid the trigger soap / detergent.'],
    ['Acne', 'Acne vulgaris (grade 2)', [['Adapalene gel', 'pea size', '0-0-1', '6 weeks']], 'Use non-comedogenic sunscreen.'],
  ],
  'General Medicine': [
    ['Fever with body ache', 'Viral fever', [['Paracetamol', '650 mg', '1-1-1', '3 days']], 'Rest and fluids. CBC if fever beyond 3 days.'],
    ['Diabetes follow-up', 'Type 2 diabetes, fair control', [['Metformin', '500 mg', '1-0-1', '30 days']], 'Diet control, HbA1c after 3 months.'],
    ['Acidity and bloating', 'Gastritis', [['Pantoprazole', '40 mg', '1-0-0', '14 days']], 'Avoid spicy food and late dinners.'],
  ],
  Gynecology: [
    ['Antenatal check-up', 'Normal pregnancy, 20 weeks', [['Folic acid', '5 mg', '1-0-0', '30 days'], ['Iron + Folic acid', '1 tab', '0-1-0', '30 days']], 'Anomaly scan advised.'],
    ['Irregular periods', 'Suspected PCOS', [], 'USG pelvis and hormone profile advised.'],
  ],
  ENT: [
    ['Ear pain', 'Acute otitis media', [['Amoxicillin', '500 mg', '1-1-1', '5 days'], ['Ciprofloxacin ear drops', '2 drops', '1-1-1', '5 days']], 'Keep ear dry.'],
    ['Blocked nose', 'Allergic rhinitis', [['Fluticasone nasal spray', '2 puffs', '1-0-0', '14 days']], 'Steam inhalation twice a day.'],
  ],
  Ophthalmology: [
    ['Blurred vision for reading', 'Presbyopia', [], 'Reading glasses +1.5 D prescribed.'],
    ['Red, watery eyes', 'Allergic conjunctivitis', [['Olopatadine eye drops', '1 drop', '1-0-1', '10 days']], 'Do not rub eyes.'],
  ],
  Pulmonology: [
    ['Breathlessness at night', 'Bronchial asthma', [['Budesonide + Formoterol inhaler', '2 puffs', '1-0-1', '30 days']], 'Inhaler technique explained.'],
    ['Persistent cough', 'Post-viral bronchitis', [['Montelukast', '10 mg', '0-0-1', '14 days']], 'Chest X-ray if not better in 2 weeks.'],
  ],
};

const VITALS = () => ({
  bp: `${110 + Math.floor(rand() * 35)}/${70 + Math.floor(rand() * 20)}`,
  pulse: 64 + Math.floor(rand() * 30),
  temperature: Math.round((97.6 + rand() * 2.4) * 10) / 10,
  weight: 45 + Math.floor(rand() * 40),
  spo2: 95 + Math.floor(rand() * 5),
});

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase(); // full reset, including old indexes
  await Promise.all([User, Patient, Doctor, Specialization, Appointment, Bill, Counter].map((M) => M.syncIndexes()));

  const depts = {};
  for (const [name, description, icon] of DEPARTMENTS) {
    depts[name] = await Specialization.create({ name, description, icon });
  }

  const doctors = [];
  for (const [name, gender, qualification, dept, experience, fee, availableDays] of DOCTORS) {
    const slug = name.replace(/^Dr\.\s*/, '').split(' ')[1].toLowerCase();
    doctors.push(
      await Doctor.create({
        name,
        gender,
        qualification,
        experience,
        fee,
        availableDays,
        specialization: depts[dept]._id,
        phone: `98${String(20000000 + doctors.length * 1234567).slice(0, 8)}`,
        email: `${slug}@medicare.hospital`,
        bio: `${experience}+ years of experience in ${dept.toLowerCase()}. Consults at MediCare ${pick(['OPD Block A', 'OPD Block B', 'Speciality Wing'])}.`,
      })
    );
  }

  const patients = [];
  for (const [i, [name, age, gender, bloodGroup, address, allergies, conditions]] of PATIENTS.entries()) {
    patients.push(
      await Patient.create({
        name,
        age,
        gender,
        bloodGroup,
        address,
        allergies: allergies || undefined,
        conditions: conditions || undefined,
        phone: `9${String(100000000 + i * 37123457).slice(0, 9)}`,
        email: `${name.split(' ')[0].toLowerCase()}@example.com`,
        emergencyName: pick(['Spouse', 'Parent', 'Sibling']),
        emergencyPhone: `9${String(800000000 + i * 1234567).slice(0, 9)}`,
      })
    );
  }

  // ---------- appointments: the last 5 months + the next 10 days ----------
  const today = todayStr();
  const now = nowTime();
  const deptOf = (doc) => Object.keys(depts).find((k) => String(depts[k]._id) === String(doc.specialization));
  const used = new Set();
  const appts = [];

  for (let offset = -150; offset <= 10; offset++) {
    const date = addDays(today, offset);
    const sunday = weekday(date) === 'Sun';
    const perDay = offset === 0 ? (sunday ? 9 : 14) : sunday ? 1 + Math.floor(rand() * 2) : offset < -42 ? 2 + Math.floor(rand() * 4) : offset < 0 ? 4 + Math.floor(rand() * 6) : 2 + Math.floor(rand() * 4);

    for (let n = 0; n < perDay; n++) {
      const doctor = pick(doctors.filter((d) => d.availableDays.includes(weekday(date))));
      const time = pick(SLOTS);
      const key = `${doctor._id}|${date}|${time}`;
      if (used.has(key)) continue;
      used.add(key);

      const patient = n === 0 && offset === 0 ? patients[0] : pick(patients);
      const [reason, diagnosis, meds, advice] = pick(CASES[deptOf(doctor)]);
      const past = date < today || (date === today && time < now);

      let status = 'Scheduled';
      if (past) {
        const r = rand();
        status = r < 0.82 ? 'Completed' : r < 0.92 ? 'Cancelled' : 'No-show';
        if (date === today && r < 0.25) status = 'Checked-in';
      }
      const done = status === 'Completed';
      appts.push({
        patient: patient._id,
        doctor: doctor._id,
        date,
        time,
        type: pick(['Consultation', 'Consultation', 'Follow-up', 'Check-up']),
        reason,
        status,
        ...(done && {
          vitals: VITALS(),
          symptoms: reason,
          diagnosis,
          medicines: meds.map(([name, dosage, frequency, duration]) => ({ name, dosage, frequency, duration })),
          advice,
          followUp: rand() < 0.4 ? addDays(date, 14) : undefined,
        }),
        ...(status === 'Checked-in' && { vitals: VITALS() }),
      });
    }
  }
  // the demo patient always has one upcoming visit
  const nextDay = [1, 2, 3, 4].map((d) => addDays(today, d)).find((d) => doctors[0].availableDays.includes(weekday(d)));
  if (nextDay && !used.has(`${doctors[0]._id}|${nextDay}|11:30`)) {
    appts.push({ patient: patients[0]._id, doctor: doctors[0]._id, date: nextDay, time: '11:30', type: 'Follow-up', reason: 'BP review', status: 'Scheduled' });
  }
  const created = await Appointment.insertMany(appts.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));

  // ---------- bills for completed visits ----------
  const docById = Object.fromEntries(doctors.map((d) => [String(d._id), d]));
  const EXTRAS = [['ECG', 300], ['Blood test (CBC)', 350], ['X-ray', 600], ['Dressing', 150], ['Nebulisation', 200], ['HbA1c test', 450]];
  let bills = 0;
  for (const a of created.filter((x) => x.status === 'Completed')) {
    const doc = docById[String(a.doctor)];
    const items = [{ description: `Consultation - ${doc.name}`, amount: doc.fee }];
    if (rand() < 0.45) {
      const [description, amount] = pick(EXTRAS);
      items.push({ description, amount });
    }
    const paid = a.date < addDays(today, -2) ? rand() < 0.93 : rand() < 0.5;
    const paidAt = new Date(`${a.date}T${a.time}:00`);
    paidAt.setMinutes(paidAt.getMinutes() + 40);
    await Bill.create({
      patient: a.patient,
      appointment: a._id,
      items,
      discount: rand() < 0.15 ? 100 : 0,
      taxRate: 0,
      status: paid ? 'Paid' : 'Pending',
      paymentMethod: paid ? pick(['Cash', 'UPI', 'UPI', 'Card', 'Insurance']) : undefined,
      paidAt: paid ? paidAt : undefined,
    });
    bills++;
  }

  // ---------- logins ----------
  const hash = (p) => bcrypt.hash(p, 10);
  await User.create([
    { name: 'Ayesha Siddiqui', email: 'admin@hospital.com', password: await hash('admin123'), role: 'admin' },
    { name: 'Rohit Kamble', email: 'reception@hospital.com', password: await hash('staff123'), role: 'receptionist' },
    { name: doctors[0].name, email: 'doctor@hospital.com', password: await hash('doctor123'), role: 'doctor', doctor: doctors[0]._id },
    { name: doctors[6].name, email: 'qureshi@hospital.com', password: await hash('doctor123'), role: 'doctor', doctor: doctors[6]._id },
    { name: patients[0].name, email: 'patient@hospital.com', password: await hash('patient123'), role: 'patient', patient: patients[0]._id },
  ]);

  console.log(`Seeded ${DEPARTMENTS.length} departments, ${doctors.length} doctors, ${patients.length} patients, ${created.length} appointments, ${bills} bills.`);
  console.log('Admin:     admin@hospital.com / admin123');
  console.log('Reception: reception@hospital.com / staff123');
  console.log(`Doctor:    doctor@hospital.com / doctor123  (${doctors[0].name})`);
  console.log('Patient:   patient@hospital.com / patient123');
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
