/**
 * ADT: Hash Tablosu (Anahtar -> Değer eşlemesi)
 * Temsil: Ayrı Zincirleme (Separate Chaining) — Kova dizisi (Array of Buckets)
 * Invariant'lar:
 *  1. Her anahtar tablo genelinde en fazla 1 kez bulunur.
 *  2. size, tüm kovalardaki toplam [key, value] çifti sayısına eşittir.
 *  3. Yük faktörü (size / capacity) <= 0.75 sınırını aştığında tablo büyütülür (rehash).
 * Operasyon Maliyetleri:
 *  - set / get / has / delete: Ortalama O(1), En kötü O(n)
 *  - Bellek: O(n + capacity)
 */
export class HashTable {
  constructor(initialCapacity = 17) {
    this.capacity = initialCapacity;
    this.buckets = Array.from({ length: this.capacity }, () => []);
    this.size = 0;
    this.collisions = 0;
    this.opCount = 0; // Benchmark için temel işlem sayacı
  }

  /**
   * DJB2 tabanlı hash fonksiyonu (String ve sayısal anahtarları destekler)
   */
  _hash(key) {
    const str = String(key);
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0;
    }
    this.opCount++;
    return hash % this.capacity;
  }

  /**
   * Yük faktörü 0.75'i aştığında kapasiteyi artırır ve elemanları yeniden dağıtır.
   */
  _rehash() {
    const oldBuckets = this.buckets;
    this.capacity = this.capacity * 2 + 1; // Tek sayı/asal yakınlığı çakışmayı azaltır
    this.buckets = Array.from({ length: this.capacity }, () => []);
    this.collisions = 0;

    for (const bucket of oldBuckets) {
      for (const [key, value] of bucket) {
        const index = this._hash(key);
        if (this.buckets[index].length > 0) {
          this.collisions++;
        }
        this.buckets[index].push([key, value]);
        this.opCount++;
      }
    }
  }

  set(key, value) {
    if ((this.size + 1) / this.capacity > 0.75) {
      this._rehash();
    }

    const index = this._hash(key);
    const bucket = this.buckets[index];

    for (let i = 0; i < bucket.length; i++) {
      this.opCount++;
      if (bucket[i][0] === key) {
        bucket[i][1] = value; // Mevcut anahtarı güncelle
        return;
      }
    }

    if (bucket.length > 0) {
      this.collisions++;
    }
    bucket.push([key, value]);
    this.size++;
    this.opCount++;
  }

  get(key) {
    const index = this._hash(key);
    const bucket = this.buckets[index];

    for (let i = 0; i < bucket.length; i++) {
      this.opCount++;
      if (bucket[i][0] === key) {
        return bucket[i][1];
      }
    }
    return undefined;
  }

  has(key) {
    return this.get(key) !== undefined;
  }

  delete(key) {
    const index = this._hash(key);
    const bucket = this.buckets[index];

    for (let i = 0; i < bucket.length; i++) {
      this.opCount++;
      if (bucket[i][0] === key) {
        bucket.splice(i, 1);
        this.size--;
        return true;
      }
    }
    return false;
  }

  keys() {
    const result = [];
    for (const bucket of this.buckets) {
      for (const [key] of bucket) {
        result.push(key);
      }
    }
    return result;
  }

  entries() {
    const result = [];
    for (const bucket of this.buckets) {
      for (const pair of bucket) {
        result.push(pair);
      }
    }
    return result;
  }

  clear() {
    this.buckets = Array.from({ length: this.capacity }, () => []);
    this.size = 0;
    this.collisions = 0;
  }

  resetOpCount() {
    this.opCount = 0;
  }

  // Arayüzdeki durum inceleyici (State Inspector) için özet bilgi
  getStats() {
    return {
      size: this.size,
      capacity: this.capacity,
      loadFactor: Number((this.size / this.capacity).toFixed(2)),
      collisions: this.collisions,
      opCount: this.opCount
    };
  }
}