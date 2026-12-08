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
  const category=form.elements.category.selectedOptions[0]?.textContent||'Help me decide';
  const brief=`JK ENTERPRISES — STORAGE ENQUIRY\n\nName: ${data.name}\nBusiness: ${data.business||'Not provided'}\nEmail: ${data.email}\nCategory: ${category}\nQuantity: ${data.quantity}\nPreferred arrival date: ${data.date}\n\nAdditional requirements:\n${data.notes||'None specified'}\n\nThis brief was prepared locally and has not been sent. Share it directly with JK Enterprises. Availability, suitability, operating specifications, and commercial terms must be confirmed before booking.\n`;
  const url=URL.createObjectURL(new Blob([brief],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a'); link.href=url; link.download='JK-Enterprises-storage-enquiry.txt'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('.form-status').textContent='Your storage brief is ready. Share the downloaded file with JK Enterprises to discuss availability. No enquiry has been sent.';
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
const solutionFilters=document.querySelectorAll('[data-filter]');
solutionFilters.forEach(button=>button.addEventListener('click',()=>{
  const band=button.dataset.filter;
  solutionFilters.forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
  document.querySelectorAll('.solution-card').forEach(card=>{card.hidden=band!=='all'&&card.dataset.band!==band;});
}));

