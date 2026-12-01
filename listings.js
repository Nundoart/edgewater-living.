function qualifiesListing(h){try{const u=new URL(h.sourceUrl);return ['zillow.com','www.zillow.com'].includes(u.hostname)&&u.protocol==='https:'&&u.pathname.startsWith('/homedetails/')&&h.builder==='True Homes'&&h.city==='Lancaster'&&h.state==='SC'&&/^Edgewater(?:$| - )/.test(h.community)&&h.status==='Active'&&h.isNewConstruction===true&&(h.reportMatched===true||(h.listingAgent==='Kaylee Wilson'&&h.brokerage==='TLS Realty LLC'&&Number.isInteger(h.yearBuilt)&&h.yearBuilt>=2026))&&Number.isFinite(Date.parse(h.checkedAt))&&Date.now()-Date.parse(h.checkedAt)<48*60*60*1000;}catch{return false}}
// Keep eligibility separate from presentation so inventory checks stay unchanged.
(async () => {
  const grid = document.getElementById('listing-grid');
  const label = document.getElementById('listing-updated');
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0});
  function listingMedia(home) {
    const media = el('div', 'listing-media');
    const fallback = () => { media.querySelector('img')?.remove(); media.prepend(el('span', 'listing-photo-note', 'See listing photos on Zillow')); };
    let imageUrl;
    try {
      const url = new URL(home.image);
      if (url.protocol === 'https:' && url.hostname === 'photos.zillowstatic.com') imageUrl = url.href;
    } catch { /* A missing photograph never hides a qualifying home. */ }
    if (imageUrl) {
      const image = el('img');
      image.src = imageUrl;
      image.alt = home.address + ' in Edgewater';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.width = 750;
      image.height = 500;
      image.addEventListener('error', fallback, {once: true});
      media.append(image);
    } else fallback();
    media.append(el('span', 'listing-badge', 'New construction'));
    return media;
  }
  function renderHome(home) {
    const card = el('article', 'listing-card');
    const body = el('div', 'listing-body');
    const title = el('h3', '', home.address);
    body.append(el('span', 'eyebrow orange-text', 'TRUE HOMES' + (home.yearBuilt ? ' · ' + home.yearBuilt : '')), title,
      el('p', 'listing-community', home.community + ' · Lancaster, SC'),
      el('strong', 'listing-price', money.format(home.price)));
    const specs = el('div', 'listing-specs');
    for (const [value, name] of [[home.beds, 'beds'], [home.baths, 'baths'], [home.sqft.toLocaleString(), 'sq ft']]) {
      const stat = el('div');
      stat.append(el('strong', '', value), el('span', '', name));
      specs.append(stat);
    }
    body.append(specs);
    if (home.priceSource) body.append(el('p', 'fine', 'Price source: ' + home.priceSource + (home.reportDate ? ' · ' + home.reportDate : '')));
    const contact = el('a', 'button orange', 'Ask Blake about this home →');
    contact.href = 'mailto:linebergerm01@gmail.com?subject=' + encodeURIComponent('Edgewater home: ' + home.address + (home.mls ? ' (MLS ' + home.mls + ')' : ''));
    contact.setAttribute('aria-label', 'Ask Blake about ' + home.address);
    const attribution = home.sourceAttribution || (home.listingAgent && home.brokerage ? 'Listed by ' + home.listingAgent + ', ' + home.brokerage : 'See Zillow for current listing attribution.');
    const source = el('a', 'listing-source', 'View on Zillow →');
    source.href = home.sourceUrl;
    source.target = '_blank';
    source.rel = 'noopener';
    source.setAttribute('aria-label', 'View ' + home.address + ' on Zillow (opens a new tab)');
    body.append(contact, el('p', 'fine', attribution), source);
    card.append(listingMedia(home), body);
    return card;
  }
  try {
    const response = await fetch('/listings.json', {cache: 'no-cache'});
    if (!response.ok) throw Error('load');
    const data = await response.json();
    const age = Date.now() - Date.parse(data.checkedAt);
    if (!Number.isFinite(age) || age > 48 * 60 * 60 * 1000) throw Error('stale');
    const homes = data.listings.filter(qualifiesListing);
    label.textContent = homes.length + ' matching listings · Checked ' + new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York'}).format(new Date(data.checkedAt)) + ' ET';
    const form = document.getElementById('home-finder');
    if (!form) {
      grid.replaceChildren(...homes.map(renderHome));
    } else {
      const savedKey = 'edgewater-saved-homes';
      let favorites = new Set();
      try {
        const stored = JSON.parse(localStorage.getItem(savedKey) || '[]');
        if (Array.isArray(stored)) favorites = new Set(stored.filter(item => typeof item === 'string'));
      } catch {}
      const savedButton = document.getElementById('saved-toggle');
      const refineButton = document.getElementById('refine-toggle');
      const options = document.getElementById('finder-options');
      const result = document.getElementById('finder-result');
      const more = document.getElementById('show-more-homes');
      let limit = 6;
      let savedOnly = false;
      function updateSavedButton() {
        savedButton.textContent = 'Saved homes (' + homes.filter(home => favorites.has(home.sourceUrl)).length + ')';
        savedButton.setAttribute('aria-pressed', String(savedOnly));
      }
      function cardFor(home) {
        const card = renderHome(home);
        const save = el('button', 'home-save');
        save.type = 'button';
        function mark() {
          const saved = favorites.has(home.sourceUrl);
          save.textContent = saved ? '♥ Saved' : '♡ Save';
          save.setAttribute('aria-label', (saved ? 'Remove saved home ' : 'Save home ') + home.address);
          save.setAttribute('aria-pressed', String(saved));
        }
        mark();
        save.addEventListener('click', () => {
          if (favorites.has(home.sourceUrl)) favorites.delete(home.sourceUrl);
          else favorites.add(home.sourceUrl);
          try { localStorage.setItem(savedKey, JSON.stringify([...favorites])); } catch {}
          if (savedOnly) { draw(); savedButton.focus(); }
          else { mark(); updateSavedButton(); }
        });
        card.querySelector('.listing-media').append(save);
        return card;
      }
      function draw() {
        const fields = form.elements;
        const terms = fields.query.value.toLowerCase().trim().split(/\s+/);
        const matches = homes.filter(home => {
          const address = [home.address, home.community, home.city, home.zip, home.mls].filter(Boolean).join(' ').toLowerCase();
          return terms.every(term => address.includes(term)) && (!savedOnly || favorites.has(home.sourceUrl))
            && (!fields.price.value || home.price <= Number(fields.price.value)) && (!fields.beds.value || home.beds >= Number(fields.beds.value));
        });
        if (fields.sort.value === 'low') matches.sort((a,b) => a.price - b.price);
        if (fields.sort.value === 'high') matches.sort((a,b) => b.price - a.price);
        if (fields.sort.value === 'size') matches.sort((a,b) => b.sqft - a.sqft);
        grid.replaceChildren(...matches.slice(0,limit).map(cardFor));
        result.textContent = matches.length ? 'Showing '+Math.min(limit,matches.length)+' of '+matches.length+' '+(matches.length===1?'home':'homes') :
          savedOnly ? 'No saved homes match this view. Save a home or clear the filters.' : 'No homes match these filters. Try another street, price or bedroom count.';
        more.hidden = matches.length <= limit;
        updateSavedButton();
      }
      form.addEventListener('submit', event => event.preventDefault());
      form.addEventListener('input', () => { limit = 6; draw(); });
      form.addEventListener('reset', () => { savedOnly = false; limit = 6; queueMicrotask(draw); });
      savedButton.addEventListener('click', () => { savedOnly = !savedOnly; limit = 6; draw(); });
      refineButton.addEventListener('click', () => {
        options.hidden = !options.hidden;
        refineButton.setAttribute('aria-expanded', String(!options.hidden));
      });
      more.addEventListener('click', () => { const previous = grid.children.length; limit += 6; draw(); grid.children[previous]?.querySelector('button')?.focus(); });
      form.hidden = false;
      draw();
    }
    const comparison = document.getElementById('comparison-notes');
    if (comparison && homes.length) {
      const jump = el('a', 'listing-source', 'Compare two available homes');
      jump.href = '#comparison-notes';
      label.after(jump);
      for (const group of comparison.querySelectorAll('fieldset')) {
        const pickerLabel = el('label', '', 'Choose from available homes');
        const picker = el('select');
        picker.add(new Option('Enter details manually', ''));
        homes.forEach((home,index) => picker.add(new Option(home.address, String(index))));
        picker.addEventListener('change', () => {
          const fields = group.querySelectorAll('input');
          const home = picker.value === '' ? null : homes[Number(picker.value)];
          fields[0].value = home?.address || '';
          fields[1].value = home ? money.format(home.price) : '';
          fields[2].value = home ? [home.beds+' beds',home.baths+' baths',home.sqft.toLocaleString()+' sq ft'].join(' · ') : '';
          fields[3].value = '';
          fields[4].value = '';
        });
        pickerLabel.append(picker);
        group.querySelector('legend').after(pickerLabel);
      }
    }
    if (!homes.length) label.textContent += ' · Contact Blake for current options.';
  } catch {
    label.textContent = 'We’re checking available True Homes in Edgewater against Zillow. Contact Blake for current options.';
    const contact = el('a', 'button orange', 'Request available homes →');
    contact.href = 'mailto:linebergerm01@gmail.com?subject=Current%20Edgewater%20TLS%20Realty%20homes';
    grid.replaceChildren(contact);
  }
})();
