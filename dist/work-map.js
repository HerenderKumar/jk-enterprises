const workMap = document.querySelector('.work-map');
if (workMap) {
  const svg = workMap.querySelector('.work-map-svg');
  const caption = workMap.querySelector('.work-map-caption');
  const idleCaption = caption.textContent;
  const buttons = [...workMap.querySelectorAll('.map-regions button')];
  const names = Object.fromEntries(buttons.map(button => [button.dataset.region, button.lastChild.textContent.trim()]));
  let pinned = null;

  const show = region => {
    for (const element of workMap.querySelectorAll('[data-region]')) {
      element.classList.toggle('is-active', element.dataset.region === region);
    }
    caption.textContent = region ? names[region] : idleCaption;
  };
  const pin = region => {
    pinned = region;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.region === pinned)));
    show(pinned);
  };
  const regionAt = target => target.closest?.('[data-region]')?.dataset.region ?? null;

  for (const button of buttons) {
    const region = button.dataset.region;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('pointerenter', () => show(region));
    button.addEventListener('pointerleave', () => show(pinned));
    button.addEventListener('focus', () => show(region));
    button.addEventListener('blur', () => show(pinned));
    button.addEventListener('click', () => pin(pinned === region ? null : region));
  }
  svg.addEventListener('pointerover', event => show(regionAt(event.target) ?? pinned));
  svg.addEventListener('pointerleave', () => show(pinned));
  svg.addEventListener('click', event => pin(regionAt(event.target)));

  // The board leans towards the pointer.
  if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    const figure = workMap.querySelector('.work-map-figure');
    const lean = (x, y) => {
      svg.style.setProperty('--tilt-x', `${(-y * 10).toFixed(1)}deg`);
      svg.style.setProperty('--tilt-y', `${(x * 14).toFixed(1)}deg`);
    };
    figure.addEventListener('pointermove', event => {
      const box = figure.getBoundingClientRect();
      lean((event.clientX - box.left) / box.width - 0.5, (event.clientY - box.top) / box.height - 0.5);
    });
    figure.addEventListener('pointerleave', () => lean(0, 0));
  }
}
