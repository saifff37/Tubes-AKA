const ChartModule = (function () {
  function formatInteger(value) {
    return Math.round(value).toLocaleString("id-ID");
  }

  function formatMs(value) {
    return value.toLocaleString("id-ID", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + " ms";
  }

  function createBarCard(title, subtitle, recValue, iterValue, formatter, recOverflow) {
    const card = document.createElement("div");
    card.className = "chart-card";

    const titleEl = document.createElement("div");
    titleEl.className = "chart-title";
    titleEl.textContent = title;

    const subEl = document.createElement("div");
    subEl.className = "chart-subtitle";
    subEl.textContent = subtitle;

    card.appendChild(titleEl);
    card.appendChild(subEl);

    const safeRec = recOverflow ? 0 : recValue;
    const maxVal = Math.max(safeRec, iterValue, 0.0001);

    const rows = [
      {
        label: "Rekursif",
        valueText: recOverflow ? "Stack Overflow" : formatter(recValue),
        widthPct: recOverflow ? 0 : Math.max((recValue / maxVal) * 100, recValue > 0 ? 2 : 0),
        cssClass: "bar-fill-rec"
      },
      {
        label: "Iteratif",
        valueText: formatter(iterValue),
        widthPct: Math.max((iterValue / maxVal) * 100, iterValue > 0 ? 2 : 0),
        cssClass: "bar-fill-iter"
      }
    ];

    rows.forEach(function (row) {
      const rowEl = document.createElement("div");
      rowEl.className = "bar-row";

      const metaEl = document.createElement("div");
      metaEl.className = "bar-meta";

      const labelEl = document.createElement("span");
      labelEl.textContent = row.label;

      const valEl = document.createElement("span");
      valEl.className = "mono";
      valEl.textContent = row.valueText;

      metaEl.appendChild(labelEl);
      metaEl.appendChild(valEl);

      const trackEl = document.createElement("div");
      trackEl.className = "bar-track";

      const fillEl = document.createElement("div");
      fillEl.className = "bar-fill " + row.cssClass;
      fillEl.style.width = row.widthPct.toFixed(1) + "%";

      trackEl.appendChild(fillEl);
      rowEl.appendChild(metaEl);
      rowEl.appendChild(trackEl);
      card.appendChild(rowEl);
    });

    return card;
  }

  function renderComparisonCharts(containerEl, recResult, iterResult) {
    containerEl.innerHTML = "";
    const isOverflow = recResult.status === "overflow";

    const charts = [
      {
        title: "Waktu Eksekusi",
        subtitle: "Lebih rendah = lebih cepat",
        rec: recResult.timeMs,
        iter: iterResult.timeMs,
        formatter: formatMs
      },
      {
        title: "Perbandingan (Comparisons)",
        subtitle: "Berapa kali dua elemen dibandingkan",
        rec: recResult.comparisons,
        iter: iterResult.comparisons,
        formatter: formatInteger
      },
      {
        title: "Pertukaran (Swaps)",
        subtitle: "Berapa kali posisi elemen ditukar",
        rec: recResult.swaps,
        iter: iterResult.swaps,
        formatter: formatInteger
      },
      {
        title: "Kedalaman Maks. Stack",
        subtitle: "Beban tumpukan memori tertinggi",
        rec: recResult.maxStack,
        iter: iterResult.maxStack,
        formatter: formatInteger
      }
    ];

    charts.forEach(function (c) {
      const card = createBarCard(
        c.title,
        c.subtitle,
        c.rec,
        c.iter,
        c.formatter,
        isOverflow
      );
      containerEl.appendChild(card);
    });
  }

  return {
    renderComparisonCharts: renderComparisonCharts,
    formatInteger: formatInteger,
    formatMs: formatMs
  };
})();