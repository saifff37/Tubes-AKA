const DatasetModule = (function () {
  function createSeededRandom(seed) {
    let state = seed >>> 0;
    return function () {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleArray(array, seed) {
    const rand = createSeededRandom(seed);
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const temp = array[i];
      array[i] = array[j];
      array[j] = temp;
    }
    return array;
  }

  function parseGraphText(rawText, sourceLabel, sourceType) {
    const lines = rawText.split(/\r?\n/);
    const degreeMap = new Map(); // Menyimpan jumlah teman tiap ID akun
    const rawEdges = [];

    let totalNonEmptyLines = 0;
    let skippedLines = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith("#")) continue;

      totalNonEmptyLines++;
      const parts = line.split(/\s+/);
      if (parts.length < 2) {
        skippedLines++;
        continue;
      }

      const u = Number(parts[0]);
      const v = Number(parts[1]);
      if (!Number.isInteger(u) || !Number.isInteger(v) || u < 0 || v < 0) {
        skippedLines++;
        continue;
      }

      rawEdges.push([u, v]);

      // Karena graf tidak berarah, teman bertambah di kedua sisi
      degreeMap.set(u, (degreeMap.get(u) || 0) + 1);
      if (v !== u) {
        degreeMap.set(v, (degreeMap.get(v) || 0) + 1);
      }
    }

    if (rawEdges.length === 0) {
      throw new Error(
        "Tidak ditemukan pasangan angka edge yang valid di dalam file."
      );
    }

    // Bentuk daftar akun (Node) + cari ID terkecil, terbesar, dan degree maks
    const nodes = [];
    let minId = Infinity;
    let maxId = -Infinity;
    let maxDegree = 0;
    let degreeSum = 0;

    degreeMap.forEach(function (degree, id) {
      nodes.push({ id: id, degree: degree });
      if (id < minId) minId = id;
      if (id > maxId) maxId = id;
      if (degree > maxDegree) maxDegree = degree;
      degreeSum += degree;
    });

    // Bentuk daftar relasi pertemanan (Edge) lengkap dengan degree akun asal (u)
    const edges = new Array(rawEdges.length);
    for (let i = 0; i < rawEdges.length; i++) {
      const u = rawEdges[i][0];
      const v = rawEdges[i][1];
      edges[i] = {
        u: u,
        v: v,
        degree: degreeMap.get(u) || 0
      };
    }

    return {
      sourceLabel: sourceLabel,
      sourceType: sourceType, // "real" | "simulation"
      nodes: nodes,
      edges: edges,
      stats: {
        totalNonEmptyLines: totalNonEmptyLines,
        skippedLines: skippedLines,
        nodeCount: nodes.length,
        edgeCount: edges.length,
        minId: minId,
        maxId: maxId,
        avgDegree: degreeSum / nodes.length,
        maxDegree: maxDegree,
        firstEdges: rawEdges.slice(0, 3),
        lastEdges: rawEdges.slice(-3)
      }
    };
  }

  function generateSimulationText(nodeCount) {
    const count = nodeCount || 500;
    const rand = createSeededRandom(2026);
    const edgeSet = new Set();
    const lines = [];
    const pool = [0, 1, 2]; // Node awal yang cenderung menjadi pusat

    function addEdge(u, v) {
      if (u === v) return;
      const a = Math.min(u, v);
      const b = Math.max(u, v);
      const key = a + "-" + b;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        lines.push(a + " " + b);
        pool.push(a);
        pool.push(b);
      }
    }

    addEdge(0, 1);
    addEdge(1, 2);
    addEdge(0, 2);

    // Preferential attachment: akun populer lebih sering mendapat teman baru
    for (let node = 3; node < count; node++) {
      const links = 2 + Math.floor(rand() * 4);
      let tries = 0;
      while (tries < links * 4) {
        const target = pool[Math.floor(rand() * pool.length)];
        const beforeSize = edgeSet.size;
        addEdge(node, target);
        if (edgeSet.size > beforeSize && edgeSet.size >= links * node) {
          break;
        }
        tries++;
      }
    }

    return lines.join("\n");
  }

  function prepareWorkingArray(dataset, mode, limitValue, scenario, comparator) {
    const baseList = mode === "node" ? dataset.nodes : dataset.edges;

    // Salin agar data asli di memori tidak pernah berubah
    let working = baseList.slice();

    // Ambil sampel secara acak merata (seed tetap agar adil lintas skenario)
    if (limitValue !== "all") {
      const limit = Number(limitValue);
      if (limit > 0 && limit < working.length) {
        shuffleArray(working, 42);
        working = working.slice(0, limit);
      }
    }

    if (scenario === "random") {
      shuffleArray(working, 1337);
    } else if (scenario === "sorted") {
      // Gunakan sort bawaan JS agar persiapan skenario instan
      working.sort(comparator);
    } else if (scenario === "almost") {
      working.sort(comparator);
      // 5% elemen disentuh dengan menukar 2.5% pasangan acak
      const pairSwaps = Math.max(1, Math.round((working.length * 0.05) / 2));
      const rand = createSeededRandom(999);
      for (let s = 0; s < pairSwaps; s++) {
        const i = Math.floor(rand() * working.length);
        const j = Math.floor(rand() * working.length);
        const temp = working[i];
        working[i] = working[j];
        working[j] = temp;
      }
    }

    return working;
  }

  return {
    parseGraphText: parseGraphText,
    generateSimulationText: generateSimulationText,
    prepareWorkingArray: prepareWorkingArray
  };
})();