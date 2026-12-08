import { HashTable } from "./HashTable.js";

/**
 * ADT: Yönsüz Graf (Sosyal Ağ) — Alternatif Temsil
 * Temsil: Komşuluk Matrisi (Uint8Array(capacity * capacity) + HashTable indeks eşlemesi)
 * Invariant'lar:
 *  1. Simetri: matrix[i * cap + j] === matrix[j * cap + i]
 *  2. Öz-döngü yok: Köşegen elemanları matrix[i * cap + i] her zaman 0'dır.
 *  3. Değer alanı: Her hücre yalnızca 0 (bağ yok) veya 1 (arkadaş) değerini alır.
 *  4. Silinen kullanıcının satır ve sütunu sıfırlanır, indeksi freeIndices listesine eklenir.
 * Operasyon Maliyetleri (V: kullanıcı sayısı):
 *  - addUser: Amortize O(1), kapasite aşımında O(V^2) yeniden boyutlandırma
 *  - removeUser: O(V)
 *  - addFriendship / removeFriendship / hasEdge: O(1)
 *  - getNeighbors: O(V) — satırın tamamı taranır
 *  - Bellek: O(V^2)
 */
export class GraphAdjacencyMatrix {
  constructor(initialCapacity = 16) {
    this.capacity = Math.max(4, initialCapacity);
    this.matrix = new Uint8Array(this.capacity * this.capacity);
    this.idToIndex = new HashTable(Math.max(17, initialCapacity * 2 + 1));
    this.indexToId = [];
    this.freeIndices = [];
    this.nextIndex = 0;
    this.userCount = 0;
    this.edgeCount = 0;
    this.opCount = 0;
  }

  _resize(newCapacity) {
    const oldCapacity = this.capacity;
    const oldMatrix = this.matrix;
    const newMatrix = new Uint8Array(newCapacity * newCapacity);

    for (let i = 0; i < this.nextIndex; i++) {
      const oldOffset = i * oldCapacity;
      const newOffset = i * newCapacity;
      for (let j = 0; j < this.nextIndex; j++) {
        newMatrix[newOffset + j] = oldMatrix[oldOffset + j];
        this.opCount++;
      }
    }

    this.matrix = newMatrix;
    this.capacity = newCapacity;
  }

  addUser(userId) {
    if (this.idToIndex.has(userId)) {
      return false;
    }

    let idx;
    if (this.freeIndices.length > 0) {
      idx = this.freeIndices.pop();
    } else {
      if (this.nextIndex >= this.capacity) {
        this._resize(this.capacity * 2);
      }
      idx = this.nextIndex++;
    }

    this.idToIndex.set(userId, idx);
    this.indexToId[idx] = userId;
    this.userCount++;
    this.opCount++;
    return true;
  }

  removeUser(userId) {
    const idx = this.idToIndex.get(userId);
    if (idx === undefined) {
      return false;
    }

    const rowOffset = idx * this.capacity;
    for (let j = 0; j < this.nextIndex; j++) {
      this.opCount++;
      if (this.matrix[rowOffset + j] === 1) {
        this.matrix[rowOffset + j] = 0;
        this.matrix[j * this.capacity + idx] = 0;
        this.edgeCount--;
      }
    }

    this.idToIndex.delete(userId);
    this.indexToId[idx] = null;
    this.freeIndices.push(idx);
    this.userCount--;
    return true;
  }

  hasUser(userId) {
    return this.idToIndex.has(userId);
  }

  hasEdge(u, v) {
    const i = this.idToIndex.get(u);
    const j = this.idToIndex.get(v);
    if (i === undefined || j === undefined) return false;

    this.opCount++;
    return this.matrix[i * this.capacity + j] === 1;
  }

  addFriendship(u, v) {
    if (u === v) return false;
    const i = this.idToIndex.get(u);
    const j = this.idToIndex.get(v);
    if (i === undefined || j === undefined) return false;

    const posUV = i * this.capacity + j;
    this.opCount++;
    if (this.matrix[posUV] === 1) return false;

    this.matrix[posUV] = 1;
    this.matrix[j * this.capacity + i] = 1;
    this.edgeCount++;
    this.opCount += 2;
    return true;
  }

  removeFriendship(u, v) {
    const i = this.idToIndex.get(u);
    const j = this.idToIndex.get(v);
    if (i === undefined || j === undefined) return false;

    const posUV = i * this.capacity + j;
    this.opCount++;
    if (this.matrix[posUV] === 0) return false;

    this.matrix[posUV] = 0;
    this.matrix[j * this.capacity + i] = 0;
    this.edgeCount--;
    this.opCount += 2;
    return true;
  }

  getNeighbors(userId) {
    const i = this.idToIndex.get(userId);
    if (i === undefined) return [];

    const neighbors = [];
    const rowOffset = i * this.capacity;
    // Matrisin temel dezavantajı: Sadece 2 arkadaş olsa bile tüm satır taranır -> O(V)
    for (let j = 0; j < this.nextIndex; j++) {
      this.opCount++;
      if (this.matrix[rowOffset + j] === 1 && this.indexToId[j] !== null) {
        neighbors.push(this.indexToId[j]);
      }
    }
    return neighbors;
  }

  getAllUsers() {
    const users = [];
    for (let i = 0; i < this.nextIndex; i++) {
      if (this.indexToId[i] !== null) {
        users.push(this.indexToId[i]);
      }
    }
    return users;
  }

  getUserCount() {
    return this.userCount;
  }

  getEdgeCount() {
    return this.edgeCount;
  }

  resetOpCount() {
    this.opCount = 0;
    this.idToIndex.resetOpCount();
  }

  getOpCount() {
    return this.opCount + this.idToIndex.opCount;
  }

  /**
   * Yapısal bellek tahmini (byte):
   * - Uint8Array(capacity * capacity) kesin byte boyutu + indeks eşleme tablosu
   */
  estimateMemoryBytes() {
    const matrixBytes = this.matrix.byteLength;
    const indexMapBytes = this.idToIndex.getStats().capacity * 32 + this.nextIndex * 16;
    return matrixBytes + indexMapBytes;
  }

  // Arayüzdeki State Inspector paneli için anlık durum özeti (küçük ağlarda matris önizlemesi)
  getStateSnapshot() {
    const activeUsers = this.getAllUsers();
    let previewMatrix = null;

    if (activeUsers.length <= 20) {
      previewMatrix = activeUsers.map((u) =>
        activeUsers.map((v) => (this.hasEdge(u, v) ? 1 : 0))
      );
    }

    return {
      type: "Komşuluk Matrisi (Uint8Array)",
      userCount: this.userCount,
      edgeCount: this.edgeCount,
      capacity: this.capacity,
      estimatedBytes: this.estimateMemoryBytes(),
      users: activeUsers,
      matrixPreview: previewMatrix
    };
  }
}