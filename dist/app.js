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
const zones={chilled:{label:'CHILLED STORAGE',temperature:'+2° to +8°C'},frozen:{label:'FROZEN STORAGE',temperature:'−18° to −25°C'},fresh:{label:'FRESH PRODUCE',temperature:'Crop-specific'}};
let activeZone='chilled', model;
function setZone(zone){activeZone=zone;$('#zone-label').textContent=zones[zone].label;$('#zone-temp').textContent=zones[zone].temperature;document.querySelectorAll('[data-zone]').forEach(button=>{const active=button.dataset.zone===zone;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});model?.setZone(zone);}
document.querySelectorAll('[data-zone]').forEach(button=>button.addEventListener('click',()=>setZone(button.dataset.zone)));
document.querySelectorAll('[data-service]').forEach(button=>button.addEventListener('click',()=>{setZone(button.dataset.service);openEnquiry(button.dataset.service);}));
import('./scene.js').then(({createScene})=>{model=createScene($('#scene'));model.setZone(activeZone);$('#scene-status').remove();}).catch(error=>{console.error('3D scene unavailable:',error);$('#scene-status').textContent='The interactive model is unavailable on this device. Explore our storage categories below.';document.querySelectorAll('.lab-actions button,.scene-controls button,.hotspot,.focus-options button,#pallet-load,#reset-explorer').forEach(button=>button.disabled=true);});

const experienceDialog=$('#experience-dialog');
const facility=$('#facility');
const facilityAnchor=document.createComment('facility position');
facility.before(facilityAnchor);
let experienceReturnFocus;
function openExperience(){
  experienceReturnFocus=document.activeElement;
  experienceDialog.append(facility);
  experienceDialog.showModal();
  document.body.classList.add('dialog-open');
  $('.close-experience').focus();
  model?.resize();
}
document.querySelectorAll('.open-experience').forEach(button=>button.addEventListener('click',openExperience));
$('.close-experience').addEventListener('click',()=>experienceDialog.close());
experienceDialog.addEventListener('close',()=>{facilityAnchor.after(facility);document.body.classList.remove('dialog-open');model?.resize();experienceReturnFocus?.focus();});
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('.service-card').forEach(card=>{
  card.addEventListener('pointermove',event=>{if(reducedMotion.matches||event.pointerType==='touch')return;const rect=card.getBoundingClientRect();const x=(event.clientX-rect.left)/rect.width-.5;const y=(event.clientY-rect.top)/rect.height-.5;card.style.transform=`perspective(900px) rotateX(${-y*6}deg) rotateY(${x*8}deg) translateY(-5px)`;});
  card.addEventListener('pointerleave',()=>card.style.transform='');
});
import('./products.js').then(({createProductScenes})=>createProductScenes()).catch(error=>console.warn('Product models unavailable:',error));
