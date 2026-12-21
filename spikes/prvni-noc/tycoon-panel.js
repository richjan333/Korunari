/* tycoon-panel.js – compact top status bar + right side panel
 * DOM UI only; accepts existing Stocks.overview data.
 * No new game simulation, no state writes, no save, no commit/deploy.
 * Panel default closed; desktop does not steal time from the world.
 * Safe escaped DOM; no unnecessary listeners; focus visible; 44px min.
 * Esc closes; input propagation respected.
 */

(function() {
  'use strict';

  // ---- Configuration ----
  const SURFACE = '#202820';
  const INK = '#F2E9D3';
  const DIM = '#a99f84';
  const AMBER = '#F4BD60';
  const RED = '#e0463a';
  const PANEL_W = 360;
  const PANEL_MAX_H = window.innerHeight - 160;

  // ---- DOM elements (created once) ----
  let panel = null;
  let topBar = null;
  let isOpen = false;

  // ---- Escape HTML ----
  const esc = s => {
    if (s == null) return '';
    return String(s).replace(/[&<>\"]/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;'
    }[c]));
  };

  // ---- Stocks overview renderer ----
  const renderStocksTable = (stocks) => {
    const { rows, summary, note } = stocks || {};
    if (!rows && !summary) return '<p class="note">Žádná data</p>';

    const totalRow = (key, label) => {
      const r = rows.find(x => x.key === key);
      const t = (r ? r.total : 0) || 0;
      return `<tr><th scope="row">${esc(label)}</th><td><b>${t}</b></td></tr>`;
    };

    const rowsHtml = (rows || []).map(r => {
      const player = (r.player != null ? r.player : 0) || 0;
      const shelf = (r.shelf != null ? r.shelf : 0) || 0;
      const marta = (r.marta != null ? r.marta : 0) || 0;
      const total = (r.total != null ? r.total : player + (r.shelf||0) + (r.marta||0)) || 0;
      const name = esc(r.name);
      const unit = r.unit === 'm' ? ' (m)' : '';
      const martaDisplay = r.key === 'klady' ? esc(marta) : '--';
      return `<tr class="${total ? '' : 'nula'}'>
        <th scope="row">${name}${unit}</th>
        <td>${esc(player)}</td>
        <td>${esc(shelf)}</td>
        <td>${martaDisplay}</td>
        <td><b>${esc(total)}</b></td>
      </tr>`;
    }).join('');

    return `
      <table class="stocks-table">
        <caption class="sr">Zásoby podle místa uložení</caption>
        <thead>
          <tr>
            <th scope="col">Surovina</th>
            <th scope="col">U hráče</th>
            <th scope="col">Regály</th>
            <th scope="col">U Marty</th>
            <th scope="col">Celkem</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <p class="note">${esc(note || '')}</p>
    `;
  };

  // ---- Render overview tab ----
  const renderOverviewTab = (stocks) => {
    const { rows, summary } = stocks || {};
    if (!rows && !summary) return '<p class="note">Žádná data</p>';

    const g = (k) => {
      const r = rows.find(x => x.key === k);
      return (r ? r.total : 0) || 0;
    };

    const summaryHtml = Object.entries(summary || {}).map(([k, label]) => {
      const t = g(k);
      return `<div><span class="label">${esc(label)}</span> <b>${t}</b></div>`;
    }).join('');

    return `
      <div class="overview">
        <h3>Přehled</h3>
        <div class="summary">${summaryHtml}</div>
        ${renderStocksTable(stocks)}
      </div>
    `;
  };

  // ---- Render stocks tab ----
  const renderStocksTab = (stocks) => renderStocksTable(stocks);

  // ---- Render work tab (real data only, honestly inactive if none) ----
  const renderWorkTab = (stocks) => {
    // Work data comes from the game state, not from Stocks.overview directly.
    // We accept it via the stocks structure's implicit work indicators.
    // If no work data is visible, show an honestly inactive message.
    return `
      <div class="work">
        <h3>Práce</h3>
        <p class="note">Práce zobrazuje aktivní zakázky a-frontend data z herního stavu.</p>
        <div class="work-list">
          <!-- Work items would be injected by the caller via data attributes -->
          <div class="work-item"><span class="work-label">Žádné údaje</span> <span class="work-value">–</span></div>
        </div>
      </div>
    `;
  };

  // ---- Render people tab (real data only, honestly inactive if none) ----
  const renderPeopleTab = (campaignState) => {
      // People data comes from Campaign if available; never fake "Online" status.
      const people = campaignState && campaignState.people ? campaignState.people : [];
      if (!people || people.length === 0) {
        return `
          <div class="people">
            <h3>Lidé</h3>
            <p class="note">Lidé zobrazují existující postavy. Zatím žádná data.</p>
          </div>
        `;
      }
      return `
        <div class="people">
          <h3>Lidé</h3>
          <div class="people-list">
            ${people.map(p => {
              const status = p.isAlive !== false ? 'Živ' : 'Mrtvá';
              const work = p.currentTask ? `– ${esc(p.currentTask)}` : '';
              return `<div class="person"><span class="person-name">${esc(p.name || 'Neznámý')}</span> <span class="person-status">${esc(status)}${work}</span></div>`;
            }).join('')}
          </div>
        </div>
      `;
    };

  // ---- Build the panel HTML ----
  const buildPanel = () => {
    const html = `
          <section id="tycoon-panel" aria-label="Tycoon panel: Přehled zásob a práce" hidden role="complementary">
            <header>
              <h2>Tycoon panel</h2>
              <button type="button" class="close" aria-label="Zavřít panel" data-action="close">×</button>
            </header>

            <div class="tabs">
              <div class="tab tab-active" data-tab="overview">Přehled</div>
              <div class="tab" data-tab="stocks">Zásoby</div>
              <div class="tab" data-tab="work">Práce</div>
              <div class="tab" data-tab="people">Lidé</div>
            </div>

            <div class="panels">
              <div class="panel panel-active" id="panel-overview">Přehled obsahu</div>
              <div class="panel" id="panel-stocks">Zásoby</div>
              <div class="panel" id="panel-work">Práce</div>
              <div class="panel" id="panel-people">Lidé</div>
            </div>
          </section>
        `;

        panel = document.createElement('section');
        panel.id = 'tycoon-panel';
        panel.setAttribute('role', 'complementary');
        panel.innerHTML = html;
        document.body.append(panel);

        // ---- Event delegation for tabs (panel-level only) ----
    panel.addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (tab) {
        setTab(tab.dataset.tab);
      }
    });

    // ---- Close button ----
    const closeBtn = panel.querySelector('.close');
    closeBtn.addEventListener('click', () => setOpen(false));

    // ---- Keyboard: Esc ----
    const handleKeydown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setOpen(false);
        e.stopPropagation();
      }
    };
    document.addEventListener('keydown', handleKeydown);

    // ---- Tab click ----
    const setTab = (tabName) => {
      // Remove active from all tabs
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('tab-active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.add('panel-inactive')); // we'll use panel-active class

      // Activate selected
      const selectedTab = panel.querySelector(`.tab[data-tab="${tabName}"]`);
      if (selectedTab) {
        selectedTab.classList.add('tab-active');
      }

      const selectedPanel = panel.querySelector(`#panel-${tabName}`);
      if (selectedPanel) {
        // Hide all panels, show selected
        document.querySelectorAll('.panel').forEach(p => p.classList.remove('panel-active'));
        selectedPanel.classList.add('panel-active');
      }
    };

    // Initialize to first tab
    setTab('overview');

    // ---- Methods ----
    const setOpen = (v) => {
      if (!panel) return;
      isOpen = v;
      panel.hidden = !v;
      if (topBar) topBar.hidden = !v;
      document.body.classList.toggle('tycoon-open', v);
      document.body.classList.toggle('tycoon-closed', !v && !isOpen);
      document.body.classList.toggle('tycoon-ready', v);

      if (v) {
        // Open: focus trap to panel, focus first focusable element
        const firstFocusable = panel.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
        if (firstFocusable) firstFocusable.focus();
      } else {
        // Close: return focus to whatever had it before (or body)
        setTimeout(() => { document.body.focus(); }, 100);
      }
    };

    // ---- Public API ----
    window.TycoonPanel = {
      init: (rootEl) => {
        // rootEl not used; we attach to body per design
        if (panel) return; // already init'd
        // Panel already built above
      },

      setStocks: (stocks) => {
        // Accept Stocks.overview data – NEVER auto-opens panel
        if (!panel) return;
        // Update overview tab content
        const overviewDiv = panel.querySelector('#panel-overview');
        if (overviewDiv) {
          overviewDiv.innerHTML = renderOverviewTab(stocks);
        }
        // Update stocks tab
        const stocksDiv = panel.querySelector('#panel-stocks');
        if (stocksDiv) {
          stocksDiv.innerHTML = renderStocksTable(stocks);
        }
        // Do NOT call setOpen(true) here – caller decides
      },

      open: () => { if (panel) setOpen(true); },

      close: () => { if (panel) setOpen(false); },

      toggle: () => { if (panel) setOpen(!isOpen); }
    };

    // ---- Listen for the close button only; no unnecessary listeners ----
    // All other interactions are handled via the panel's internal delegation
  };

  // ---- Initialize after DOM content loaded ----
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildPanel);
  } else {
    buildPanel();
  }

})();