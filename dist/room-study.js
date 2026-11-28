const storageScenes = {
  Produce: ['produce-room', 'Open cold room with stacked produce crates and a central aisle'],
  Chilled: ['dairy', 'Stainless milk churns inside a chilled dairy room'],
  Frozen: ['freezer', 'Frozen stock on pallets beneath an overhead refrigeration unit']
};
const installationViews = {
  Overview: ['1', '50% 50%'],
  'Cooling unit': ['2.1', '69% 15%'],
  Door: ['1.8', '70% 77%']
};

for (const card of document.querySelectorAll('.room-card')) {
  const controls = card.querySelector('.room-views');
  const picture = card.querySelector('img');
  controls.hidden = false;
  for (const button of controls.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      const choice = button.textContent.trim();
      for (const option of controls.querySelectorAll('button')) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      if (card.dataset.study === 'storage') {
        const [photo, description] = storageScenes[choice];
        picture.src = './images/' + photo + '.webp';
        picture.alt = description;
      } else {
        const [zoom, origin] = installationViews[choice];
        picture.style.setProperty('--zoom', zoom);
        picture.style.setProperty('--origin', origin);
      }
    });
  }
}
