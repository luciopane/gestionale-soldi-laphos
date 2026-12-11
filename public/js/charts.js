// Grafico "andamento ultimo mese": entrate vs uscite giorno per giorno,
// disegnato con Chart.js (copia locale in /vendor, nessuna dipendenza da CDN).
window.Lapos = window.Lapos || {};

(function () {
  let chartInstance = null;

  function buildLegend() {
    document.getElementById('chart-legend').innerHTML = `
      <span><span class="dot" style="background:#6ee7db"></span>Entrate</span>
      <span><span class="dot" style="background:#cf8a3a"></span>Uscite</span>
    `;
  }

  function render(andamento) {
    buildLegend();
    const ctx = document.getElementById('chart-andamento').getContext('2d');
    const labels = andamento.giorni.map((g) => Lapos.ui.formatDataIt(g.data).slice(0, 5));
    const entrate = andamento.giorni.map((g) => Number(g.entrate.toFixed(2)));
    const uscite = andamento.giorni.map((g) => Number(g.uscite.toFixed(2)));

    if (chartInstance) {
      chartInstance.data.labels = labels;
      chartInstance.data.datasets[0].data = entrate;
      chartInstance.data.datasets[1].data = uscite;
      chartInstance.update();
      return;
    }

    chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Entrate',
            data: entrate,
            backgroundColor: 'rgba(110, 231, 219, 0.75)',
            hoverBackgroundColor: 'rgba(110, 231, 219, 0.95)',
            borderRadius: 4,
            maxBarThickness: 18,
          },
          {
            label: 'Uscite',
            data: uscite,
            backgroundColor: 'rgba(207, 138, 58, 0.8)',
            hoverBackgroundColor: 'rgba(207, 138, 58, 1)',
            borderRadius: 4,
            maxBarThickness: 18,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#101d3a',
            borderColor: 'rgba(140,170,220,0.28)',
            borderWidth: 1,
            titleColor: '#eef3fb',
            bodyColor: '#d7e0ef',
            padding: 10,
            callbacks: {
              label(item) {
                return `${item.dataset.label}: ${Lapos.ui.formatEuro(item.raw)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#93a5c4', maxRotation: 0, autoSkip: true, maxTicksLimit: 12 },
          },
          y: {
            grid: { color: 'rgba(140,170,220,0.1)' },
            ticks: { color: '#93a5c4', callback: (v) => Lapos.ui.formatEuro(v) },
          },
        },
      },
    });
  }

  Lapos.charts = { render };
})();
