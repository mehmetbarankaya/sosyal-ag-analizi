import { formatBytes } from "../benchmark/benchmarkRunner.js";

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export class StateInspector {
  constructor() {
    this.statsEl = document.getElementById("inspectorGraphStats");
    this.contentEl = document.getElementById("inspectorGraphContent");
    this.algoEl = document.getElementById("inspectorAlgoResult");
  }

  renderGraphState(graph) {
    const snap = graph.getStateSnapshot();

    if (snap.adjacency) {
      // Komşuluk Listesi görünümü
      const ht = snap.hashStats;
      this.statsEl.innerHTML = `
        <span class="badge">Liste + HashTable</span>
        <span class="badge green">Kova: ${ht.capacity}</span>
        <span class="badge amber">Doluluk: ${ht.loadFactor}</span>
        <span class="badge">Çakışma: ${ht.collisions}</span>
        <span class="badge">${formatBytes(snap.estimatedBytes)}</span>
      `;

      const users = Object.keys(snap.adjacency).sort((a, b) => a.localeCompare(b, "tr"));
      if (users.length === 0) {
        this.contentEl.innerHTML = `<p class="muted">Graf boş. Sol panelden kullanıcı ekleyin.</p>`;
        return;
      }

      this.contentEl.innerHTML = users
        .map((u) => {
          const neighbors = snap.adjacency[u];
          const listStr = neighbors.length > 0 ? neighbors.map(escapeHtml).join(", ") : "—";
          return `
            <div class="adj-row">
              <span class="adj-key">${escapeHtml(u)} (${neighbors.length})</span>
              <span>[${listStr}]</span>
            </div>
          `;
        })
        .join("");
    } else {
      // Komşuluk Matrisi görünümü
      const totalCells = snap.capacity * snap.capacity;
      const nonZero = snap.edgeCount * 2;
      const density = totalCells > 0 ? ((nonZero / totalCells) * 100).toFixed(1) : "0.0";

      this.statsEl.innerHTML = `
        <span class="badge">Matris (Uint8Array)</span>
        <span class="badge green">Boyut: ${snap.capacity}×${snap.capacity}</span>
        <span class="badge amber">Doluluk: %${density}</span>
        <span class="badge">${formatBytes(snap.estimatedBytes)}</span>
      `;

      if (!snap.matrixPreview || snap.users.length === 0) {
        this.contentEl.innerHTML =
          snap.users.length === 0
            ? `<p class="muted">Graf boş. Sol panelden kullanıcı ekleyin.</p>`
            : `<p class="muted">Matris ${snap.users.length}×${snap.users.length} boyutunda olduğu için önizleme gizlendi (≤20 kullanıcıda tablo görünür).</p>`;
        return;
      }

      const shortLabel = (u) => escapeHtml(u.length > 4 ? u.slice(0, 4) : u);
      const headerCols = snap.users.map((u) => `<th title="${escapeHtml(u)}">${shortLabel(u)}</th>`).join("");
      const rowsHtml = snap.users
        .map((u, i) => {
          const cells = snap.matrixPreview[i]
            .map((val) => `<td class="${val === 1 ? "cell-one" : ""}">${val}</td>`)
            .join("");
          return `<tr><th title="${escapeHtml(u)}">${shortLabel(u)}</th>${cells}</tr>`;
        })
        .join("");

      this.contentEl.innerHTML = `
        <table class="matrix-table">
          <thead><tr><th></th>${headerCols}</tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
    }
  }

  renderShortestPath(result, startUser, targetUser) {
    if (!result.found) {
      this.algoEl.innerHTML = `
        <div class="result-card">
          <strong>Bağlantı Bulunamadı</strong>
          <p class="muted" style="margin-top:4px;">
            <strong>${escapeHtml(startUser)}</strong> ile <strong>${escapeHtml(targetUser)}</strong> birbirinden kopuk topluluklarda yer alıyor.
          </p>
          <div class="meta-badges" style="margin-top:6px;">
            <span class="badge amber">Ziyaret: ${result.visitedOrder.length} kişi</span>
            <span class="badge">opCount: ${result.opCount}</span>
          </div>
        </div>
      `;
      return;
    }

    const pathHtml = result.path
      .map((u) => `<span class="chip highlight">${escapeHtml(u)}</span>`)
      .join(" <span>→</span> ");

    const stepsHtml = result.steps
      .slice(0, 12)
      .map((st, idx) => {
        const qText = st.queue.length > 0 ? st.queue.map(escapeHtml).join(", ") : "BOŞ";
        return `<div class="trace-line">#${idx + 1} Dequeue: <strong>${escapeHtml(st.current)}</strong> | Queue: [${qText}]</div>`;
      })
      .join("");

    const moreSteps =
      result.steps.length > 12
        ? `<div class="muted" style="margin-top:4px;">+ ${result.steps.length - 12} adım daha...</div>`
        : "";

    this.algoEl.innerHTML = `
      <div class="result-card">
        <strong>En Kısa Bağlantı Zinciri (BFS)</strong>
        <div class="meta-badges" style="margin-top:6px;">
          <span class="badge green">Mesafe: ${result.distance} adım</span>
          <span class="badge">opCount: ${result.opCount}</span>
        </div>
        <div class="chip-list">${pathHtml}</div>
      </div>
      <div class="result-card">
        <strong>BFS Kuyruk (Queue) İzleme</strong>
        <div style="margin-top:6px;">${stepsHtml}${moreSteps}</div>
      </div>
    `;
  }

  renderRecommendations(result, userId) {
    const methodLabel =
      result.method === "MaxHeap"
        ? "Max-Heap (Öncelik Kuyruğu)"
        : "Düz Dizi + MergeSort (Alternatif)";

    if (result.recommendations.length === 0) {
      this.algoEl.innerHTML = `
        <div class="result-card">
          <strong>${escapeHtml(userId)} için Öneri Yok</strong>
          <p class="muted" style="margin-top:4px;">
            Bu kullanıcının arkadaşlarının arkadaşları arasında yeni aday bulunamadı.
          </p>
          <div class="meta-badges" style="margin-top:6px;">
            <span class="badge">${methodLabel}</span>
            <span class="badge">opCount: ${result.opCount}</span>
          </div>
        </div>
      `;
      return;
    }

    const listHtml = result.recommendations
      .map(
        (rec, idx) => `
          <div class="trace-line">
            <strong>${idx + 1}. ${escapeHtml(rec.userId)}</strong>
            — ${rec.mutualCount} ortak (${rec.mutualFriends.map(escapeHtml).join(", ")})
          </div>
        `
      )
      .join("");

    let heapBlock = "";
    if (result.method === "MaxHeap" && result.heapSnapshot && result.heapSnapshot.length > 0) {
      const heapChips = result.heapSnapshot
        .map(
          (item, i) =>
            `<span class="chip">[${i}] ${escapeHtml(item.userId)}:${item.mutualCount}</span>`
        )
        .join("");
      heapBlock = `
        <div class="result-card">
          <strong>Max-Heap Dizisi (Çekim Öncesi Kök = [0])</strong>
          <div class="chip-list">${heapChips}</div>
        </div>
      `;
    }

    this.algoEl.innerHTML = `
      <div class="result-card">
        <strong>${escapeHtml(userId)} — Tanıyor Olabileceğin Kişiler</strong>
        <div class="meta-badges" style="margin-top:6px;">
          <span class="badge">${methodLabel}</span>
          <span class="badge green">Aday: ${result.totalCandidates}</span>
          <span class="badge amber">Sıralama Op: ${result.rankingOpCount}</span>
          <span class="badge">Toplam Op: ${result.opCount}</span>
        </div>
        <div style="margin-top:6px;">${listHtml}</div>
      </div>
      ${heapBlock}
    `;
  }

  renderCommunities(result) {
    const groupsHtml = result.components
      .map((comp, idx) => {
        const chips = comp.map((u) => `<span class="chip">${escapeHtml(u)}</span>`).join("");
        return `
          <div class="result-card">
            <strong>Topluluk #${idx + 1} (${comp.length} kişi)</strong>
            <div class="chip-list">${chips}</div>
          </div>
        `;
      })
      .join("");

    this.algoEl.innerHTML = `
      <div class="result-card">
        <strong>Bağlı Bileşenler (${result.method})</strong>
        <div class="meta-badges" style="margin-top:6px;">
          <span class="badge green">${result.count} Kopuk Topluluk</span>
          <span class="badge">opCount: ${result.opCount}</span>
        </div>
      </div>
      ${groupsHtml}
    `;
  }

  clearAlgoResult(message) {
    this.algoEl.innerHTML = `<p class="muted">${escapeHtml(
      message ||
        "En kısa yol, arkadaş önerisi veya topluluk analizi çalıştırdığınızda kuyruk (Queue), yığın (Heap) ve adım detayları burada görünür."
    )}</p>`;
  }
}