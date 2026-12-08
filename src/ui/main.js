import { GraphAdjacencyList } from "../data-structures/GraphAdjacencyList.js";
import { GraphAdjacencyMatrix } from "../data-structures/GraphAdjacencyMatrix.js";
import {
  findShortestPathBFS,
  findConnectedComponents
} from "../algorithms/traversals.js";
import {
  recommendFriendsHeap,
  recommendFriendsSort
} from "../algorithms/recommendations.js";
import { generateSyntheticNetwork } from "../benchmark/networkGenerator.js";
import { formatBytes } from "../benchmark/benchmarkRunner.js";
import { CanvasRenderer } from "./canvasRenderer.js";
import { StateInspector } from "./stateInspector.js";
import { BenchmarkView } from "./benchmarkView.js";

// --- UYGULAMA DURUMU ---
let activeGraphType = "list";
let graph = new GraphAdjacencyList();
let lastOpCount = 0;

// --- BİLEŞENLER ---
const canvasEl = document.getElementById("graphCanvas");
const renderer = new CanvasRenderer(canvasEl);
const inspector = new StateInspector();
const benchmarkView = new BenchmarkView();

// --- DOM REFERANSLARI ---
const graphTypeSelect = document.getElementById("graphTypeSelect");
const newUserInput = document.getElementById("newUserInput");
const removeUserSelect = document.getElementById("removeUserSelect");
const edgeUserA = document.getElementById("edgeUserA");
const edgeUserB = document.getElementById("edgeUserB");
const pathStartSelect = document.getElementById("pathStartSelect");
const pathTargetSelect = document.getElementById("pathTargetSelect");
const recUserSelect = document.getElementById("recUserSelect");
const recTopKInput = document.getElementById("recTopKInput");
const recMethodSelect = document.getElementById("recMethodSelect");
const compMethodSelect = document.getElementById("compMethodSelect");

const statUsers = document.getElementById("statUsers");
const statEdges = document.getElementById("statEdges");
const statMemory = document.getElementById("statMemory");
const statOps = document.getElementById("statOps");
const statusBar = document.getElementById("canvasStatusBar");

// --- YARDIMCI FONKSİYONLAR ---
function createGraphInstance(type) {
  return type === "matrix" ? new GraphAdjacencyMatrix(16) : new GraphAdjacencyList(17);
}

function setStatus(message) {
  statusBar.textContent = message;
}

function populateSelect(selectEl, users, preferredValue = null) {
  const prev = preferredValue ?? selectEl.value;
  selectEl.innerHTML = users
    .map((u) => `<option value="${u}">${u}</option>`)
    .join("");

  if (prev && users.includes(prev)) {
    selectEl.value = prev;
  }
}

function syncDropdowns(defaults = {}) {
  const users = graph.getAllUsers().sort((a, b) => a.localeCompare(b, "tr"));
  populateSelect(removeUserSelect, users, defaults.remove);
  populateSelect(edgeUserA, users, defaults.edgeA ?? users[0]);
  populateSelect(edgeUserB, users, defaults.edgeB ?? users[1] ?? users[0]);
  populateSelect(pathStartSelect, users, defaults.pathStart ?? users[0]);
  populateSelect(
    pathTargetSelect,
    users,
    defaults.pathTarget ?? users[Math.min(5, users.length - 1)]
  );
  populateSelect(recUserSelect, users, defaults.recUser ?? users[0]);
}

function updateUI({ resetLayout = false } = {}) {
  // İstatistikleri Canvas ve Inspector okumalarından ÖNCE yakala
  const userCount = graph.getUserCount();
  const edgeCount = graph.getEdgeCount();
  const memBytes = graph.estimateMemoryBytes();

  statUsers.textContent = String(userCount);
  statEdges.textContent = String(edgeCount);
  statMemory.textContent = formatBytes(memBytes);
  statOps.textContent = String(lastOpCount);

  if (resetLayout) {
    renderer.syncLayout(graph.getAllUsers(), true);
  }

  renderer.render(graph);
  inspector.renderGraphState(graph);
}

/**
 * 3 kopuk topluluk içeren öğretici başlangıç ağı (14 kişi)
 */
