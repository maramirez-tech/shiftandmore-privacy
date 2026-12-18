(() => {
  const input = document.getElementById('help-filter');
  const empty = document.getElementById('help-filter-empty');
  if (!input) return;
  const sections = [...document.querySelectorAll('.help-section')];
  const links = new Map([...document.querySelectorAll('.help-toc a')]
    .map(link => [link.getAttribute('href').slice(1), link.parentElement]));
  const fold = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const texts = sections.map(section => fold(section.textContent));
  input.addEventListener('input', () => {
    const words = fold(input.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    sections.forEach((section, index) => {
      const match = words.every(word => texts[index].includes(word));
      section.hidden = !match;
      links.get(section.id)?.toggleAttribute('hidden', !match);
      if (match) shown++;
      section.querySelectorAll('details').forEach(item => {
        item.open = words.length > 0 && words.every(word => fold(item.textContent).includes(word));
      });
    });
    empty.hidden = shown > 0;
  });
})();
