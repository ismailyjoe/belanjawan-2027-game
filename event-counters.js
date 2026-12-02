/* Aggregate page visits for the three event landing pages only. */
(() => {
  'use strict';
  const event = document.documentElement.dataset.event;
  const events = new Set(['kl','kampar','papar']);
  const base = 'https://belanjawan-2027-games-default-rtdb.asia-southeast1.firebasedatabase.app/counters/';
  window.BudgetEvents = Object.freeze({
    async increment(key) {
      if (!events.has(event) || key !== 'visitors') throw new Error('Invalid visitor counter');
      const response = await fetch(base + event + '_visitors.json', {
        method: 'PUT', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({'.sv':{increment:1}})
      });
      if (!response.ok) throw new Error('Visitor counter unavailable');
      const count = await response.json();
      if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid visitor count');
      document.querySelector('[data-count="visitors"]').textContent = new Intl.NumberFormat('ms-MY').format(count);
      return count;
    }
  });
})();
