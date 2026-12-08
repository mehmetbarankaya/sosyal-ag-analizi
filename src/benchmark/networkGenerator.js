/**
 * Deterministik (Seed'li) Rastgele Sayı Üreteci — Mulberry32
 * Aynı seed ile her çalıştırmada birebir aynı sosyal ağ üretilir;
 * böylece Liste ve Matris adil biçimde aynı veri setiyle test edilir.
 */
function createSeededRandom(seed = 42) {
  let state = seed >>> 0;
  return function nextRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sentetik Sosyal Ağ Üreteci
 * @param {number} userCount - Toplam kullanıcı sayısı (örn. 100, 1000, 5000, 10000)
 * @param {number} avgDegree - Kullanıcı başına hedeflenen ortalama arkadaş sayısı (örn. 12)
 * @param {number} seed - Tekrarlanabilirlik tohumu
 */
export function generateSyntheticNetwork(userCount, avgDegree = 12, seed = 42) {
  const rand = createSeededRandom(seed);
  const users = Array.from({ length: userCount }, (_, i) => `U${i}`);
  const edges = [];
  const edgeKeys = new Set();

  const tryAddEdge = (i, j) => {
    if (i === j) return false;
    const a = i < j ? i : j;
    const b = i < j ? j : i;
    const key = `${a}|${b}`;
    if (edgeKeys.has(key)) return false;

    edgeKeys.add(key);
    edges.push([users[a], users[b]]);
    return true;
  };

  // Ağda en az 3 ayrı kopuk topluluk oluşması için kullanıcıları böl
  const isolatedCount = userCount >= 30 ? Math.max(6, Math.floor(userCount * 0.05)) : 0;
  const mainCount = userCount - isolatedCount;
  const cluster2Size = Math.floor(isolatedCount / 2);
  const cluster2Start = mainCount;
  const cluster3Start = mainCount + cluster2Size;

  // 1. Ana toplulukta bağlantıyı garanti eden iskelet (rastgele ağaç)
  for (let i = 1; i < mainCount; i++) {
    const parent = Math.floor(rand() * i);
    tryAddEdge(i, parent);
  }

  // 2. Küçük kopuk topluluk 1 ve 2 için iç bağlantılar
  for (let i = cluster2Start + 1; i < cluster3Start; i++) {
    const parent = cluster2Start + Math.floor(rand() * (i - cluster2Start));
    tryAddEdge(i, parent);
  }
  for (let i = cluster3Start + 1; i < userCount; i++) {
    const parent = cluster3Start + Math.floor(rand() * (i - cluster3Start));
    tryAddEdge(i, parent);
  }

  // 3. Öneri testinde zengin aday havuzu oluşması için U0 kullanıcısına hub bağlantıları ver
  const hubTargetDegree = Math.min(
    mainCount - 1,
    Math.max(avgDegree * 2, Math.floor(Math.sqrt(userCount)))
  );
  let hubAdded = 0;
  let hubAttempts = 0;
  while (hubAdded < hubTargetDegree && hubAttempts < hubTargetDegree * 5) {
    hubAttempts++;
    const target = 1 + Math.floor(rand() * (mainCount - 1));
    if (tryAddEdge(0, target)) {
      hubAdded++;
    }
  }

  // 4. Hedef ortalama dereceye ulaşana kadar ana topluluk içinde rastgele arkadaşlıklar ekle
  const targetEdgeCount = Math.floor((userCount * avgDegree) / 2);
  let attempts = 0;
  const maxAttempts = targetEdgeCount * 10;

  while (edges.length < targetEdgeCount && attempts < maxAttempts) {
    attempts++;
    const u = Math.floor(rand() * mainCount);
    const v = Math.floor(rand() * mainCount);
    tryAddEdge(u, v);
  }

  return {
    users,
    edges,
    meta: {
      userCount,
      edgeCount: edges.length,
      avgDegreeActual: Number(((edges.length * 2) / userCount).toFixed(2)),
      startUser: users[0],
      targetUser: users[mainCount - 1],
      hubUser: users[0],
      expectedMinCommunities: isolatedCount > 0 ? 3 : 1,
      seed
    }
  };
}