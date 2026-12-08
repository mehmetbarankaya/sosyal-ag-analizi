/**
 * ADT: Öncelik Kuyruğu (Max-Heap)
 * Temsil: 0-indeksli Düz Dizi (Tam İkili Ağaç)
 *  - Ebeveyn(i) = Math.floor((i - 1) / 2)
 *  - Sol(i) = 2 * i + 1, Sağ(i) = 2 * i + 2
 * Invariant'lar:
 *  1. Tam ikili ağaç (complete binary tree) yapısı dizide boşluksuz korunur.
 *  2. Her i > 0 düğümü için compare(heap[ebeveyn(i)], heap[i]) >= 0 sağlanır.
 * Operasyon Maliyetleri:
 *  - insert / extractMax: O(log n)
 *  - peek: O(1)
 *  - Bellek: O(n)
 */
export class MaxHeap {
  constructor(compareFn = (a, b) => a - b) {
    this.heap = [];
    this.compare = compareFn;
    this.opCount = 0; // Karşılaştırma ve takas (swap) sayacı
  }

  _swap(i, j) {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
    this.opCount++;
  }

  _siftUp(index) {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      this.opCount++; // Karşılaştırma
      if (this.compare(this.heap[index], this.heap[parentIndex]) > 0) {
        this._swap(index, parentIndex);
        index = parentIndex;
      } else {
        break;
      }
    }
  }

  _siftDown(index) {
    const length = this.heap.length;
    while (true) {
      let largest = index;
      const left = 2 * index + 1;
      const right = 2 * index + 2;

      if (left < length) {
        this.opCount++;
        if (this.compare(this.heap[left], this.heap[largest]) > 0) {
          largest = left;
        }
      }

      if (right < length) {
        this.opCount++;
        if (this.compare(this.heap[right], this.heap[largest]) > 0) {
          largest = right;
        }
      }

      if (largest !== index) {
        this._swap(index, largest);
        index = largest;
      } else {
        break;
      }
    }
  }

  insert(item) {
    this.heap.push(item);
    this._siftUp(this.heap.length - 1);
  }

  extractMax() {
    if (this.heap.length === 0) return null;
    if (this.heap.length === 1) {
      this.opCount++;
      return this.heap.pop();
    }

    const max = this.heap[0];
    this.heap[0] = this.heap.pop();
    this.opCount++;
    this._siftDown(0);
    return max;
  }

  peek() {
    return this.heap.length > 0 ? this.heap[0] : null;
  }

  size() {
    return this.heap.length;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  // Arayüzde Heap dizisini görselleştirmek için kopya döndürür
  toArray() {
    return [...this.heap];
  }

  clear() {
    this.heap = [];
  }

  resetOpCount() {
    this.opCount = 0;
  }
}