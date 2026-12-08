import {
  DEFAULT_SCALES,
  runScaleBenchmark,
  formatBytes
} from "../src/benchmark/benchmarkRunner.js";
import { GraphAdjacencyList } from "../src/data-structures/GraphAdjacencyList.js";
import { GraphAdjacencyMatrix } from "../src/data-structures/GraphAdjacencyMatrix.js";
import { generateSyntheticNetwork } from "../src/benchmark/networkGenerator.js";

console.log("=================================================================");
console.log(" PROJE 8: SOSYAL AG ANALIZI — OLCEK VE VERI YAPISI BENCHMARK");
console.log("=================================================================\n");

const results = [];

for (const n of DEFAULT_SCALES) {
  process.stdout.write(`Test calisiyor: N = ${n.toLocaleString("tr-TR")} kullanici... `);
  const res = runScaleBenchmark({
    userCount: n,
    avgDegree: 12,
    topK: 10,
    seed: 42,
    includeMatrix: true
  });
  results.push(res);
  console.log(`Tamamlandi (Sonuc tutarliligi: ${res.parityVerified ? "OK" : "HATA"})`);
}

console.log("\n--- TABLO 1: ZAMAN (ms) VE BELLEK — KOMSULUK LISTESI vs MATRIS ---");
console.table(
  results.map((r) => ({
    Kullanici: r.meta.userCount,
    Kenar: r.meta.edgeCount,
    "Liste Kurulum (ms)": r.list.buildMs,
    "Matris Kurulum (ms)": r.matrix.buildMs,
    "Liste BFS (ms)": r.list.bfsMs,
    "Matris BFS (ms)": r.matrix.bfsMs,
    "Liste Topluluk (ms)": r.list.compMs,
    "Matris Topluluk (ms)": r.matrix.compMs,
    "Liste Bellek": formatBytes(r.list.memoryBytes),
    "Matris Bellek": formatBytes(r.matrix.memoryBytes)
  }))
);

console.log("\n--- TABLO 2: TEMEL ISLEM SAYISI (opCount) — LISTE vs MATRIS ---");
console.table(
  results.map((r) => ({
    Kullanici: r.meta.userCount,
    "Liste BFS Op": r.list.bfsOps,
    "Matris BFS Op": r.matrix.bfsOps,
    "BFS Oran (Matris/Liste)": `${(r.matrix.bfsOps / Math.max(1, r.list.bfsOps)).toFixed(1)}x`,
    "Liste Topluluk Op": r.list.compOps,
    "Matris Topluluk Op": r.matrix.compOps,
    "Topluluk Oran": `${(r.matrix.compOps / Math.max(1, r.list.compOps)).toFixed(1)}x`
  }))
);

console.log("\n--- TABLO 3: ARKADAS ONERISI SIRALAMA — MAX-HEAP vs DIZI MERGESORT (Top-10) ---");
console.table(
  results.map((r) => ({
    Kullanici: r.meta.userCount,
    "Aday Sayisi (M)": r.ranking.totalCandidates,
    "Heap Siralama Op": r.ranking.heapRankingOps,
    "MergeSort Siralama Op": r.ranking.sortRankingOps,
    "Kazanc (Sort/Heap)": `${(r.ranking.sortRankingOps / Math.max(1, r.ranking.heapRankingOps)).toFixed(2)}x`,
    "Ciktilar Ayni mi?": r.ranking.outputsMatch ? "Evet" : "Hayir"
  }))
);

// --- NODE.JS GERCEK RAM OLCUMU (N = 10.000) ---
console.log("\n--- NODE.JS GERCEK RAM FARKI (N = 10.000, process.memoryUsage) ---");
const bigData = generateSyntheticNetwork(10000, 12, 42);

const memBeforeList = process.memoryUsage();
const realList = new GraphAdjacencyList(15000);
bigData.users.forEach((u) => realList.addUser(u));
bigData.edges.forEach(([u, v]) => realList.addFriendship(u, v));
const memAfterList = process.memoryUsage();

const memBeforeMatrix = process.memoryUsage();
const realMatrix = new GraphAdjacencyMatrix(10000);
bigData.users.forEach((u) => realMatrix.addUser(u));
bigData.edges.forEach(([u, v]) => realMatrix.addFriendship(u, v));
const memAfterMatrix = process.memoryUsage();

// Referanslarin GC tarafindan hemen temizlenmesini engellemek icin ozet kullan
const listRamDelta =
  Math.max(0, memAfterList.heapUsed - memBeforeList.heapUsed) +
  Math.max(0, memAfterList.arrayBuffers - memBeforeList.arrayBuffers);
const matrixRamDelta =
  Math.max(0, memAfterMatrix.heapUsed - memBeforeMatrix.heapUsed) +
  Math.max(0, memAfterMatrix.arrayBuffers - memBeforeMatrix.arrayBuffers);

console.table([
  {
    Yapi: "Komşuluk Listesi (Odak)",
    Kullanici: realList.getUserCount(),
    Kenar: realList.getEdgeCount(),
    "Tahmini Model": formatBytes(realList.estimateMemoryBytes()),
    "Gercek RAM Artisi (Heap+Buffer)": formatBytes(listRamDelta)
  },
  {
    Yapi: "Komşuluk Matrisi (Alternatif)",
    Kullanici: realMatrix.getUserCount(),
    Kenar: realMatrix.getEdgeCount(),
    "Tahmini Model": formatBytes(realMatrix.estimateMemoryBytes()),
    "Gercek RAM Artisi (Heap+Buffer)": formatBytes(matrixRamDelta)
  }
]);