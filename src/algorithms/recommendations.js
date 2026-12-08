import { HashTable } from "../data-structures/HashTable.js";
import { MaxHeap } from "../data-structures/MaxHeap.js";

/**
 * İki adayı ortak arkadaş sayısına göre karşılaştırır.
 * Pozitif değer => 'a' daha yüksek önceliklidir (daha önce önerilir).
 */
function compareCandidates(a, b) {
  if (a.mutualCount !== b.mutualCount) {
    return a.mutualCount - b.mutualCount;
  }
  // Eşitlik durumunda alfabetik sıra (deterministik çıktı için)
  if (a.userId < b.userId) return 1;
  if (a.userId > b.userId) return -1;
  return 0;
}

/**
 * Ortak Aday Keşif Aşaması (2 adımlı komşuluk taraması):
 * Kullanıcının arkadaşlarının arkadaşlarını tarar; kullanıcının kendisi ve
 * mevcut arkadaşları dışındaki herkesin ortak arkadaş sayısını HashTable'da toplar.
 */
function collectCandidates(graph, userId) {
  const startGraphOps = graph.getOpCount();
  const directFriendsList = graph.getNeighbors(userId);
  const directFriendsSet = new HashTable(Math.max(17, directFriendsList.length * 2 + 1));

  for (let i = 0; i < directFriendsList.length; i++) {
    directFriendsSet.set(directFriendsList[i], true);
  }

  const candidateMap = new HashTable(Math.max(17, directFriendsList.length * 4 + 1));
  let discoveryOps = 0;

  for (let i = 0; i < directFriendsList.length; i++) {
    const friendId = directFriendsList[i];
    const friendsOfFriend = graph.getNeighbors(friendId);

    for (let j = 0; j < friendsOfFriend.length; j++) {
      const candidateId = friendsOfFriend[j];
      discoveryOps++;

      if (candidateId === userId || directFriendsSet.has(candidateId)) {
        continue;
      }

      const existing = candidateMap.get(candidateId);
      if (existing) {
        existing.mutualCount++;
        existing.mutualFriends.push(friendId);
      } else {
        candidateMap.set(candidateId, {
          userId: candidateId,
          mutualCount: 1,
          mutualFriends: [friendId]
        });
      }
    }
  }

  const candidates = candidateMap.entries().map(([, data]) => data);
  const graphOps = graph.getOpCount() - startGraphOps;
  const totalDiscoveryOps = graphOps + directFriendsSet.opCount + candidateMap.opCount + discoveryOps;

  return { candidates, discoveryOpCount: totalDiscoveryOps };
}

/**
 * Odak Yöntem: Max-Heap ile İlk K Arkadaş Önerisi
 * Sıralama Maliyeti: M aday için ortalama O(M + K log M), en kötü O(M log M)
 */
export function recommendFriendsHeap(graph, userId, topK = 5) {
  if (!graph.hasUser(userId)) {
    return {
      method: "MaxHeap",
      recommendations: [],
      totalCandidates: 0,
      heapSnapshot: [],
      discoveryOpCount: 0,
      rankingOpCount: 0,
      opCount: 0
    };
  }

  const { candidates, discoveryOpCount } = collectCandidates(graph, userId);
  const heap = new MaxHeap(compareCandidates);

  for (let i = 0; i < candidates.length; i++) {
    heap.insert(candidates[i]);
  }

  // Arayüzdeki State Inspector'da Heap'in çekim öncesi halini göstermek için anlık kopya
  const heapSnapshot = heap.toArray().slice(0, 15);

  const recommendations = [];
  const limit = Math.min(topK, heap.size());
  for (let i = 0; i < limit; i++) {
    recommendations.push(heap.extractMax());
  }

  const rankingOpCount = heap.opCount;

  return {
    method: "MaxHeap",
    recommendations,
    totalCandidates: candidates.length,
    heapSnapshot,
    discoveryOpCount,
    rankingOpCount,
    opCount: discoveryOpCount + rankingOpCount
  };
}

/**
 * Sayaçlı MergeSort (Alternatif Yöntem için):
 * Tüm M adayı kesin O(M log M) maliyetle sıralar ve karşılaştırma/yazma sayısını ölçer.
 */
function mergeSortInstrumented(arr, counter) {
  if (arr.length <= 1) return arr;

  const mid = Math.floor(arr.length / 2);
  const left = mergeSortInstrumented(arr.slice(0, mid), counter);
  const right = mergeSortInstrumented(arr.slice(mid), counter);

  const merged = [];
  let i = 0;
  let j = 0;

  while (i < left.length && j < right.length) {
    counter.ops++; // Karşılaştırma
    if (compareCandidates(left[i], right[j]) >= 0) {
      merged.push(left[i++]);
    } else {
      merged.push(right[j++]);
    }
    counter.ops++; // Yazma
  }

  while (i < left.length) {
    merged.push(left[i++]);
    counter.ops++;
  }

  while (j < right.length) {
    merged.push(right[j++]);
    counter.ops++;
  }

  return merged;
}

/**
 * Alternatif Yöntem: Düz Dizi + Tam Sıralama (MergeSort) ile İlk K Arkadaş Önerisi
 * Sıralama Maliyeti: Tüm adaylar sıralandığı için her durumda O(M log M)
 */
export function recommendFriendsSort(graph, userId, topK = 5) {
  if (!graph.hasUser(userId)) {
    return {
      method: "ArrayMergeSort",
      recommendations: [],
      totalCandidates: 0,
      discoveryOpCount: 0,
      rankingOpCount: 0,
      opCount: 0
    };
  }

  const { candidates, discoveryOpCount } = collectCandidates(graph, userId);
  const counter = { ops: 0 };
  const sorted = mergeSortInstrumented(candidates, counter);
  const recommendations = sorted.slice(0, topK);

  return {
    method: "ArrayMergeSort",
    recommendations,
    totalCandidates: candidates.length,
    discoveryOpCount,
    rankingOpCount: counter.ops,
    opCount: discoveryOpCount + counter.ops
  };
}