function loadDefaultDemoNetwork() {
  graph = createGraphInstance(activeGraphType);
  graph.resetOpCount();

  const demoUsers = [
    "Ali", "Ayşe", "Can", "Ece", "Mert", "Zeynep", "Emre", "Defne", "Kaan", // Ana topluluk (9)
    "Burak", "Selin", "Ozan",                                                // Topluluk 2 (3)
    "Arda", "Nisa"                                                           // Topluluk 3 (2)
  ];

  const demoEdges = [
    ["Ali", "Ayşe"], ["Ali", "Can"], ["Ali", "Emre"],
    ["Ayşe", "Ece"], ["Ayşe", "Defne"],
    ["Can", "Ece"], ["Can", "Mert"],
    ["Emre", "Ece"], ["Emre", "Mert"],
    ["Ece", "Zeynep"], ["Mert", "Zeynep"],
    ["Defne", "Kaan"], ["Zeynep", "Kaan"],
    ["Burak", "Selin"], ["Selin", "Ozan"], ["Burak", "Ozan"],
    ["Arda", "Nisa"]
  ];

  demoUsers.forEach((u) => graph.addUser(u));
  demoEdges.forEach(([u, v]) => graph.addFriendship(u, v));

  lastOpCount = graph.getOpCount();
  renderer.clearHighlight();
  inspector.clearAlgoResult();
  syncDropdowns({
    edgeA: "Ali",
    edgeB: "Zeynep",
    pathStart: "Ali",
    pathTarget: "Kaan",
    recUser: "Ali"
  });
  updateUI({ resetLayout: true });
  setStatus("Örnek sosyal ağ yüklendi (14 kullanıcı, 3 kopuk topluluk). Ali → Kaan en kısa yolunu veya Ali için arkadaş önerilerini deneyebilirsiniz.");
}

function loadRandomDemoNetwork() {
  const seed = Math.floor(Math.random() * 100000);
  const data = generateSyntheticNetwork(16, 3, seed);

  graph = createGraphInstance(activeGraphType);
  graph.resetOpCount();
  data.users.forEach((u) => graph.addUser(u));
  data.edges.forEach(([u, v]) => graph.addFriendship(u, v));

  lastOpCount = graph.getOpCount();
  renderer.clearHighlight();
  inspector.clearAlgoResult();
  syncDropdowns({
    pathStart: data.meta.startUser,
    pathTarget: data.meta.targetUser,
    recUser: data.meta.hubUser
  });
  updateUI({ resetLayout: true });
  setStatus(`Rastgele ağ oluşturuldu (${data.meta.userCount} kullanıcı, ${data.meta.edgeCount} arkadaşlık, seed=${seed}).`);
}

