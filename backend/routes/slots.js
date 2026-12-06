// Appointment time slots: every 30 minutes from 09:00 to 16:30 (lunch 13:00-14:00 is closed)
const SLOTS = [];
for (let m = 9 * 60; m < 17 * 60; m += 30) {
  if (m >= 13 * 60 && m < 14 * 60) continue;
  SLOTS.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
}

const todayStr = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
const nowTime = () => new Date().toTimeString().slice(0, 5); // HH:MM, local time
const weekday = (date) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${date}T00:00:00`).getDay()];
const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA');
};

module.exports = { SLOTS, todayStr, nowTime, weekday, addDays };
