import { sendEnquiry, ENQUIRIES_ON } from './send-enquiry.js';
import { showAccountLinks } from './account-menu.js';

const $ = (selector) => document.querySelector(selector);
const dialog = $('#enquiry');
const form = $('#enquiry-form');
let returnFocus;
const localDate = new Date();
form.elements.date.min = `${localDate.getFullYear()}-${String(localDate.getMonth()+1).padStart(2,'0')}-${String(localDate.getDate()).padStart(2,'0')}`;
$('#year').textContent = localDate.getFullYear();
showAccountLinks();
export function openEnquiry(category) {
  returnFocus = document.activeElement;
  if (category) form.elements.category.value = category;
  form.querySelector('.form-status').textContent = '';
  dialog.showModal();
  document.body.classList.add('dialog-open');
}
document.querySelectorAll('.enquire').forEach(button=>button.addEventListener('click',()=>openEnquiry()));
$('.dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');returnFocus?.focus();});
dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const {name,phone,business,email,quantity,date,notes,trap}=Object.fromEntries(new FormData(form));
  const category=form.elements.category.value==='other'?'Not sure which storage':form.elements.category.selectedOptions[0].textContent;
  const neededBy=new Date(`${date}T00:00`).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  const details=`${category}, ${quantity}, needed by ${neededBy}${notes.trim()?`. Notes: ${notes}`:''}`;
  const button=form.querySelector('[type=submit]');
  const status=form.querySelector('.form-status');
  // While sending is held back, the form makes a brief to download, as before.
  if(!ENQUIRIES_ON){
    const brief=`JK ENTERPRISES — STORAGE ENQUIRY\n\nName: ${name}\nPhone: ${phone}\nBusiness: ${business||'Not provided'}\nEmail: ${email||'Not provided'}\nCategory: ${category}\nQuantity: ${quantity}\nPreferred arrival date: ${neededBy}\n\nAdditional requirements:\n${notes||'None specified'}\n\nThis brief was prepared locally and has not been sent. Share it directly with JK Enterprises. Availability, suitability, operating specifications, and commercial terms must be confirmed before booking.\n`;
    const url=URL.createObjectURL(new Blob([brief],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a'); link.href=url; link.download='JK-Enterprises-storage-enquiry.txt'; link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='Your storage brief is ready. Share the downloaded file with JK Enterprises on +91 95182 94533 to discuss availability. No enquiry has been sent.';
    status.scrollIntoView({block:'nearest'});
    return;
  }
  button.disabled=true;
  status.textContent='Sending your enquiry…';
  const sent=await sendEnquiry({type:'enquiry',name,phone,business,email,details,trap});
  button.disabled=false;
  if(sent) form.reset();
  status.textContent=sent?'Thank you. JK Enterprises has received your enquiry.':'Your enquiry could not be sent. Please try again, or call JK Enterprises on +91 95182 94533.';
  status.scrollIntoView({block:'nearest'});
});
$('.menu').addEventListener('click',()=>{const isOpen=$('#navigation').classList.toggle('open');$('.menu').setAttribute('aria-expanded',String(isOpen));$('.menu').setAttribute('aria-label',isOpen?'Close navigation':'Open navigation');});
$('#navigation').addEventListener('click',event=>{if(event.target.closest('a')){$('#navigation').classList.remove('open');$('.menu').setAttribute('aria-expanded','false');$('.menu').setAttribute('aria-label','Open navigation');}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){$('#navigation').classList.remove('open');$('.menu').setAttribute('aria-expanded','false');}});
const facility = $('#facility');
if (facility) {
  // The 3D facility loads just before it scrolls into view.
  const watcher = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    import('./facility-ui.js').catch(() => {
      $('#scene-status').textContent = 'The 3D facility could not load. Reload the page to try again.';
    });
  }, { rootMargin: '600px' });
  watcher.observe(facility);
}
document.querySelectorAll('[data-service]').forEach(button=>button.addEventListener('click',()=>{openEnquiry(button.dataset.service);}));
const solutionFilters=document.querySelectorAll('[data-filter]');
solutionFilters.forEach(button=>button.addEventListener('click',()=>{
  const band=button.dataset.filter;
  solutionFilters.forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
  document.querySelectorAll('.solution-card').forEach(card=>{card.hidden=band!=='all'&&card.dataset.band!==band;});
}));

