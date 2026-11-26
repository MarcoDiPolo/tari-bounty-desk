/* Public Tari bounty board reader. Works offline as a classic browser script. */
(() => {
  'use strict';

  const repositories = new Set([
    'aiteen', 'community-discourse', 'faqqer', 'minotari-cli', 'rfcs',
    'special_contributions', 'tari', 'tari-ootle', 'universe',
    'wallet-benchmarks', 'wxtm-bridge-frontend',
  ]);
  const statuses = new Map([
    ['open', 'open'], ['pr open', 'review'], ['merged', 'merged'], ['closed', 'closed'],
  ]);
  const linkPattern = /^\|\s*\[#(-?\d+)\s+[—–-]\s+(.+)\]\((https:\/\/github\.com\/tari-project\/([\w.-]+)\/(issues|pull)\/([1-9]\d*))\)\s*\|\s*(.*)\|\s*$/u;

  function conciseTitle(repo, title) {
    if (repo !== 'special_contributions') return title;
    if (/^(security report|bug report|report)\s*:|\bGHSA-|harde[n]?ing report/i.test(title)) {
      return 'Security report';
    }
    if (/^contribution\s*:/i.test(title)) return 'Contribution record';
    return title;
  }

  function parse(markdown) {
    if (typeof markdown !== 'string') return [];
    const rows = [];
    const seen = new Set();
    for (const line of markdown.split(/\r?\n/)) {
      const match = linkPattern.exec(line.trim());
      if (!match) continue;
      const [, label, originalTitle, url, repo, kind, id, trailing] = match;
      const [listedRepo, tier = '', amount = '', , rawStatus = ''] =
        trailing.split('|').map(value => value.trim());
      const number = Number(id);
      if (repo === '.' || repo === '..' || repo !== listedRepo || !Number.isSafeInteger(number) ||
          Math.abs(Number(label)) !== number || (Number(label) < 0 && kind !== 'pull') ||
          seen.has(url)) continue;

      const statusText = rawStatus.replace(/^[^a-z]+/i, '').toLowerCase();
      const numeric = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(amount)
        ? Number(amount.replaceAll(',', '')) : NaN;
      seen.add(url);
      rows.push({
        repo, number, title: conciseTitle(repo, originalTitle.trim()), url, tier,
        xtm: Number.isSafeInteger(numeric) ? numeric : null,
        status: statuses.get(statusText) || 'unknown',
      });
    }
    return rows;
  }

  function classify(row, threads) {
    if (!row || !repositories.has(row.repo) ||
        !['open', 'review', 'closed', 'merged'].includes(row.status)) return 'review';
    if (row.status === 'closed' || row.status === 'merged') return 'closed';
    if (row.repo === 'special_contributions') return 'invitation';
    if (row.repo === 'universe' && row.number === 3299) {
      const count = typeof threads === 'string' && /^\d+$/.test(threads.trim())
        ? Number(threads.trim()) : threads;
      return Number.isSafeInteger(count) && count > 64 ? 'eligible' : 'hardware';
    }
    return 'review';
  }

  globalThis.TariBoard = Object.freeze({parse, classify});
})();
