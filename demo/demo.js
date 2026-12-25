const fixture = {
  id: 'HV-FLM-260314',
  artist: 'Halcyon Vale',
  venue: 'The Fillmore, San Francisco',
  date: '14 Mar 2026',
  tracks: [
    { title: 'Glass Harbor' },
    { title: 'Meridian' },
    { title: 'Wilder Than the Wind' },
    {
      title: 'Paper Lanterns',
      alternatives: [
        { title: 'Paper Lanterns', artist: 'Halcyon Vale' },
        { title: 'Paper Lanterns (Live at The Fillmore)', artist: 'Halcyon Vale' },
        { title: 'Paper Lantern', artist: 'The Drift' },
      ],
    },
    { title: 'Static Bloom' },
    {
      title: 'Northern Line',
      note: 'acoustic',
      unmatched: true,
      alternatives: [
        { title: 'Northern Line (Acoustic)', artist: 'Halcyon Vale' },
        { title: 'Northern Lines', artist: 'Halcyon Vale' },
        { title: 'North Line', artist: 'Hollow Vales' },
      ],
    },
    { title: 'Cartographer' },
    { title: 'Half-Light' },
    { title: 'Undertow', skipped: true },
    { title: 'Ember Days' },
    { title: 'Slow Division' },
    { title: 'Violet Hour', note: 'first time live' },
  ],
};

const stageOrder = ['import', 'preview', 'match', 'export'];
const stages = Object.fromEntries(
  [...document.querySelectorAll('section[data-state]')].map((element) => [
    element.dataset.state,
    element,
  ])
);
const railLabels = [...document.querySelectorAll('[data-step]')];
const importForm = document.getElementById('import-form');
const fixtureInput = document.getElementById('setlist-input');
const importError = document.getElementById('import-error');
const workflowStatus = document.getElementById('workflow-status');
const matchList = document.getElementById('match-list');
const playlistName = document.getElementById('playlist-name');
let currentStage = 'import';
let openSearchIndex = null;
let lastOpenIndex = -1;
let matches = [];

function element(tagName, { className, text, attributes, dataset } = {}) {
  const node = document.createElement(tagName);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attributes ?? {})) node.setAttribute(name, value);
  for (const [name, value] of Object.entries(dataset ?? {})) node.dataset[name] = String(value);
  return node;
}

function setContext(id, parts) {
  document
    .getElementById(id)
    .replaceChildren(
      ...parts.flatMap((part, index) => [
        element('span', { className: 'step-context__part', text: part }),
        ...(index < parts.length - 1 ? [' · '] : []),
      ])
    );
}

function button(text, className, dataset = {}) {
  return element('button', {
    className,
    text,
    attributes: { type: 'button' },
    dataset,
  });
}

function defaults() {
  return fixture.tracks.map((track) => ({
    ...track,
    state: track.skipped ? 'skipped' : track.unmatched ? 'unmatched' : 'matched',
    selected:
      track.skipped || track.unmatched ? null : { title: track.title, artist: fixture.artist },
  }));
}

function selected() {
  return matches.filter((match) => match.state === 'matched' && match.selected);
}

function updatePreview() {
  document.getElementById('preview-title').textContent = fixture.artist;
  setContext('preview-context', [fixture.venue, fixture.date, `${fixture.tracks.length} songs`]);
  const trackNodes = fixture.tracks.map((track) => {
    const item = element('li', { className: 'preview-track-item' });
    item.append(element('span', { className: 'preview-track-name', text: track.title }));
    if (track.note)
      item.append(element('span', { className: 'preview-track-info', text: track.note }));
    return item;
  });
  document.getElementById('preview-tracks').replaceChildren(...trackNodes);
}

function candidatesFor(match) {
  return (
    match.alternatives ?? [
      { title: match.title, artist: fixture.artist },
      { title: `${match.title} (Live)`, artist: fixture.artist },
    ]
  );
}

function resultNodes(match, index) {
  const query = (match.search ?? '').trim().toLowerCase();
  return candidatesFor(match).flatMap((candidate, candidateIndex) => {
    if (query && !`${candidate.title} ${candidate.artist}`.toLowerCase().includes(query)) return [];
    const result = button('', 'search-result-button', { pick: index, candidate: candidateIndex });
    const label = element('span');
    label.append(
      element('strong', { text: candidate.title }),
      element('span', { className: 'match-result', text: candidate.artist })
    );
    result.append(
      label,
      ' ',
      element('span', { className: 'search-result-action', text: 'Use this recording' })
    );
    const item = element('li');
    item.append(result);
    return [item];
  });
}

/** Only the results change while typing, so the input keeps its focus and caret. */
function renderResults(index) {
  const nodes = resultNodes(matches[index], index);
  document.getElementById('search-results').replaceChildren(...nodes);
  document.getElementById('search-status').textContent = nodes.length
    ? `${nodes.length} ${nodes.length === 1 ? 'recording' : 'recordings'} found.`
    : 'No songs found. Try different keywords or check the spelling.';
}

