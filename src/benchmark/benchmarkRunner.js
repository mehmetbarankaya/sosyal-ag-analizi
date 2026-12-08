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
import { generateSyntheticNetwork } from "./networkGenerator.js";

export const DEFAULT_SCALES = [100, 1000, 5000, 10000];

function measure(fn) {
  const start = performance.now();
  const result = fn();
  const ms = performance.now() - start;
  return { result, ms };
}

function roundMs(ms) {
  return Number(ms.toFixed(3));
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Tek bir ölçek (N kullanıcı) için tüm veri yapısı ve algoritma ölçümlerini çalıştırır.
 */
export function runScaleBenchmark({
  userCount,
  avgDegree = 12,
  topK = 10,
  seed = 42,
  includeMatrix = true
}) {
  const dataset = generateSyntheticNetwork(userCount, avgDegree, seed);
  const { users, edges, meta } = dataset;

  // --- 1. ODAK YAPI: KOMŞULUK LİSTESİ ---
  const listBuild = measure(() => {
    const graph = new GraphAdjacencyList(Math.max(17, Math.ceil(userCount * 1.5)));
    for (let i = 0; i < users.length; i++) graph.addUser(users[i]);
    for (let i = 0; i < edges.length; i++) graph.addFriendship(edges[i][0], edges[i][1]);
    return graph;
  });
  const listGraph = listBuild.result;
  const listBuildOps = listGraph.getOpCount();

  listGraph.resetOpCount();
  const listBfs = measure(() =>
    findShortestPathBFS(listGraph, meta.startUser, meta.targetUser, false)
  );

  listGraph.resetOpCount();
  const listComp = measure(() => findConnectedComponents(listGraph, "DFS"));

  listGraph.resetOpCount();
  const recHeap = measure(() => recommendFriendsHeap(listGraph, meta.hubUser, topK));

  listGraph.resetOpCount();
  const recSort = measure(() => recommendFriendsSort(listGraph, meta.hubUser, topK));

  const listStats = {
    buildMs: roundMs(listBuild.ms),
    buildOps: listBuildOps,
    memoryBytes: listGraph.estimateMemoryBytes(),
    bfsMs: roundMs(listBfs.ms),
    bfsOps: listBfs.result.opCount,
    bfsDistance: listBfs.result.distance,
    compMs: roundMs(listComp.ms),
    compOps: listComp.result.opCount,
    communityCount: listComp.result.count,
    recMs: roundMs(recHeap.ms),
    recTotalOps: recHeap.result.opCount
  };

  // --- 2. ÖNERİ SIRALAMA KARŞILAŞTIRMASI (MAX-HEAP vs. DİZİ MERGESORT) ---
  const rankingComparison = {
    totalCandidates: recHeap.result.totalCandidates,
    topK,
    heapRankingMs: roundMs(recHeap.ms),
    heapRankingOps: recHeap.result.rankingOpCount,
    sortRankingMs: roundMs(recSort.ms),
    sortRankingOps: recSort.result.rankingOpCount,
    outputsMatch:
      JSON.stringify(recHeap.result.recommendations.map((r) => r.userId)) ===
      JSON.stringify(recSort.result.recommendations.map((r) => r.userId))
  };

  // --- 3. ALTERNATİF YAPI: KOMŞULUK MATRİSİ ---
  let matrixStats = null;
  let parityVerified = true;

  if (includeMatrix) {
    const matrixBuild = measure(() => {
      const graph = new GraphAdjacencyMatrix(userCount);
      for (let i = 0; i < users.length; i++) graph.addUser(users[i]);
      for (let i = 0; i < edges.length; i++) graph.addFriendship(edges[i][0], edges[i][1]);
      return graph;
    });
    const matrixGraph = matrixBuild.result;
    const matrixBuildOps = matrixGraph.getOpCount();

    matrixGraph.resetOpCount();
    const matrixBfs = measure(() =>
      findShortestPathBFS(matrixGraph, meta.startUser, meta.targetUser, false)
    );

    matrixGraph.resetOpCount();
    const matrixComp = measure(() => findConnectedComponents(matrixGraph, "DFS"));

    matrixGraph.resetOpCount();
    const matrixRec = measure(() => recommendFriendsHeap(matrixGraph, meta.hubUser, topK));

    parityVerified =
      listBfs.result.distance === matrixBfs.result.distance &&
      listComp.result.count === matrixComp.result.count;

    matrixStats = {
      buildMs: roundMs(matrixBuild.ms),
      buildOps: matrixBuildOps,
      memoryBytes: matrixGraph.estimateMemoryBytes(),
      bfsMs: roundMs(matrixBfs.ms),
      bfsOps: matrixBfs.result.opCount,
      bfsDistance: matrixBfs.result.distance,
      compMs: roundMs(matrixComp.ms),
      compOps: matrixComp.result.opCount,
      communityCount: matrixComp.result.count,
      recMs: roundMs(matrixRec.ms),
      recTotalOps: matrixRec.result.opCount
    };
  }

  return {
    meta,
    list: listStats,
    matrix: matrixStats,
    ranking: rankingComparison,
    parityVerified
  };
}

/**
 * Birden fazla ölçeği sırayla çalıştırır (Node.js veya tarayıcı için).
 */
export function runFullBenchmarkSuite(scales = DEFAULT_SCALES, options = {}) {
  return scales.map((userCount) =>
    runScaleBenchmark({
      userCount,
      avgDegree: options.avgDegree ?? 12,
      topK: options.topK ?? 10,
      seed: options.seed ?? 42,
      includeMatrix: options.includeMatrix ?? true
    })
  );
}