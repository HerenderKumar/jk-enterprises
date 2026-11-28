const $ = (selector) => document.querySelector(selector);
const dialog = $('#enquiry');
const form = $('#enquiry-form');
let returnFocus;
const localDate = new Date();
form.elements.date.min = `${localDate.getFullYear()}-${String(localDate.getMonth()+1).padStart(2,'0')}-${String(localDate.getDate()).padStart(2,'0')}`;
$('#year').textContent = localDate.getFullYear();
function openEnquiry(category) {
  returnFocus = document.activeElement;
  if (category) form.elements.category.value = category;
  $('.form-status').textContent = '';
  dialog.showModal();
  document.body.classList.add('dialog-open');
}
document.querySelectorAll('.enquire').forEach(button=>button.addEventListener('click',()=>openEnquiry()));
$('.dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');returnFocus?.focus();});
dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
form.addEventListener('submit',event=>{
  event.preventDefault();
  if(!form.reportValidity()) return;
  const data=Object.fromEntries(new FormData(form));
  const categories={fresh:'Fresh produce',chilled:'Chilled goods',frozen:'Frozen goods',other:'Help me decide'};
  const brief=`J& K ENTERPRISES — STORAGE ENQUIRY\n\nName: ${data.name}\nBusiness: ${data.business||'Not provided'}\nEmail: ${data.email}\nCategory: ${categories[data.category]}\nQuantity: ${data.quantity}\nPreferred arrival date: ${data.date}\n\nAdditional requirements:\n${data.notes||'None specified'}\n\nThis brief was prepared locally and has not been sent. Share it directly with J& K Enterprises. Availability, suitability, operating specifications, and commercial terms must be confirmed before booking.\n`;
  const url=URL.createObjectURL(new Blob([brief],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a'); link.href=url; link.download='JK-Enterprises-storage-enquiry.txt'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('.form-status').textContent='Your storage brief is ready. Share the downloaded file with J& K Enterprises to discuss availability. No enquiry has been sent.';
});
$('.menu').addEventListener('click',()=>{const isOpen=$('#navigation').classList.toggle('open');$('.menu').setAttribute('aria-expanded',String(isOpen));$('.menu').setAttribute('aria-label',isOpen?'Close navigation':'Open navigation');});
$('#navigation').addEventListener('click',event=>{if(event.target.closest('a')){$('#navigation').classList.remove('open');$('.menu').setAttribute('aria-expanded','false');$('.menu').setAttribute('aria-label','Open navigation');}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){$('#navigation').classList.remove('open');$('.menu').setAttribute('aria-expanded','false');}});
const explorer = $('#explorer-disclosure');
if (explorer) {
  let started = false;
  function loadExplorer() {
    if (!explorer.open || started) return;
    started = true;
    import('./facility-ui.js').catch(() => {
      started = false;
      $('#scene-status').textContent = 'The facility explorer could not load. Reopen it to try again.';
    });
  }
  function followFacilityLink() {
    if (location.hash === '#facility') {
      explorer.open = true;
      explorer.scrollIntoView();
    }
  }
  explorer.addEventListener('toggle', loadExplorer);
  window.addEventListener('hashchange', followFacilityLink);
  followFacilityLink();
}
document.querySelectorAll('[data-service]').forEach(button=>button.addEventListener('click',()=>{openEnquiry(button.dataset.service);}));

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('.gateway').forEach(link => {
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || reducedMotion.matches) return;
    event.preventDefault();
    if (link.classList.contains('entering')) return;
    link.classList.add('entering');
    window.setTimeout(() => location.assign(link.href), 320);
  });
});
window.addEventListener('pageshow', () => {
  document.querySelectorAll('.gateway.entering').forEach(link => link.classList.remove('entering'));
});
