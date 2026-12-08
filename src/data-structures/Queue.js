class QueueNode {
  constructor(value) {
    this.value = value;
    this.next = null;
  }
}

/**
 * ADT: Kuyruk (FIFO - İlk Giren İlk Çıkar)
 * Temsil: Tek Yönlü Bağlı Liste (head ve tail işaretçileriyle)
 * Invariant'lar:
 *  1. size === 0 ise head === null ve tail === null olur.
 *  2. size === 1 ise head === tail ve head.next === null olur.
 *  3. head her zaman en eski (ilk çıkacak), tail en yeni (son eklenen) düğümü gösterir.
 * Operasyon Maliyetleri:
 *  - enqueue / dequeue / peek / isEmpty: O(1)
 *  - Bellek: O(n)
 */
export class Queue {
  constructor() {
    this.head = null;
    this.tail = null;
    this.size = 0;
    this.opCount = 0;
  }

  enqueue(value) {
    const newNode = new QueueNode(value);
    if (this.tail === null) {
      this.head = newNode;
      this.tail = newNode;
    } else {
      this.tail.next = newNode;
      this.tail = newNode;
    }
    this.size++;
    this.opCount++;
  }

  dequeue() {
    if (this.head === null) {
      return null;
    }
    const value = this.head.value;
    this.head = this.head.next;
    if (this.head === null) {
      this.tail = null;
    }
    this.size--;
    this.opCount++;
    return value;
  }

  peek() {
    return this.head ? this.head.value : null;
  }

  isEmpty() {
    return this.size === 0;
  }

  // Arayüzde kuyruğun anlık içeriğini göstermek için
  toArray() {
    const result = [];
    let current = this.head;
    while (current !== null) {
      result.push(current.value);
      current = current.next;
    }
    return result;
  }

  clear() {
    this.head = null;
    this.tail = null;
    this.size = 0;
  }

  resetOpCount() {
    this.opCount = 0;
  }
}