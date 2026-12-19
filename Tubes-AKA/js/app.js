(function () {
  // Variabel penyimpan dataset yang sedang aktif di memori
  let currentDataset = null;
  let pendingHeavyRun = false;

  // Ambil referensi elemen HTML berdasarkan ID
  const el = {
    connectionBadge: document.getElementById("connection-badge"),
    connectionBadgeText: document.getElementById("connection-badge-text"),
    statusMessage: document.getElementById("status-message"),
    fileInput: document.getElementById("file-input"),
    btnRetryFetch: document.getElementById("btn-retry-fetch"),
    btnLoadSample: document.getElementById("btn-load-sample"),
    datasetDetails: document.getElementById("dataset-details"),

    infoSource: document.getElementById("info-source"),
    infoNodes: document.getElementById("info-nodes"),
    infoIdRange: document.getElementById("info-id-range"),
    infoEdges: document.getElementById("info-edges"),
    infoLines: document.getElementById("info-lines"),
    infoAvgDegree: document.getElementById("info-avg-degree"),
    infoMaxDegree: document.getElementById("info-max-degree"),
    infoEdgesFirst: document.getElementById("info-edges-first"),
    infoEdgesLast: document.getElementById("info-edges-last"),

    selectMode: document.getElementById("select-mode"),
    selectCriterion: document.getElementById("select-criterion"),
    selectDirection: document.getElementById("select-direction"),
    selectScenario: document.getElementById("select-scenario"),
    selectLimit: document.getElementById("select-limit"),
    selectPivot: document.getElementById("select-pivot"),

    warningBanner: document.getElementById("warning-banner"),
    warningText: document.getElementById("warning-text"),
    btnConfirmHeavy: document.getElementById("btn-confirm-heavy"),
    btnCancelHeavy: document.getElementById("btn-cancel-heavy"),

    runSummary: document.getElementById("run-summary"),
    btnRun: document.getElementById("btn-run"),

    resultsSection: document.getElementById("results-section"),
    resultMeta: document.getElementById("result-meta"),
    metricsTbody: document.getElementById("metrics-tbody"),
    chartContainer: document.getElementById("chart-container"),
    sampleThead: document.getElementById("sample-thead"),
    sampleTbody: document.getElementById("sample-tbody")
  };

  // ==================== FORMAT ANGKA & GRAFIK ====================
  function formatInteger(value) {
    return Math.round(value).toLocaleString("id-ID");
  }

  function formatMs(value) {
    return (
      value.toLocaleString("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }) + " ms"
    );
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
        widthPct: recOverflow
          ? 0
          : Math.max((recValue / maxVal) * 100, recValue > 0 ? 2 : 0),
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

  function renderComparisonCharts(recResult, iterResult) {
    el.chartContainer.innerHTML = "";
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
      el.chartContainer.appendChild(card);
    });
  }

  // ==================== STATUS & IDENTIFIKASI DATASET ====================

  function updateBadge(state, text) {
    el.connectionBadge.className = "badge";
    if (state === "connected") {
      el.connectionBadge.classList.add("badge-connected");
    } else if (state === "simulation") {
      el.connectionBadge.classList.add("badge-simulation");
    } else {
      el.connectionBadge.classList.add("badge-disconnected");
    }
    el.connectionBadgeText.textContent = text;
  }

  function renderEdgeChips(container, edgePairs) {
    container.innerHTML = "";
    edgePairs.forEach(function (pair) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = pair[0] + " — " + pair[1];
      container.appendChild(chip);
    });
  }

  function applyDataset(dataset) {
    currentDataset = dataset;
    const s = dataset.stats;

    if (dataset.sourceType === "simulation") {
      updateBadge("simulation", "Simulasi aktif");
      el.statusMessage.textContent =
        "Menggunakan data simulasi lokal (bukan file asli SNAP).";
    } else {
      updateBadge(
        "connected",
        "Terhubung — " +
          formatInteger(s.nodeCount) +
          " node | " +
          formatInteger(s.edgeCount) +
          " edge"
      );
      el.statusMessage.textContent =
        "Dataset berhasil terhubung dan terbaca utuh.";
    }

    el.infoSource.textContent = dataset.sourceLabel;
    el.infoNodes.textContent = formatInteger(s.nodeCount);
    el.infoIdRange.textContent =
      "Rentang ID: " + s.minId + " – " + s.maxId;
    el.infoEdges.textContent = formatInteger(s.edgeCount);
    el.infoLines.textContent =
      s.skippedLines > 0
        ? formatInteger(s.totalNonEmptyLines) +
          " baris (" +
          s.skippedLines +
          " dilewati)"
        : formatInteger(s.totalNonEmptyLines) + " baris valid";
    el.infoAvgDegree.textContent =
      "Rata-rata: " +
      s.avgDegree.toLocaleString("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    el.infoMaxDegree.textContent =
      "Tertinggi: " + formatInteger(s.maxDegree) + " teman";

    renderEdgeChips(el.infoEdgesFirst, s.firstEdges);
    renderEdgeChips(el.infoEdgesLast, s.lastEdges);

    el.datasetDetails.classList.remove("hidden");
    el.btnRun.disabled = false;
    updateRunSummary();
  }

  function getEffectiveSize() {
    if (!currentDataset) return 0;
    const total =
      el.selectMode.value === "node"
        ? currentDataset.nodes.length
        : currentDataset.edges.length;
    if (el.selectLimit.value === "all") return total;
    return Math.min(Number(el.selectLimit.value), total);
  }

  function updateRunSummary() {
    hideWarning();
    if (!currentDataset) {
      el.runSummary.textContent = "Hubungkan dataset terlebih dahulu.";
      return;
    }
    const modeLabel =
      el.selectMode.value === "node" ? "akun (node)" : "relasi (edge)";
    const size = getEffectiveSize();
    el.runSummary.textContent =
      "Akan mengurutkan " + formatInteger(size) + " " + modeLabel + ".";
  }

  function hideWarning() {
    pendingHeavyRun = false;
    el.warningBanner.classList.add("hidden");
  }

  async function tryAutoFetch() {
    el.statusMessage.innerHTML =
      "Mencoba memuat <code>facebook_combined.txt</code> dari folder yang sama...";

    try {
      const response = await fetch("./facebook_combined.txt");
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      const text = await response.text();
      const dataset = DatasetModule.parseGraphText(
        text,
        "facebook_combined.txt (fetch otomatis)",
        "real"
      );
      applyDataset(dataset);
    } catch (err) {
      if (!currentDataset) {
        updateBadge("disconnected", "Belum terhubung");
      }
      el.statusMessage.innerHTML =
        "File <code>facebook_combined.txt</code> belum terhubung otomatis. " +
        "Gunakan tombol <strong>Upload File .txt</strong> di atas, atau jalankan lewat local server.";
    }
  }

  function handleFileUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (loadEvent) {
      try {
        const text = String(loadEvent.target.result || "");
        const dataset = DatasetModule.parseGraphText(
          text,
          file.name + " (upload manual)",
          "real"
        );
        applyDataset(dataset);
      } catch (err) {
        el.statusMessage.textContent = "Gagal membaca file: " + err.message;
      }
    };
    reader.onerror = function () {
      el.statusMessage.textContent =
        "Terjadi kesalahan saat membaca file dari perangkat.";
    };
    reader.readAsText(file);
    event.target.value = "";
  }

  function handleLoadSimulation() {
    const rawText = DatasetModule.generateSimulationText(500);
    const dataset = DatasetModule.parseGraphText(
      rawText,
      "Simulasi 500 node (bukan SNAP asli)",
      "simulation"
    );
    applyDataset(dataset);
  }

  // ==================== TABEL HASIL & EKSEKUSI UJI ====================
  function renderMetricsTable(rec, iter) {
    const isOverflow = rec.status === "overflow";

    const rows = [
      {
        label: "Waktu Eksekusi",
        hint: "Lebih rendah = lebih cepat",
        recVal: isOverflow
          ? "Gagal (" + formatMs(rec.timeMs) + ")"
          : formatMs(rec.timeMs),
        iterVal: formatMs(iter.timeMs)
      },
      {
        label: "Perbandingan (Comparisons)",
        hint: "Jumlah cek urutan antar elemen",
        recVal: isOverflow
          ? "Berhenti di " + formatInteger(rec.comparisons)
          : formatInteger(rec.comparisons),
        iterVal: formatInteger(iter.comparisons)
      },
      {
        label: "Pertukaran (Swaps)",
        hint: "Jumlah perpindahan posisi elemen",
        recVal: isOverflow
          ? "Berhenti di " + formatInteger(rec.swaps)
          : formatInteger(rec.swaps),
        iterVal: formatInteger(iter.swaps)
      },
      {
        label: "Kedalaman Maks. Stack",
        hint: "Puncak tumpukan panggilan / stack eksplisit",
        recVal: formatInteger(rec.maxStack) + (isOverflow ? "+" : ""),
        iterVal: formatInteger(iter.maxStack)
      },
      {
        label: "Status & Validasi",
        hint: "Pengecekan hasil benar-benar terurut",
        recVal: isOverflow
          ? rec.errorMessage
          : rec.isValid
            ? "Berhasil & Terurut Valid"
            : "Tidak Valid",
        iterVal: iter.isValid ? "Berhasil & Terurut Valid" : "Tidak Valid"
      }
    ];

    el.metricsTbody.innerHTML = "";
    rows.forEach(function (r) {
      const tr = document.createElement("tr");

      const tdLabel = document.createElement("td");
      tdLabel.textContent = r.label;
      const hint = document.createElement("span");
      hint.className = "metric-hint";
      hint.textContent = r.hint;
      tdLabel.appendChild(hint);

      const tdRec = document.createElement("td");
      tdRec.className = "num mono";
      tdRec.textContent = r.recVal;

      const tdIter = document.createElement("td");
      tdIter.className = "num mono";
      tdIter.textContent = r.iterVal;

      tr.appendChild(tdLabel);
      tr.appendChild(tdRec);
      tr.appendChild(tdIter);
      el.metricsTbody.appendChild(tr);
    });
  }

  function renderSampleTable(sortedArray, mode) {
    const sample = sortedArray.slice(0, 10);
    el.sampleThead.innerHTML = "";
    el.sampleTbody.innerHTML = "";

    const headRow = document.createElement("tr");
    const headers =
      mode === "node"
        ? ["#", "ID Akun", "Jumlah Follower (Degree)"]
        : ["#", "ID Asal (u)", "ID Tujuan (v)", "Follower Akun Asal (u)"];

    headers.forEach(function (text, idx) {
      const th = document.createElement("th");
      th.textContent = text;
      if (idx > 0) th.className = "num";
      headRow.appendChild(th);
    });
    el.sampleThead.appendChild(headRow);

    sample.forEach(function (item, idx) {
      const tr = document.createElement("tr");

      const tdRank = document.createElement("td");
      tdRank.textContent = String(idx + 1);
      tr.appendChild(tdRank);

      if (mode === "node") {
        const tdId = document.createElement("td");
        tdId.className = "num mono";
        tdId.textContent = String(item.id);

        const tdDeg = document.createElement("td");
        tdDeg.className = "num mono";
        tdDeg.textContent = formatInteger(item.degree);

        tr.appendChild(tdId);
        tr.appendChild(tdDeg);
      } else {
        const tdU = document.createElement("td");
        tdU.className = "num mono";
        tdU.textContent = String(item.u);

        const tdV = document.createElement("td");
        tdV.className = "num mono";
        tdV.textContent = String(item.v);

        const tdDeg = document.createElement("td");
        tdDeg.className = "num mono";
        tdDeg.textContent = formatInteger(item.degree);

        tr.appendChild(tdU);
        tr.appendChild(tdV);
        tr.appendChild(tdDeg);
      }

      el.sampleTbody.appendChild(tr);
    });
  }

  function executeBenchmark() {
    hideWarning();
    if (!currentDataset) return;

    const mode = el.selectMode.value;
    const criterion = el.selectCriterion.value;
    const direction = el.selectDirection.value;
    const scenario = el.selectScenario.value;
    const limitValue = el.selectLimit.value;
    const pivotStrategy = el.selectPivot.value;

    el.btnRun.disabled = true;
    el.btnRun.textContent = "Memproses...";

    // Beri jeda singkat agar teks tombol "Memproses..." sempat tampil di layar
    setTimeout(function () {
      try {
        const comparator = QuickSortModule.createComparator(
          mode,
          criterion,
          direction
        );
        const workingData = DatasetModule.prepareWorkingArray(
          currentDataset,
          mode,
          limitValue,
          scenario,
          comparator
        );

        const recResult = QuickSortModule.runRecursive(
          workingData,
          comparator,
          pivotStrategy
        );
        const iterResult = QuickSortModule.runIterative(
          workingData,
          comparator,
          pivotStrategy
        );

        const modeText = mode === "node" ? "Akun" : "Relasi";
        const critText = criterion === "degree" ? "Follower" : "ID";
        const dirText = direction === "asc" ? "Naik" : "Turun";
        const scenMap = {
          random: "Acak",
          sorted: "Sudah Terurut",
          almost: "Hampir Terurut (5%)"
        };
        const pivotText =
          pivotStrategy === "last" ? "Last Element" : "Median-of-Three";

        el.resultMeta.textContent =
          formatInteger(workingData.length) +
          " " +
          modeText +
          " | " +
          critText +
          " (" +
          dirText +
          ") | " +
          scenMap[scenario] +
          " | Pivot: " +
          pivotText;

        renderMetricsTable(recResult, iterResult);
        renderComparisonCharts(recResult, iterResult);

        const displaySource =
          recResult.status === "ok"
            ? recResult.sortedArray
            : iterResult.sortedArray;
        renderSampleTable(displaySource, mode);

        el.resultsSection.classList.remove("hidden");
        el.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) {
        el.statusMessage.textContent = "Terjadi error saat uji: " + err.message;
        console.error(err);
      } finally {
        el.btnRun.disabled = false;
        el.btnRun.textContent = "Jalankan Uji";
      }
    }, 30);
  }

  function handleRunClick() {
    if (!currentDataset) return;

    const size = getEffectiveSize();
    const scenario = el.selectScenario.value;
    const pivot = el.selectPivot.value;

    const isHeavyWorstCase =
      size > 10000 &&
      pivot === "last" &&
      (scenario === "sorted" || scenario === "almost");

    if (isHeavyWorstCase && !pendingHeavyRun) {
      pendingHeavyRun = true;
      el.warningText.textContent =
        "Peringatan: menguji " +
        formatInteger(size) +
        " data dengan kondisi " +
        (scenario === "sorted" ? "Sudah Terurut" : "Hampir Terurut") +
        " dan pivot Last Element memicu kompleksitas O(n²) yang bisa membuat browser lambat atau memicu Stack Overflow pada versi Rekursif. Disarankan memakai sampel 2.000/5.000 atau ubah pivot ke Median-of-Three.";
      el.warningBanner.classList.remove("hidden");
      return;
    }

    executeBenchmark();
  }

  // ==================== PASANG EVENT LISTENER ====================
  el.fileInput.addEventListener("change", handleFileUpload);
  el.btnRetryFetch.addEventListener("click", tryAutoFetch);
  el.btnLoadSample.addEventListener("click", handleLoadSimulation);

  el.selectMode.addEventListener("change", updateRunSummary);
  el.selectCriterion.addEventListener("change", updateRunSummary);
  el.selectDirection.addEventListener("change", updateRunSummary);
  el.selectScenario.addEventListener("change", updateRunSummary);
  el.selectLimit.addEventListener("change", updateRunSummary);
  el.selectPivot.addEventListener("change", updateRunSummary);

  el.btnRun.addEventListener("click", handleRunClick);
  el.btnConfirmHeavy.addEventListener("click", executeBenchmark);
  el.btnCancelHeavy.addEventListener("click", hideWarning);

  // Otomatis coba hubungkan dataset saat halaman pertama kali dibuka
  tryAutoFetch();
})();