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

for (const project of document.querySelectorAll('.completed-work')) {
  const projectViews = [...project.querySelectorAll('.project-views a')];
  const projectPhoto = project.querySelector('.project-photo');
  projectViews.forEach(link => link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const photo = projectPhoto.querySelector('img');
    const video = projectPhoto.querySelector('video');
    const showVideo = link.dataset.kind === 'video';
    if (!showVideo) {
      video.pause();
      photo.src = link.href;
      photo.alt = link.dataset.description;
    }
    video.hidden = !showVideo;
    photo.hidden = showVideo;
    projectViews.forEach(view => view.removeAttribute('aria-current'));
    link.setAttribute('aria-current', 'true');
    projectPhoto.querySelector('figcaption').textContent = link.dataset.caption;
  }));
}

const workSlider = document.querySelector('.work-slider');
if (workSlider) {
  const track = workSlider.querySelector('.work-track');
  const slides = [...track.children];
  const previous = workSlider.querySelector('.work-prev');
  const next = workSlider.querySelector('.work-next');
  const count = workSlider.querySelector('.work-count strong');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;

  const update = index => {
    if (index === current) return;
    current = index;
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      if (i !== index) slide.querySelector('video')?.pause();
    });
    const focused = document.activeElement;
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    if (focused === previous && previous.disabled) next.focus();
    if (focused === next && next.disabled) previous.focus();
    count.textContent = String(index + 1).padStart(2, '0');
  };
  const goTo = index => track.scrollTo({left: index * track.clientWidth, behavior: reduceMotion.matches ? 'auto' : 'smooth'});

  previous.addEventListener('click', () => goTo(Math.max(current - 1, 0)));
  next.addEventListener('click', () => goTo(Math.min(current + 1, slides.length - 1)));
  let frame = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => update(Math.round(track.scrollLeft / track.clientWidth)));
  }, {passive: true});
  update(0);
}