function searchPanel(match, index) {
  const panel = element('div', {
    className: 'track-search-panel',
    attributes: { role: 'search' },
  });
  const searchId = `search-${index}`;
  const input = element('input', {
    className: 'input search-input',
    attributes: { id: searchId, type: 'search', placeholder: 'Song name, artist…' },
    dataset: { searchInput: index },
  });
  const query = match.search ?? '';
  input.value = query;
  const controls = element('div', { className: 'track-search-controls' });
  controls.append(input, button('Cancel', 'button button--quiet', { searchClose: index }));
  panel.append(
    element('label', {
      className: 'input-label',
      text: `Search recordings of ${match.title}`,
      attributes: { for: searchId },
    }),
    controls,
    element('p', {
      className: 'status-text inline-status',
      attributes: { id: 'search-status', role: 'status' },
    }),
    element('ul', {
      className: 'search-results-list',
      attributes: { id: 'search-results', 'aria-label': 'Search results' },
    })
  );
  return panel;
}

function matchResult(match) {
  const result = element('span', { className: 'match-result' });
  if (match.selected) {
    const sameTitle = match.selected.title === match.title;
    result.append(
      element('span', { className: 'sr-only', text: 'Selected: ' }),
      element('b', { className: sameTitle ? 'sr-only' : '', text: match.selected.title }),
      `${sameTitle ? ' ' : ' · '}${match.selected.artist}`
    );
  } else if (match.state === 'skipped') result.append('Skipped');
  else result.append(element('b', { text: 'Needs a choice' }));
  return result;
}

function matchRow(match, index) {
  const row = element('li', { className: `matching-row matching-row--${match.state}` });
  const main = element('div', { className: 'matching-row-main' });
  const song = element('div', { className: 'matching-song' });
  song.append(element('strong', { text: match.title }));
  if (match.note) song.append(element('span', { className: 'muted-inline', text: match.note }));
  song.append(matchResult(match));
  const actions = element('div', { className: 'matching-row-actions' });
  const change = button(
    match.selected ? 'Change' : 'Search',
    `button ${match.state === 'unmatched' ? 'button--secondary' : 'button--quiet'} button--compact`,
    { toggleSearch: index }
  );
  change.setAttribute(
    'aria-label',
    `${match.selected ? 'Change match' : 'Search a match'} for ${match.title}`
  );
  actions.append(change);
  if (match.state !== 'skipped') {
    const skip = button('Skip', 'button button--quiet button--compact', { skip: index });
    skip.setAttribute('aria-label', `Skip ${match.title}`);
    actions.append(skip);
  }
  main.append(
    element('span', { className: 'matching-row-number', text: String(index + 1) }),
    song,
    actions
  );
  row.append(main);
  if (openSearchIndex === index) row.append(searchPanel(match, index));
  return row;
}

function changeButton(index) {
  return matchList.querySelector(`[data-toggle-search="${index}"]`);
}

function closeSearch(index) {
  openSearchIndex = null;
  renderMatches();
  changeButton(index)?.focus();
}

function renderMatches() {
  const count = selected().length;
  const total = matches.length;
  const unresolved = matches.filter((match) => match.state === 'unmatched').length;
  const skipped = matches.filter((match) => match.state === 'skipped').length;
  document.getElementById('match-title').textContent = fixture.artist;
  setContext('match-context', [fixture.venue, fixture.date]);
  const progress = document.getElementById('match-progress');
  progress.replaceChildren(element('strong', { text: `${count} of ${total} selected` }));
  if (unresolved) {
    progress.append(` · ${unresolved} ${unresolved === 1 ? 'needs' : 'need'} a choice`);
  }
  if (skipped) progress.append(` · ${skipped} skipped`);
  document.getElementById('match-help').hidden = count > 0;
  document.getElementById('match-help').textContent = 'Match at least one song to continue.';
  document.getElementById('proceed-button').disabled = count === 0;
  document.querySelector('[data-next-open]').hidden = unresolved === 0;
  matchList.replaceChildren(...matches.map(matchRow));
  if (openSearchIndex !== null) renderResults(openSearchIndex);
}

function updateExport() {
  const ready = selected();
  document.getElementById('export-context').textContent =
    `${fixture.artist} · ${ready.length} ${ready.length === 1 ? 'song' : 'songs'} selected`;
  document.getElementById('export-list').replaceChildren(
    ...ready.map((match, index) => {
      const item = element('li');
      item.append(
        element('span', { className: 'export-track-number', text: String(index + 1) }),
        element('strong', { text: match.selected.title })
      );
      if (match.selected.artist !== fixture.artist)
        item.append(
          element('span', { className: 'export-track-artist', text: match.selected.artist })
        );
      return item;
    })
  );
  if (!playlistName.value) playlistName.value = `Setlist – ${fixture.artist} – ${fixture.date}`;
}

