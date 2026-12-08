import { runScaleBenchmark, formatBytes } from "../benchmark/benchmarkRunner.js";

function formatCompact(num) {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function yieldToUI() {
  return new Promise((resolve) => setTimeout(resolve, 35));
}

export class BenchmarkView {
  constructor() {
    this.runBtn = document.getElementById("btnRunBenchmark");
    this.progressEl = document.getElementById("benchProgress");
    this.summaryEl = document.getElementById("benchSummaryCards");
    this.tablesEl = document.getElementById("benchTablesContainer");
    this.avgDegreeInput = document.getElementById("benchAvgDegree");
    this.topKInput = document.getElementById("benchTopK");

    this.chartOps = document.getElementById("benchChartOps");
    this.chartMem = document.getElementById("benchChartMem");
    this.chartRank = document.getElementById("benchChartRank");

    this.lastResults = [];
    this.isRunning = false;

    this.runBtn.addEventListener("click", () => this.run());
    window.addEventListener("resize", () => this.redrawCharts());
  }

  getSelectedScales() {
    const checkboxes = document.querySelectorAll(".scale-checkbox:checked");
    return Array.from(checkboxes)
      .map((cb) => Number(cb.value))
      .sort((a, b) => a - b);
  }

  async run() {
    if (this.isRunning) return;

    const scales = this.getSelectedScales();
    if (scales.length === 0) {
      this.progressEl.textContent = "Lütfen en az bir ölçek (ör. 100 veya 1.000) seçin.";
      return;
    }

    const avgDegree = Math.max(4, Math.min(30, Number(this.avgDegreeInput.value) || 12));
    const topK = Math.max(3, Math.min(25, Number(this.topKInput.value) || 10));

    this.isRunning = true;
    this.runBtn.disabled = true;
    this.lastResults = [];
    this.summaryEl.innerHTML = "";
    this.tablesEl.innerHTML = "";

    try {
      for (let i = 0; i < scales.length; i++) {
        const n = scales[i];
        this.progressEl.textContent = `Çalışıyor (${i + 1}/${scales.length}): N = ${n.toLocaleString("tr-TR")} kullanıcı (Liste vs. Matris & Heap vs. MergeSort)...`;
        await yieldToUI();

        const res = runScaleBenchmark({
          userCount: n,
          avgDegree,
          topK,
          seed: 42,
          includeMatrix: true
        });
        this.lastResults.push(res);

        // Her ölçek tamamlandığında grafikleri ve tabloları canlı güncelle
        this._renderSummaryCards(this.lastResults);
        this.redrawCharts();
        this._renderTables(this.lastResults);
      }

      const allVerified = this.lastResults.every((r) => r.parityVerified && r.ranking.outputsMatch);
      this.progressEl.textContent = `Benchmark tamamlandı (${scales.length} ölçek). Sonuç tutarlılığı (Liste = Matris, Heap = MergeSort): ${
        allVerified ? "DOĞRULANDI ✓" : "UYUŞMAZLIK!"
      }`;
    } catch (err) {
      this.progressEl.textContent = `Benchmark sırasında hata oluştu: ${err.message}`;
      console.error(err);
    } finally {
      this.isRunning = false;
      this.runBtn.disabled = false;
    }
  }

  redrawCharts() {
    if (this.lastResults.length === 0) return;

    const labels = this.lastResults.map((r) => `N=${r.meta.userCount.toLocaleString("tr-TR")}`);

    this._drawGroupedBarChart(this.chartOps, {
      labels,
      seriesA: {
        name: "Komşuluk Listesi",
        color: "#2563eb",
        values: this.lastResults.map((r) => r.list.compOps)
      },
      seriesB: {
        name: "Komşuluk Matrisi",
        color: "#dc2626",
        values: this.lastResults.map((r) => r.matrix.compOps)
      },
      valueFormatter: formatCompact
    });

    this._drawGroupedBarChart(this.chartMem, {
      labels,
      seriesA: {
        name: "Komşuluk Listesi",
        color: "#0f766e",
        values: this.lastResults.map((r) => r.list.memoryBytes / (1024 * 1024))
      },
      seriesB: {
        name: "Komşuluk Matrisi",
        color: "#ea580c",
        values: this.lastResults.map((r) => r.matrix.memoryBytes / (1024 * 1024))
      },
      valueFormatter: (v) => (v < 1 ? `${(v * 1024).toFixed(0)} KB` : `${v.toFixed(1)} MB`)
    });

    this._drawGroupedBarChart(this.chartRank, {
      labels,
      seriesA: {
        name: "Max-Heap (Top-K)",
        color: "#7c3aed",
        values: this.lastResults.map((r) => r.ranking.heapRankingOps)
      },
      seriesB: {
        name: "Dizi + MergeSort",
        color: "#64748b",
        values: this.lastResults.map((r) => r.ranking.sortRankingOps)
      },
      valueFormatter: formatCompact
    });
  }

  _drawGroupedBarChart(canvas, { labels, seriesA, seriesB, valueFormatter }) {
    const parentWidth = canvas.parentElement ? canvas.parentElement.clientWidth - 28 : 340;
    if (parentWidth <= 40) return; // Sekme gizliyse çizimi atla

    const dpr = window.devicePixelRatio || 1;
    const width = parentWidth;
    const height = 240;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 34, right: 14, bottom: 34, left: 56 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxVal = Math.max(1, ...seriesA.values, ...seriesB.values);

    // Gösterge (Legend)
    ctx.font = "600 11px 'Segoe UI', sans-serif";
    ctx.fillStyle = seriesA.color;
    ctx.fillRect(pad.left, 8, 12, 10);
    ctx.fillStyle = "#1e293b";
    ctx.textAlign = "left";
    ctx.fillText(seriesA.name, pad.left + 16, 17);

    const legendBStart = pad.left + 145;
    ctx.fillStyle = seriesB.color;
    ctx.fillRect(legendBStart, 8, 12, 10);
    ctx.fillStyle = "#1e293b";
    ctx.fillText(seriesB.name, legendBStart + 16, 17);

    // Yatay ızgara çizgileri ve Y ekseni
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#64748b";
    ctx.font = "10px 'Segoe UI', sans-serif";
    ctx.textAlign = "right";

    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const ratio = i / ticks;
      const y = pad.top + plotH - ratio * plotH;
      const val = maxVal * ratio;

      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();

      ctx.fillText(valueFormatter(val), pad.left - 6, y + 3);
    }

    // Sütun grupları
    const groupW = plotW / Math.max(1, labels.length);
    const barW = Math.min(30, Math.max(10, groupW * 0.28));
    const gap = 5;

    labels.forEach((label, idx) => {
      const centerX = pad.left + groupW * idx + groupW / 2;

      const valA = seriesA.values[idx];
      const hA = Math.max(2, (valA / maxVal) * plotH);
      const xA = centerX - barW - gap / 2;
      const yA = pad.top + plotH - hA;

      ctx.fillStyle = seriesA.color;
      ctx.fillRect(xA, yA, barW, hA);

      const valB = seriesB.values[idx];
      const hB = Math.max(2, (valB / maxVal) * plotH);
      const xB = centerX + gap / 2;
      const yB = pad.top + plotH - hB;

      ctx.fillStyle = seriesB.color;
      ctx.fillRect(xB, yB, barW, hB);

      // Değer etiketleri
      ctx.font = "600 9.5px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#334155";
      ctx.fillText(valueFormatter(valA), xA + barW / 2, yA - 4);
      ctx.fillText(valueFormatter(valB), xB + barW / 2, yB - 4);

      // X ekseni etiketi
      ctx.font = "600 11px 'Segoe UI', sans-serif";
      ctx.fillStyle = "#0f172a";
      ctx.fillText(label, centerX, height - 12);
    });
  }

  _renderSummaryCards(results) {
    const last = results[results.length - 1];
    if (!last || !last.matrix) return;

    const memRatio = (last.matrix.memoryBytes / Math.max(1, last.list.memoryBytes)).toFixed(1);
    const bfsRatio = (last.matrix.bfsOps / Math.max(1, last.list.bfsOps)).toFixed(1);
    const compRatio = (last.matrix.compOps / Math.max(1, last.list.compOps)).toFixed(1);
    const rankRatio = (
      last.ranking.sortRankingOps / Math.max(1, last.ranking.heapRankingOps)
    ).toFixed(2);

    const nLabel = last.meta.userCount.toLocaleString("tr-TR");

    this.summaryEl.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Bellek Tasarrufu (N = ${nLabel})</div>
        <div class="kpi-value">${memRatio}× daha az</div>
        <div class="kpi-sub">Liste: ${formatBytes(last.list.memoryBytes)} | Matris: ${formatBytes(last.matrix.memoryBytes)}</div>
      </div>
      <div class="kpi-card" style="border-left-color:#0f766e;">
        <div class="kpi-label">En Kısa Yol (BFS) İşlem Farkı</div>
        <div class="kpi-value">${bfsRatio}× daha az</div>
        <div class="kpi-sub">Liste: ${formatCompact(last.list.bfsOps)} op | Matris: ${formatCompact(last.matrix.bfsOps)} op</div>
      </div>
      <div class="kpi-card" style="border-left-color:#ea580c;">
        <div class="kpi-label">Topluluk Analizi (DFS) Farkı</div>
        <div class="kpi-value">${compRatio}× daha az</div>
        <div class="kpi-sub">Liste: ${last.list.compMs} ms | Matris: ${last.matrix.compMs} ms</div>
      </div>
      <div class="kpi-card" style="border-left-color:#7c3aed;">
        <div class="kpi-label">Öneri Sıralama (Max-Heap Kazancı)</div>
        <div class="kpi-value">${rankRatio}× daha az</div>
        <div class="kpi-sub">${last.ranking.totalCandidates} adaydan Top-${last.ranking.topK} seçiminde</div>
      </div>
    `;
  }

  _renderTables(results) {
    const rowsTable1 = results
      .map(
        (r) => `
          <tr>
            <td><strong>${r.meta.userCount.toLocaleString("tr-TR")}</strong></td>
            <td>${r.meta.edgeCount.toLocaleString("tr-TR")}</td>
            <td>${r.list.buildMs} ms</td>
            <td>${r.matrix.buildMs} ms</td>
            <td>${r.list.bfsMs} ms</td>
            <td>${r.matrix.bfsMs} ms</td>
            <td>${r.list.compMs} ms</td>
            <td>${r.matrix.compMs} ms</td>
            <td><strong>${formatBytes(r.list.memoryBytes)}</strong></td>
            <td>${formatBytes(r.matrix.memoryBytes)}</td>
          </tr>
        `
      )
      .join("");

    const rowsTable2 = results
      .map((r) => {
        const bfsRatio = (r.matrix.bfsOps / Math.max(1, r.list.bfsOps)).toFixed(1);
        const compRatio = (r.matrix.compOps / Math.max(1, r.list.compOps)).toFixed(1);
        return `
          <tr>
            <td><strong>${r.meta.userCount.toLocaleString("tr-TR")}</strong></td>
            <td>${r.list.bfsOps.toLocaleString("tr-TR")}</td>
            <td>${r.matrix.bfsOps.toLocaleString("tr-TR")}</td>
            <td><strong>${bfsRatio}×</strong></td>
            <td>${r.list.compOps.toLocaleString("tr-TR")}</td>
            <td>${r.matrix.compOps.toLocaleString("tr-TR")}</td>
            <td><strong>${compRatio}×</strong></td>
            <td><span class="badge-ok">${r.parityVerified ? "Eşit ✓" : "Hata"}</span></td>
          </tr>
        `;
      })
      .join("");

    const rowsTable3 = results
      .map((r) => {
        const gain = (r.ranking.sortRankingOps / Math.max(1, r.ranking.heapRankingOps)).toFixed(2);
        return `
          <tr>
            <td><strong>${r.meta.userCount.toLocaleString("tr-TR")}</strong></td>
            <td>${r.ranking.totalCandidates.toLocaleString("tr-TR")}</td>
            <td>${r.ranking.topK}</td>
            <td><strong>${r.ranking.heapRankingOps.toLocaleString("tr-TR")}</strong></td>
            <td>${r.ranking.sortRankingOps.toLocaleString("tr-TR")}</td>
            <td><strong>${gain}×</strong></td>
            <td><span class="badge-ok">${r.ranking.outputsMatch ? "Aynı ✓" : "Farklı"}</span></td>
          </tr>
        `;
      })
      .join("");

    this.tablesEl.innerHTML = `
      <div class="panel table-card">
        <h3>Tablo 1: Süre (ms) ve Bellek — Komşuluk Listesi vs. Komşuluk Matrisi</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>Kullanıcı (V)</th>
              <th>Kenar (E)</th>
              <th>Liste Kurulum</th>
              <th>Matris Kurulum</th>
              <th>Liste BFS</th>
              <th>Matris BFS</th>
              <th>Liste Topluluk</th>
              <th>Matris Topluluk</th>
              <th>Liste Bellek</th>
              <th>Matris Bellek</th>
            </tr>
          </thead>
          <tbody>${rowsTable1}</tbody>
        </table>
      </div>

      <div class="panel table-card">
        <h3>Tablo 2: Temel İşlem Sayısı (opCount) — Liste vs. Matris</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>Kullanıcı (V)</th>
              <th>Liste BFS Op</th>
              <th>Matris BFS Op</th>
              <th>BFS Oranı</th>
              <th>Liste Topluluk Op</th>
              <th>Matris Topluluk Op</th>
              <th>Topluluk Oranı</th>
              <th>Tutarlılık</th>
            </tr>
          </thead>
          <tbody>${rowsTable2}</tbody>
        </table>
      </div>

      <div class="panel table-card">
        <h3>Tablo 3: Arkadaş Önerisi Sıralama — Max-Heap vs. Dizi MergeSort</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>Kullanıcı (V)</th>
              <th>Aday Sayısı (M)</th>
              <th>İlk K</th>
              <th>Max-Heap Sıralama Op</th>
              <th>MergeSort Sıralama Op</th>
              <th>Kazanç (Sort/Heap)</th>
              <th>Çıktı Eşleşmesi</th>
            </tr>
          </thead>
          <tbody>${rowsTable3}</tbody>
        </table>
      </div>
    `;
  }
}