function switchGraphStructure(newType) {
  if (newType === activeGraphType) return;

  // Mevcut düğüm ve kenarları kopyala
  const users = graph.getAllUsers();
  const edges = [];
  const seen = new Set();

  for (const u of users) {
    for (const v of graph.getNeighbors(u)) {
      const key = u < v ? `${u}|${v}` : `${v}|${u}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([u, v]);
      }
    }
  }

  activeGraphType = newType;
  graph = createGraphInstance(activeGraphType);
  graph.resetOpCount();

  users.forEach((u) => graph.addUser(u));
  edges.forEach(([u, v]) => graph.addFriendship(u, v));

  lastOpCount = graph.getOpCount();
  updateUI({ resetLayout: false });
  setStatus(
    `Aktif veri yapısı değiştirildi: ${
      activeGraphType === "list" ? "Komşuluk Listesi (HashTable)" : "Komşuluk Matrisi (Uint8Array)"
    }. Mevcut ağ birebir aktarıldı.`
  );
}

// --- SEKME GEÇİŞLERİ ---
const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle("active", b === btn));
    tabPanels.forEach((p) => p.classList.toggle("active", p.id === `tab-${target}`));

    if (target === "simulation") {
      window.dispatchEvent(new Event("resize"));
    } else if (target === "benchmark") {
      benchmarkView.redrawCharts();
    }
  });
});

// --- KONTROL OLAYLARI ---
graphTypeSelect.addEventListener("change", (e) => {
  switchGraphStructure(e.target.value);
});

document.getElementById("btnResetDemo").addEventListener("click", loadDefaultDemoNetwork);
document.getElementById("btnRandomDemo").addEventListener("click", loadRandomDemoNetwork);

function handleAddUser() {
  const name = newUserInput.value.trim();
  if (!name) {
    setStatus("Lütfen geçerli bir kullanıcı adı girin.");
    return;
  }

  graph.resetOpCount();
  const added = graph.addUser(name);
  lastOpCount = graph.getOpCount();

  if (!added) {
    setStatus(`"${name}" isimli kullanıcı zaten ağda mevcut.`);
    return;
  }

  newUserInput.value = "";
  renderer.clearHighlight();
  syncDropdowns({ remove: name, edgeA: name });
  updateUI({ resetLayout: false });
  setStatus(`"${name}" ağa eklendi (opCount: ${lastOpCount}).`);
}

document.getElementById("btnAddUser").addEventListener("click", handleAddUser);
newUserInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleAddUser();
});

document.getElementById("btnRemoveUser").addEventListener("click", () => {
  const user = removeUserSelect.value;
  if (!user) return;

  graph.resetOpCount();
  const removed = graph.removeUser(user);
  lastOpCount = graph.getOpCount();

  if (!removed) {
    setStatus(`"${user}" silinemedi.`);
    return;
  }

  renderer.clearHighlight();
  inspector.clearAlgoResult();
  syncDropdowns();
  updateUI({ resetLayout: false });
  setStatus(`"${user}" ve tüm arkadaşlık bağları ağdan kaldırıldı (opCount: ${lastOpCount}).`);
});

document.getElementById("btnAddEdge").addEventListener("click", () => {
  const u = edgeUserA.value;
  const v = edgeUserB.value;
  if (!u || !v) return;

  if (u === v) {
    setStatus("Öz-döngü kuralı (invariant): Bir kullanıcı kendisinin arkadaşı olamaz.");
    return;
  }

  graph.resetOpCount();
  const added = graph.addFriendship(u, v);
  lastOpCount = graph.getOpCount();

  if (!added) {
    setStatus(`${u} ile ${v} zaten arkadaş.`);
    return;
  }

  renderer.clearHighlight();
  updateUI({ resetLayout: false });
  setStatus(`${u} ↔ ${v} arkadaşlık bağı eklendi (opCount: ${lastOpCount}).`);
});

document.getElementById("btnRemoveEdge").addEventListener("click", () => {
  const u = edgeUserA.value;
  const v = edgeUserB.value;
  if (!u || !v) return;

  graph.resetOpCount();
  const removed = graph.removeFriendship(u, v);
  lastOpCount = graph.getOpCount();

  if (!removed) {
    setStatus(`${u} ile ${v} arasında mevcut bir arkadaşlık bağı yok.`);
    return;
  }

  renderer.clearHighlight();
  updateUI({ resetLayout: false });
  setStatus(`${u} ↔ ${v} arkadaşlık bağı kaldırıldı (opCount: ${lastOpCount}).`);
});

document.getElementById("btnFindPath").addEventListener("click", () => {
  const start = pathStartSelect.value;
  const target = pathTargetSelect.value;
  if (!start || !target) return;

  graph.resetOpCount();
  const res = findShortestPathBFS(graph, start, target, true);
  lastOpCount = res.opCount;

  if (res.found) {
    renderer.highlightShortestPath(res.path);
    setStatus(`En kısa zincir bulundu: ${res.path.join(" → ")} (${res.distance} adım, opCount: ${res.opCount}).`);
  } else {
    renderer.clearHighlight();
    setStatus(`${start} ile ${target} arasında bağlantı zinciri yok (kopuk topluluklar).`);
  }

  inspector.renderShortestPath(res, start, target);
  updateUI({ resetLayout: false });
});

document.getElementById("btnFindRecs").addEventListener("click", () => {
  const user = recUserSelect.value;
  const topK = Math.max(1, Math.min(10, Number(recTopKInput.value) || 5));
  const method = recMethodSelect.value;
  if (!user) return;

  graph.resetOpCount();
  const res =
    method === "sort"
      ? recommendFriendsSort(graph, user, topK)
      : recommendFriendsHeap(graph, user, topK);

  lastOpCount = res.opCount;

  renderer.highlightRecommendations(user, res.recommendations);
  inspector.renderRecommendations(res, user);
  updateUI({ resetLayout: false });

  setStatus(
    res.recommendations.length > 0
      ? `${user} için ${res.recommendations.length} arkadaş önerisi bulundu (${res.method}, Sıralama Op: ${res.rankingOpCount}).`
      : `${user} için ortak arkadaşlı yeni öneri bulunamadı.`
  );
});

document.getElementById("btnFindCommunities").addEventListener("click", () => {
  const method = compMethodSelect.value;
  graph.resetOpCount();
  const res = findConnectedComponents(graph, method);
  lastOpCount = res.opCount;

  renderer.highlightCommunities(res.components);
  inspector.renderCommunities(res);
  updateUI({ resetLayout: false });

  setStatus(`${method} ile ${res.count} kopuk topluluk tespit edildi (opCount: ${res.opCount}).`);
});

document.getElementById("btnClearHighlight").addEventListener("click", () => {
  renderer.clearHighlight();
  inspector.clearAlgoResult();
  updateUI({ resetLayout: false });
  setStatus("Görsel vurgular temizlendi.");
});

// --- BAŞLANGIÇ ---
loadDefaultDemoNetwork();