function showStage(next, { moveFocus = true } = {}) {
  if (![...stageOrder, 'success'].includes(next)) return;
  currentStage = next;
  Object.entries(stages).forEach(([name, stage]) => {
    stage.hidden = name !== next;
  });
  const index = stageOrder.indexOf(next);
  railLabels.forEach((label, stepIndex) => {
    const step = label.closest('li');
    const isCurrent = stepIndex === index && next !== 'success';
    step.classList.toggle('workflow-rail__step--current', isCurrent);
    step.classList.toggle('workflow-rail__step--complete', next === 'success' || stepIndex < index);
    if (isCurrent) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
  if (next === 'preview') updatePreview();
  if (next === 'match') renderMatches();
  if (next === 'export') updateExport();
  if (moveFocus) stages[next].querySelector('h1, h2')?.focus({ preventScroll: true });
  workflowStatus.textContent =
    next === 'success'
      ? 'Local preview created.'
      : `${next[0].toUpperCase()}${next.slice(1)} stage active.`;
}

function loadFixture() {
  if (fixtureInput.value.trim().toUpperCase() !== fixture.id) {
    importError.textContent = `Use the prepared fixture ID ${fixture.id}.`;
    importError.hidden = false;
    fixtureInput.setAttribute('aria-invalid', 'true');
    fixtureInput.focus();
    return;
  }
  importError.hidden = true;
  fixtureInput.removeAttribute('aria-invalid');
  matches = defaults();
  playlistName.value = '';
  openSearchIndex = null;
  showStage('preview');
  workflowStatus.textContent = `${fixture.tracks.length}-song fixture loaded locally.`;
}

importForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadFixture();
});

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const control = event.target.closest('button');
  if (!control) return;
  if (control.dataset.go) {
    showStage(control.dataset.go);
    return;
  }
  if (control.dataset.toggleSearch !== undefined) {
    const index = Number(control.dataset.toggleSearch);
    if (!Number.isInteger(index) || !matches[index]) return;
    if (openSearchIndex === index) {
      closeSearch(index);
      return;
    }
    openSearchIndex = index;
    renderMatches();
    document.getElementById(`search-${index}`)?.focus();
    return;
  }
  if (control.hasAttribute('data-next-open')) {
    const open = matches.flatMap((match, index) => (match.state === 'unmatched' ? [index] : []));
    lastOpenIndex = open.find((index) => index > lastOpenIndex) ?? open[0] ?? -1;
    changeButton(lastOpenIndex)?.focus();
    return;
  }
  if (control.dataset.skip !== undefined) {
    const index = Number(control.dataset.skip);
    if (!Number.isInteger(index) || !matches[index]) return;
    matches[index] = { ...matches[index], state: 'skipped', selected: null, manual: true };
    if (openSearchIndex === index) openSearchIndex = null;
    renderMatches();
    changeButton(index)?.focus();
    workflowStatus.textContent = `${matches[index].title} skipped from the local preview.`;
    return;
  }
  if (control.dataset.searchClose !== undefined) {
    closeSearch(Number(control.dataset.searchClose));
    return;
  }
  if (control.dataset.pick !== undefined) {
    const index = Number(control.dataset.pick);
    const candidateIndex = Number(control.dataset.candidate);
    const candidates = matches[index] ? candidatesFor(matches[index]) : [];
    if (
      !Number.isInteger(index) ||
      !Number.isInteger(candidateIndex) ||
      !candidates[candidateIndex]
    )
      return;
    matches[index] = {
      ...matches[index],
      state: 'matched',
      selected: candidates[candidateIndex],
      manual: true,
    };
    closeSearch(index);
    workflowStatus.textContent = `${matches[index].title} updated with a local catalog choice.`;
    return;
  }
  if (control.hasAttribute('data-rematch')) {
    matches = defaults().map((match, index) => (matches[index].manual ? matches[index] : match));
    openSearchIndex = null;
    renderMatches();
    workflowStatus.textContent = 'Local suggestions matched again.';
    return;
  }
  if (control.hasAttribute('data-skip-unresolved')) {
    matches = matches.map((match) =>
      match.state === 'unmatched' ? { ...match, state: 'skipped', manual: true } : match
    );
    openSearchIndex = null;
    renderMatches();
    workflowStatus.textContent = 'Unresolved songs skipped from the local preview.';
    return;
  }
  if (control.hasAttribute('data-create-preview')) {
    const count = selected().length;
    document.getElementById('success-name').textContent =
      playlistName.value.trim() || 'Untitled playlist';
    document.getElementById('success-count').textContent =
      `${count} ${count === 1 ? 'song' : 'songs'} selected`;
    showStage('success');
    return;
  }
  if (control.hasAttribute('data-reset')) {
    fixtureInput.value = fixture.id;
    importError.hidden = true;
    matches = defaults();
    playlistName.value = '';
    openSearchIndex = null;
    showStage('import');
  }
});

matchList.addEventListener('input', (event) => {
  if (!(event.target instanceof HTMLInputElement) || !event.target.dataset.searchInput) return;
  const index = Number(event.target.dataset.searchInput);
  if (!Number.isInteger(index) || !matches[index]) return;
  matches[index] = { ...matches[index], search: event.target.value };
  renderResults(index);
});

matchList.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !event.isComposing && openSearchIndex !== null) {
    closeSearch(openSearchIndex);
  }
});

matches = defaults();
updatePreview();
showStage(currentStage, { moveFocus: false });
