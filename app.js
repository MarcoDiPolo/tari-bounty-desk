(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const labels = {
    eligible: 'Matériel compatible',
    review: 'Conditions à vérifier',
    hardware: 'Windows physique > 64 requis',
    invitation: 'Sur invitation',
    closed: 'Terminée',
  };
  const states = {
    open: 'Ouverte', review: 'Proposition en revue', merged: 'Fusionnée',
    closed: 'Fermée', unknown: 'Statut inconnu',
  };
  const sortOrder = {eligible: 0, hardware: 1, review: 2, invitation: 3, closed: 4};
  const source = 'https://raw.githubusercontent.com/tari-project/bounties/main/README.md';
  const numbers = new Intl.NumberFormat('fr-FR');
  let rows = TARI_SNAPSHOT.rows;

  function sourceInfo(message, stamp) {
    byId('source-status').textContent = message;
    const time = byId('as-of');
    const date = stamp ? new Date(stamp) : null;
    if (!date || Number.isNaN(date.valueOf())) {
      time.removeAttribute('datetime');
      time.textContent = 'Date du tableau indisponible';
      return;
    }
    time.dateTime = date.toISOString();
    time.textContent = new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC',
    }).format(date) + ' UTC';
  }

  function render() {
    const filter = byId('filter').value;
    const search = byId('search').value.trim().toLowerCase();
    const threads = byId('threads').value;
    const classified = rows.map(row => ({row, access: TariBoard.classify(row, threads)}));
    for (const key of ['eligible', 'review', 'invitation']) {
      byId('count-' + key).textContent = numbers.format(classified.filter(item => item.access === key).length);
    }
    const matches = classified.filter(({row, access}) => {
      const inFilter = filter === 'all' || (filter === 'active' ? !['merged', 'closed'].includes(row.status) : filter === access);
      return inFilter && (row.repo + ' #' + row.number + ' ' + row.title).toLowerCase().includes(search);
    });
    matches.sort((a, b) => sortOrder[a.access] - sortOrder[b.access]);
    const tableRows = document.createDocumentFragment();
    for (const {row, access} of matches) {
      const tr = document.createElement('tr');
      const issue = document.createElement('a');
      issue.href = row.url;
      issue.textContent = '#' + row.number + ' · ' + row.title;
      tr.insertCell().append(issue);
      for (const value of [row.repo, row.tier, Number.isSafeInteger(row.xtm) ? numbers.format(row.xtm) : 'Inconnue']) {
        tr.insertCell().textContent = value;
      }
      const finalCell = tr.insertCell();
      finalCell.append(labels[access]);
      const state = document.createElement('small');
      state.style.display = 'block';
      state.textContent = states[row.status] || states.unknown;
      finalCell.append(state);
      tableRows.append(tr);
    }
    byId('results').replaceChildren(tableRows);
    byId('empty').hidden = matches.length !== 0;
    byId('results-count').textContent = numbers.format(matches.length) + ' sur ' + numbers.format(rows.length);
  }

  async function refresh() {
    const button = byId('refresh');
    button.disabled = true;
    byId('source-status').textContent = 'Lecture du tableau officiel…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(source, {cache: 'no-store', credentials: 'omit', signal: controller.signal});
      if (!response.ok) throw new Error('Source inaccessible');
      const markdown = await response.text();
      const fresh = TariBoard.parse(markdown);
      if (!fresh.length) throw new Error('Tableau illisible');
      const generated = markdown.match(/Last updated:\s*([A-Za-z]+\s+\d{1,2},\s+\d{4})\s+at\s+(\d{2}:\d{2})\s+UTC/i);
      rows = fresh;
      sourceInfo('Tableau officiel actualisé', generated && (generated[1] + ' ' + generated[2] + ' UTC'));
      render();
    } catch {
      byId('source-status').textContent = 'Actualisation indisponible. Dernière copie affichée.';
    } finally {
      clearTimeout(timeout);
      button.disabled = false;
    }
  }

  byId('filter').addEventListener('change', render);
  byId('search').addEventListener('input', render);
  byId('threads').addEventListener('input', render);
  byId('refresh').addEventListener('click', refresh);
  sourceInfo('Copie intégrée du tableau officiel', TARI_SNAPSHOT.asOf);
  render();
})();
