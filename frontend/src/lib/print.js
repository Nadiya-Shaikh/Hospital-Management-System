// Prints only the document shown in the open viewer (the element with class "print-area").
// It is copied into a clean #print-root next to the app, so the printout is exactly one A4
// sheet without the page behind it. `fileName` becomes the suggested name for "Save as PDF".
export function printArea(fileName) {
  const src = document.querySelector('.modal .print-area') || document.querySelector('.print-area');
  if (!src) return window.print();

  const root = document.createElement('div');
  root.id = 'print-root';
  root.appendChild(src.cloneNode(true));
  document.body.appendChild(root);
  document.body.classList.add('printing');

  const oldTitle = document.title;
  if (typeof fileName === 'string' && fileName) document.title = fileName.replace(/[\\/:*?"<>|]/g, '-');

  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    document.body.classList.remove('printing');
    root.remove();
    document.title = oldTitle;
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 1500); // fallback for browsers without afterprint
}
