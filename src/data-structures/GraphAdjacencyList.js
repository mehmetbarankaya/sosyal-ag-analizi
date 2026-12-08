import { HashTable } from "./HashTable.js";

/**
 * ADT: Yönsüz Graf (Sosyal Ağ)
 * Temsil: Komşuluk Listesi (HashTable<userId, Array<neighborId>>)
 * Invariant'lar:
 *  1. Simetri: v, u'nun komşu listesindeyse u da v'nin komşu listesindedir.
 *  2. Öz-döngü yok: Hiçbir kullanıcı kendisinin arkadaşı olamaz (u !== v).
 *  3. Tekil kenar: Aynı arkadaşlık bağı bir listede en fazla 1 kez yer alır.
 *  4. edgeCount, tüm komşu listelerinin toplam uzunluğunun yarısına eşittir.
 * Operasyon Maliyetleri (V: kullanıcı, E: arkadaşlık, d: derece):
 *  - addUser: Ortalama O(1)
 *  - removeUser: O(d_u * d_ort) — bağlı tüm komşulardan temizlik yapar
 *  - addFriendship / removeFriendship / hasEdge: O(d)
 *  - getNeighbors: O(d)
 *  - Bellek: O(V + E)
 */
export class GraphAdjacencyList {
  constructor(initialCapacity = 17) {
    this.adjList = new HashTable(initialCapacity);
    this.edgeCount = 0;
    this.opCount = 0;
  }

  addUser(userId) {
    if (this.adjList.has(userId)) {
      return false;
    }
    this.adjList.set(userId, []);
    this.opCount++;
    return true;
  }

  removeUser(userId) {
    const neighbors = this.adjList.get(userId);
    if (!neighbors) {
      return false;
    }

    // Simetri invariant'ını korumak için kullanıcının tüm arkadaşlarından bağı sil
    for (let i = 0; i < neighbors.length; i++) {
      const neighborId = neighbors[i];
      const neighborList = this.adjList.get(neighborId);
      if (neighborList) {
        for (let j = 0; j < neighborList.length; j++) {
          this.opCount++;
          if (neighborList[j] === userId) {
            neighborList.splice(j, 1);
            this.edgeCount--;
            break;
          }
        }
      }
    }

    this.adjList.delete(userId);
    this.opCount++;
    return true;
  }

  hasUser(userId) {
    return this.adjList.has(userId);
  }

  hasEdge(u, v) {
    const listU = this.adjList.get(u);
    if (!listU) return false;

    for (let i = 0; i < listU.length; i++) {
      this.opCount++;
      if (listU[i] === v) return true;
    }
    return false;
  }

  addFriendship(u, v) {
    if (u === v) return false; // Öz-döngü engeli
    const listU = this.adjList.get(u);
    const listV = this.adjList.get(v);
    if (!listU || !listV) return false;

    // Tekil kenar kontrolü
    for (let i = 0; i < listU.length; i++) {
      this.opCount++;
      if (listU[i] === v) return false;
    }

    listU.push(v);
    listV.push(u);
    this.edgeCount++;
    this.opCount += 2;
    return true;
  }

  removeFriendship(u, v) {
    const listU = this.adjList.get(u);
    const listV = this.adjList.get(v);
    if (!listU || !listV) return false;

    let removedFromU = false;
    for (let i = 0; i < listU.length; i++) {
      this.opCount++;
      if (listU[i] === v) {
        listU.splice(i, 1);
        removedFromU = true;
        break;
      }
    }

    if (!removedFromU) return false;

    for (let i = 0; i < listV.length; i++) {
      this.opCount++;
      if (listV[i] === u) {
        listV.splice(i, 1);
        break;
      }
    }

    this.edgeCount--;
    return true;
  }

  getNeighbors(userId) {
    const list = this.adjList.get(userId);
    if (!list) return [];

    // Kopya döndürerek dışarıdan komşuluk listesinin bozulmasını engelle
    const copy = [];
    for (let i = 0; i < list.length; i++) {
      this.opCount++;
      copy.push(list[i]);
    }
    return copy;
  }

  getAllUsers() {
    return this.adjList.keys();
  }

  getUserCount() {
    return this.adjList.size;
  }

  getEdgeCount() {
    return this.edgeCount;
  }

  resetOpCount() {
    this.opCount = 0;
    this.adjList.resetOpCount();
  }

  getOpCount() {
    return this.opCount + this.adjList.opCount;
  }

  /**
   * Yapısal bellek tahmini (byte):
   * - Hash tablosu kovaları + düğüm kayıtları + 2*E komşu referansı (64-bit referans ~8 byte)
   */
  estimateMemoryBytes() {
    const htStats = this.adjList.getStats();
    const bucketOverhead = htStats.capacity * 32;
    const nodeOverhead = this.getUserCount() * 64;
    const edgeRefs = this.edgeCount * 2 * 8;
    return bucketOverhead + nodeOverhead + edgeRefs;
  }

  // Arayüzdeki State Inspector paneli için anlık durum özeti
  getStateSnapshot() {
    const entries = {};
    for (const [user, neighbors] of this.adjList.entries()) {
      entries[user] = [...neighbors];
    }
    return {
      type: "Komşuluk Listesi (HashTable + Array)",
      userCount: this.getUserCount(),
      edgeCount: this.edgeCount,
      hashStats: this.adjList.getStats(),
      estimatedBytes: this.estimateMemoryBytes(),
      adjacency: entries
    };
  }
}