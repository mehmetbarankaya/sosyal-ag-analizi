import { Queue } from "../data-structures/Queue.js";
import { HashTable } from "../data-structures/HashTable.js";

/**
 * En Kısa Bağlantı Zinciri — BFS (Genişlik Öncelikli Arama)
 * Ağırlıksız bir grafta iki kullanıcı arasındaki en az atlamalı (shortest path) zinciri bulur.
 * Maliyet:
 *  - Komşuluk Listesi ile: O(V + E)
 *  - Komşuluk Matrisi ile: O(V^2)
 *  - Bellek: O(V) (visited, parent HashTable'ları ve Queue)
 */
export function findShortestPathBFS(graph, startUser, targetUser, trackSteps = false) {
  if (!graph.hasUser(startUser) || !graph.hasUser(targetUser)) {
    return {
      found: false,
      path: [],
      distance: -1,
      visitedOrder: [],
      steps: [],
      opCount: 0
    };
  }

  if (startUser === targetUser) {
    return {
      found: true,
      path: [startUser],
      distance: 0,
      visitedOrder: [startUser],
      steps: trackSteps ? [{ current: startUser, queue: [], action: "Başlangıç ve hedef aynı." }] : [],
      opCount: 1
    };
  }

  const startGraphOps = graph.getOpCount();
  const capacityHint = Math.max(17, Math.ceil(graph.getUserCount() * 1.5));
  const visited = new HashTable(capacityHint);
  const parent = new HashTable(capacityHint);
  const queue = new Queue();

  const visitedOrder = [];
  const steps = [];
  let algoOps = 0;

  visited.set(startUser, true);
  parent.set(startUser, null);
  queue.enqueue(startUser);

  let found = false;

  while (!queue.isEmpty()) {
    const current = queue.dequeue();
    visitedOrder.push(current);
    algoOps++;

    if (trackSteps) {
      steps.push({
        current,
        queue: queue.toArray(),
        visitedCount: visited.size
      });
    }

    if (current === targetUser) {
      found = true;
      break;
    }

    const neighbors = graph.getNeighbors(current);
    for (let i = 0; i < neighbors.length; i++) {
      const next = neighbors[i];
      algoOps++;
      if (!visited.has(next)) {
        visited.set(next, true);
        parent.set(next, current);
        queue.enqueue(next);
      }
    }
  }

  // Hedefe ulaşıldıysa parent tablosundan geriye doğru yolu kur
  const path = [];
  if (found) {
    let curr = targetUser;
    while (curr !== null && curr !== undefined) {
      path.push(curr);
      curr = parent.get(curr);
      algoOps++;
    }
    path.reverse();
  }

  const graphOps = graph.getOpCount() - startGraphOps;
  const totalOps = graphOps + visited.opCount + parent.opCount + queue.opCount + algoOps;

  return {
    found,
    path,
    distance: found ? path.length - 1 : -1,
    visitedOrder,
    steps,
    opCount: totalOps
  };
}

/**
 * Birbirinden Kopuk Topluluklar (Bağlı Bileşenler / Connected Components)
 * method: "BFS" (Kuyruk) veya "DFS" (Açık Yığın — 10.000 düğümde Stack Overflow riskini önler)
 * Maliyet:
 *  - Komşuluk Listesi ile: O(V + E)
 *  - Komşuluk Matrisi ile: O(V^2)
 */
export function findConnectedComponents(graph, method = "BFS") {
  const startGraphOps = graph.getOpCount();
  const users = graph.getAllUsers();
  const capacityHint = Math.max(17, Math.ceil(users.length * 1.5));
  const visited = new HashTable(capacityHint);

  const components = [];
  let algoOps = 0;
  let structureOps = 0;

  for (let i = 0; i < users.length; i++) {
    const startUser = users[i];
    algoOps++;

    if (visited.has(startUser)) {
      continue;
    }

    const component = [];

    if (method === "DFS") {
      // Özyinelemesiz (İteratif) DFS: Kendi açık yığınımızı kullanıyoruz
      const stack = [startUser];
      visited.set(startUser, true);
      structureOps++;

      while (stack.length > 0) {
        const current = stack.pop();
        structureOps++;
        component.push(current);

        const neighbors = graph.getNeighbors(current);
        for (let j = 0; j < neighbors.length; j++) {
          const next = neighbors[j];
          algoOps++;
          if (!visited.has(next)) {
            visited.set(next, true);
            stack.push(next);
            structureOps++;
          }
        }
      }
    } else {
      // BFS tabanlı bileşen taraması
      const queue = new Queue();
      visited.set(startUser, true);
      queue.enqueue(startUser);

      while (!queue.isEmpty()) {
        const current = queue.dequeue();
        component.push(current);

        const neighbors = graph.getNeighbors(current);
        for (let j = 0; j < neighbors.length; j++) {
          const next = neighbors[j];
          algoOps++;
          if (!visited.has(next)) {
            visited.set(next, true);
            queue.enqueue(next);
          }
        }
      }
      structureOps += queue.opCount;
    }

    components.push(component);
  }

  // Büyük topluluklar üstte görünecek şekilde sırala
  components.sort((a, b) => b.length - a.length);

  const graphOps = graph.getOpCount() - startGraphOps;
  const totalOps = graphOps + visited.opCount + structureOps + algoOps;

  return {
    method,
    count: components.length,
    components,
    opCount: totalOps
  };
}