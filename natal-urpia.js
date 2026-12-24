'use strict';
(() => {
  // Campanha temporária: 24 e 25/12/2026, horário de Brasília (UTC-03).
  const now = Date.now();
  if (now < Date.parse('2026-12-24T00:00:00-03:00') || now >= Date.parse('2026-12-26T00:00:00-03:00')) return;
  if (location.hash && !['#inicio','#'].includes(location.hash)) return;
  const key = 'urpia-natal-2026-visto';
  try { if (sessionStorage.getItem(key)) return; } catch {}
  const dialog = document.querySelector('#natal-urpia');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const image = dialog.querySelector('img');
  const show = () => {
    if (document.querySelector('dialog[open]') || document.hidden) return;
    dialog.showModal();
    try { sessionStorage.setItem(key, '1'); } catch {}
  };
  image.addEventListener('load', () => setTimeout(show, 500), {once:true});
  image.src = image.dataset.src;
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
})();
