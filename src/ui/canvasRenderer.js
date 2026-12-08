const COMMUNITY_PALETTE = [
  "#2563eb", // Mavi
  "#16a34a", // Yeşil
  "#ea580c", // Turuncu
  "#9333ea", // Mor
  "#e11d48", // Kırmızı-Pembe
  "#0891b2", // Camgöbeği
  "#ca8a04", // Amber
  "#4f46e5"  // İndigo
];

export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.positions = new Map(); // userId -> { x, y }
    this.nodeRadius = 21;

    this.highlight = {
      type: "none", // "none" | "path" | "recommendations" | "communities"
      pathNodes: [],
      pathEdges: new Set(),
      sourceUser: null,
      recommendedMap: new Map(), // userId -> mutualCount
      communityColorMap: new Map() // userId -> color
    };

    this.draggingUser = null;
    this.currentGraph = null;

    this._setupResize();
    this._setupInteractions();
  }

  _setupResize() {
    const resize = () => {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const dpr = window.devicePixelRatio || 1;
      const width = parent.clientWidth || 640;
      const height = parent.clientHeight || 540;

      this.canvas.width = Math.floor(width * dpr);
      this.canvas.height = Math.floor(height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.width = width;
      this.height = height;

      if (this.currentGraph) {
        this.render(this.currentGraph);
      }
    };

    resize();
    window.addEventListener("resize", resize);
  }

  _setupInteractions() {
    const getMousePos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const findNodeAt = (x, y) => {
      for (const [userId, pos] of this.positions.entries()) {
        const dx = pos.x - x;
        const dy = pos.y - y;
        if (dx * dx + dy * dy <= (this.nodeRadius + 4) ** 2) {
          return userId;
        }
      }
      return null;
    };

    this.canvas.addEventListener("mousedown", (e) => {
      const { x, y } = getMousePos(e);
      const hit = findNodeAt(x, y);
      if (hit) {
        this.draggingUser = hit;
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (!this.draggingUser || !this.currentGraph) return;
      const { x, y } = getMousePos(e);
      const pad = this.nodeRadius + 10;
      this.positions.set(this.draggingUser, {
        x: Math.max(pad, Math.min(this.width - pad, x)),
        y: Math.max(pad, Math.min(this.height - pad, y))
      });
      this.render(this.currentGraph);
    });

    window.addEventListener("mouseup", () => {
      this.draggingUser = null;
    });
  }

  syncLayout(users, forceReset = false) {
    if (forceReset) {
      this.positions.clear();
    }

    // Silinen kullanıcıları temizle
    const activeSet = new Set(users);
    for (const existing of this.positions.keys()) {
      if (!activeSet.has(existing)) {
        this.positions.delete(existing);
      }
    }

    const cx = (this.width || 640) / 2;
    const cy = (this.height || 520) / 2;
    const radius = Math.min(cx, cy) * 0.72;

    if (forceReset || this.positions.size === 0) {
      users.forEach((userId, index) => {
        const angle = (2 * Math.PI * index) / Math.max(1, users.length) - Math.PI / 2;
        this.positions.set(userId, {
          x: cx + radius * Math.cos(angle),
          y: cy + radius * Math.sin(angle)
        });
      });
    } else {
      // Yeni eklenen kullanıcıları boş bir açıda yerleştir
      users.forEach((userId, index) => {
        if (!this.positions.has(userId)) {
          const angle = (2 * Math.PI * index) / Math.max(1, users.length);
          this.positions.set(userId, {
            x: cx + radius * 0.65 * Math.cos(angle),
            y: cy + radius * 0.65 * Math.sin(angle)
          });
        }
      });
    }
  }

  clearHighlight() {
    this.highlight = {
      type: "none",
      pathNodes: [],
      pathEdges: new Set(),
      sourceUser: null,
      recommendedMap: new Map(),
      communityColorMap: new Map()
    };
  }

  highlightShortestPath(path) {
    this.clearHighlight();
    this.highlight.type = "path";
    this.highlight.pathNodes = path;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      this.highlight.pathEdges.add(`${a}|${b}`);
      this.highlight.pathEdges.add(`${b}|${a}`);
    }
  }

  highlightRecommendations(sourceUser, recommendations) {
    this.clearHighlight();
    this.highlight.type = "recommendations";
    this.highlight.sourceUser = sourceUser;
    recommendations.forEach((rec) => {
      this.highlight.recommendedMap.set(rec.userId, rec.mutualCount);
    });
  }

  highlightCommunities(components) {
    this.clearHighlight();
    this.highlight.type = "communities";
    components.forEach((comp, idx) => {
      const color = COMMUNITY_PALETTE[idx % COMMUNITY_PALETTE.length];
      comp.forEach((userId) => {
        this.highlight.communityColorMap.set(userId, color);
      });
    });
  }

  render(graph) {
    this.currentGraph = graph;
    const users = graph.getAllUsers();
    this.syncLayout(users, false);

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Önce kenarları çiz (çift çizimi önlemek için u < v kontrolü)
    const drawnEdges = new Set();
    for (const u of users) {
      const posU = this.positions.get(u);
      const neighbors = graph.getNeighbors(u);
      for (const v of neighbors) {
        const key = u < v ? `${u}|${v}` : `${v}|${u}`;
        if (drawnEdges.has(key)) continue;
        drawnEdges.add(key);

        const posV = this.positions.get(v);
        if (!posU || !posV) continue;

        const isPathEdge = this.highlight.pathEdges.has(`${u}|${v}`);

        ctx.beginPath();
        ctx.moveTo(posU.x, posU.y);
        ctx.lineTo(posV.x, posV.y);

        if (isPathEdge) {
          ctx.strokeStyle = "#f97316";
          ctx.lineWidth = 4.2;
        } else if (
          this.highlight.type === "communities" &&
          this.highlight.communityColorMap.has(u)
        ) {
          ctx.strokeStyle = this.highlight.communityColorMap.get(u) + "88";
          ctx.lineWidth = 2;
        } else {
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 1.8;
        }

        ctx.stroke();
      }
    }

    // 2. Öneri modundaysa kaynak kişiden adaylara kesikli mor bağlantı çiz
    if (this.highlight.type === "recommendations" && this.highlight.sourceUser) {
      const posSrc = this.positions.get(this.highlight.sourceUser);
      if (posSrc) {
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = "#9333ea";
        ctx.lineWidth = 2.4;

        for (const [candId] of this.highlight.recommendedMap.entries()) {
          const posCand = this.positions.get(candId);
          if (!posCand) continue;
          ctx.beginPath();
          ctx.moveTo(posSrc.x, posSrc.y);
          ctx.lineTo(posCand.x, posCand.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 3. Düğümleri çiz
    const pathIndexMap = new Map(
      this.highlight.pathNodes.map((u, idx) => [u, idx])
    );

    for (const u of users) {
      const pos = this.positions.get(u);
      if (!pos) continue;

      let fill = "#1e293b";
      let stroke = "#ffffff";

      if (this.highlight.type === "path" && pathIndexMap.has(u)) {
        const idx = pathIndexMap.get(u);
        fill =
          idx === 0 || idx === this.highlight.pathNodes.length - 1
            ? "#ea580c"
            : "#f59e0b";
        stroke = "#fff7ed";
      } else if (this.highlight.type === "recommendations") {
        if (u === this.highlight.sourceUser) {
          fill = "#2563eb";
        } else if (this.highlight.recommendedMap.has(u)) {
          fill = "#9333ea";
        } else {
          fill = "#64748b";
        }
      } else if (
        this.highlight.type === "communities" &&
        this.highlight.communityColorMap.has(u)
      ) {
        fill = this.highlight.communityColorMap.get(u);
      }

      // Düğüm dairesi
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, this.nodeRadius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      // Kullanıcı adı
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = u.length > 7 ? u.slice(0, 6) + "…" : u;
      ctx.fillText(label, pos.x, pos.y);

      // Öneri rozeti (+N ortak)
      if (
        this.highlight.type === "recommendations" &&
        this.highlight.recommendedMap.has(u)
      ) {
        const count = this.highlight.recommendedMap.get(u);
        const badgeText = `+${count}`;
        ctx.beginPath();
        ctx.arc(pos.x + 16, pos.y - 16, 10, 0, Math.PI * 2);
        ctx.fillStyle = "#facc15";
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = "700 10px 'Segoe UI', sans-serif";
        ctx.fillText(badgeText, pos.x + 16, pos.y - 16);
      }
    }
  }
}