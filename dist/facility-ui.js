const $ = selector => document.querySelector(selector);
const zones={chilled:{label:'CHILLED STORAGE',temperature:'+2° to +8°C'},frozen:{label:'FROZEN STORAGE',temperature:'−18° to −25°C'},fresh:{label:'FRESH PRODUCE',temperature:'Crop-specific'}};
let activeZone='chilled', model;
function setZone(zone){activeZone=zone;$('#zone-label').textContent=zones[zone].label;$('#zone-temp').textContent=zones[zone].temperature;document.querySelectorAll('[data-zone]').forEach(button=>{const active=button.dataset.zone===zone;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});model?.setZone(zone);}
document.querySelectorAll('[data-zone]').forEach(button=>button.addEventListener('click',()=>setZone(button.dataset.zone)));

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
