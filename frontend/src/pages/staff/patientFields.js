// Field config for the patient form (read by the generic <FormModal> as a prop)
export const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const phone = { pattern: '^\\d{10}$', message: 'Phone must be exactly 10 digits', inputMode: 'numeric' };

export const PATIENT_FIELDS = [
  { name: 'section1', type: 'section', label: 'Personal details' },
  { name: 'name', label: 'Full name', required: true, span: 2 },
  { name: 'age', label: 'Age', type: 'number', required: true, min: 0, max: 120 },
  { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'], required: true },
  { name: 'phone', label: 'Mobile', required: true, ...phone },
  { name: 'email', label: 'Email', type: 'email', pattern: '^\\S+@\\S+\\.\\S+$', message: 'Enter a valid email' },
  { name: 'address', label: 'Address', span: 2 },
  { name: 'section2', type: 'section', label: 'Medical' },
  { name: 'bloodGroup', label: 'Blood group', type: 'select', options: BLOOD, placeholder: 'Unknown' },
  { name: 'allergies', label: 'Allergies', placeholder: 'e.g. Penicillin' },
  { name: 'conditions', label: 'Chronic conditions', span: 2, placeholder: 'e.g. Diabetes, Hypertension' },
  { name: 'section3', type: 'section', label: 'Emergency contact' },
  { name: 'emergencyName', label: 'Contact name / relation' },
  { name: 'emergencyPhone', label: 'Contact phone', ...phone },
];
