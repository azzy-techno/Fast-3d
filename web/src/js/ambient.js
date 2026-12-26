// Ambient hero effects, one per discipline, drawn on a 2D canvas behind the hero text.
// Each preset is a tiny particle program: spawn(), step(p, dt), draw(ctx, p).
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

const PRESETS = {
  // electrical: current pulses running along right-angled traces
  pulse: (w, h) => {
    const lanes = Array.from({ length: 9 }, () => {
      const pts = [[rnd(0, w), rnd(0, h)]];
      for (let i = 0; i < 5; i++) {
        const [x, y] = pts[pts.length - 1];
        // a trace that would leave the picture turns back into it
        const to = y + rnd(-h / 3, h / 3);
        pts.push(i % 2 ? [x, to < 0 || to > h ? 2 * y - to : to] : [x + rnd(w / 8, w / 3), y]);
      }
      return { pts, t: Math.random(), v: rnd(0.12, 0.3) };
    });
    return {
      draw(c, dt, col) {
        c.lineWidth = 1;
        for (const l of lanes) {
          c.strokeStyle = col(0.16);
          c.beginPath();
          l.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.stroke();
          l.t = (l.t + l.v * dt) % 1;
          const seg = l.t * (l.pts.length - 1), i = Math.floor(seg), f = seg - i;
          const [x0, y0] = l.pts[i], [x1, y1] = l.pts[i + 1];
          const x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
          // a short charge on the trace with a small bright head
          const d = Math.hypot(x1 - x0, y1 - y0) || 1, k = Math.min(1, 70 / (d * f || 1)), bx = x + (x0 - x) * k, by = y + (y0 - y) * k;
          const g = c.createLinearGradient(bx, by, x, y);
          g.addColorStop(0, col(0));
          g.addColorStop(1, col(0.95));
          c.strokeStyle = g;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(bx, by);
          c.lineTo(x, y);
          c.stroke();
          c.lineWidth = 1;
          c.fillStyle = col(1);
          c.beginPath();
          c.arc(x, y, 2.4, 0, TAU);
          c.fill();
        }
      },
    };
  },
  // mechanical: air moving through, long soft streamlines
  flow: (w, h) => {
    const ps = Array.from({ length: 70 }, () => ({ x: rnd(0, w), y: rnd(0, h), s: rnd(40, 120), l: rnd(40, 140), ph: rnd(0, TAU) }));
    let t = 0;
    return {
      draw(c, dt, col) {
        t += dt;
        c.lineWidth = 1.2;
        for (const p of ps) {
          p.x += p.s * dt;
          if (p.x - p.l > w) (p.x = -10), (p.y = rnd(0, h));
          const y = p.y + Math.sin(p.x / 160 + p.ph + t * 0.4) * 26;
          const g = c.createLinearGradient(p.x - p.l, 0, p.x, 0);
          g.addColorStop(0, col(0));
          g.addColorStop(1, col(0.5));
          c.strokeStyle = g;
          c.beginPath();
          c.moveTo(p.x - p.l, y - Math.sin((p.x - p.l) / 160 + p.ph + t * 0.4) * 0 );
          c.lineTo(p.x, y);
          c.stroke();
        }
      },
    };
  },
  // civil: survey points settling onto a grid
  dust: (w, h) => {
    const ps = Array.from({ length: 90 }, () => ({ x: rnd(0, w), y: rnd(0, h), v: rnd(4, 16), r: rnd(0.8, 2.2), a: rnd(0.2, 0.7) }));
    return {
      draw(c, dt, col) {
        for (const p of ps) {
          p.y -= p.v * dt;
          if (p.y < -5) (p.y = h + 5), (p.x = rnd(0, w));
          c.fillStyle = col(p.a);
          c.fillRect(Math.round(p.x / 24) * 24 - p.r, p.y, p.r * 2, p.r * 2);
        }
      },
    };
  },
  // fabrication: weld sparks
  sparks: (w, h) => {
    const ps = [];
    const src = { x: w * 0.72, y: h * 0.62 };
    return {
      draw(c, dt, col) {
        for (let i = 0; i < 4; i++) {
          const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), s = rnd(120, 520);
          ps.push({ x: src.x, y: src.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.4, 1.3), t: 0 });
        }
        c.lineWidth = 1.4;
        c.lineCap = "round";
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i];
          p.t += dt;
          if (p.t > p.life) {
            ps.splice(i, 1);
            continue;
          }
          const ox = p.x, oy = p.y;
          p.vy += 900 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          c.strokeStyle = col(1 - p.t / p.life);
          c.beginPath();
          c.moveTo(ox, oy);
          c.lineTo(p.x, p.y);
          c.stroke();
        }
        const g = c.createRadialGradient(src.x, src.y, 0, src.x, src.y, 90);
        g.addColorStop(0, "rgba(255,255,255,.75)");
        g.addColorStop(0.25, col(0.5));
        g.addColorStop(1, col(0));
        c.fillStyle = g;
        c.fillRect(src.x - 90, src.y - 90, 180, 180);
      },
    };
  },
  // fire: embers rising
  embers: (w, h) => {
    const ps = Array.from({ length: 110 }, () => ({ x: rnd(0, w), y: rnd(0, h), v: rnd(30, 110), r: rnd(0.8, 2.6), ph: rnd(0, TAU) }));
    let t = 0;
    return {
      draw(c, dt, col) {
        t += dt;
        for (const p of ps) {
          p.y -= p.v * dt;
          p.x += Math.sin(t * 1.3 + p.ph) * 22 * dt;
          if (p.y < -10) (p.y = h + 10), (p.x = rnd(0, w));
          c.fillStyle = col(0.25 + 0.6 * Math.abs(Math.sin(t * 3 + p.ph)) * (p.y / h));
          c.beginPath();
          c.arc(p.x, p.y, p.r, 0, TAU);
          c.fill();
        }
      },
    };
  },
  // IT: packets hopping between nodes
  packets: (w, h) => {
    const nodes = Array.from({ length: 16 }, () => ({ x: rnd(w * 0.1, w * 0.95), y: rnd(h * 0.1, h * 0.9) }));
    const links = [];
    nodes.forEach((n, i) => {
      const near = nodes.map((m, j) => [j, Math.hypot(m.x - n.x, m.y - n.y)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2);
      near.forEach(([j]) => links.push({ a: n, b: nodes[j], t: Math.random(), v: rnd(0.2, 0.6) }));
    });
    return {
      draw(c, dt, col) {
        c.lineWidth = 1;
        for (const l of links) {
          c.strokeStyle = col(0.14);
          c.beginPath();
          c.moveTo(l.a.x, l.a.y);
          c.lineTo(l.b.x, l.b.y);
          c.stroke();
          l.t = (l.t + l.v * dt) % 1;
          c.fillStyle = col(0.95);
          c.fillRect(l.a.x + (l.b.x - l.a.x) * l.t - 2, l.a.y + (l.b.y - l.a.y) * l.t - 2, 4, 4);
        }
        for (const n of nodes) {
          c.strokeStyle = col(0.55);
          c.strokeRect(n.x - 5, n.y - 5, 10, 10);
        }
      },
    };
  },
  // automation: live signals
  signal: (w, h) => {
    let t = 0;
    const rows = Array.from({ length: 6 }, (_, i) => ({ y: h * (0.18 + i * 0.13), f: rnd(0.006, 0.02), a: rnd(8, 26), sq: i % 2 }));
    return {
      draw(c, dt, col) {
        t += dt;
        c.lineWidth = 1.3;
        rows.forEach((r, i) => {
          c.strokeStyle = col(0.2 + (i % 3) * 0.14);
          c.beginPath();
          for (let x = 0; x <= w; x += 6) {
            const s = Math.sin(x * r.f + t * (1 + i * 0.3));
            const y = r.y + (r.sq ? Math.sign(s) : s) * r.a;
            x ? c.lineTo(x, y) : c.moveTo(x, y);
          }
          c.stroke();
        });
      },
    };
  },
  // 3D & digital: a laser scan line laying down a point cloud
  scan: (w, h) => {
    const pts = Array.from({ length: 900 }, () => ({ x: rnd(0, w), y: rnd(0, h), a: 0 }));
    let sx = 0;
    return {
      draw(c, dt, col) {
        sx = (sx + w * 0.22 * dt) % (w + 200);
        for (const p of pts) {
          if (Math.abs(p.x - sx) < 14) p.a = 1;
          p.a *= 0.992;
          if (p.a < 0.03) continue;
          c.fillStyle = col(p.a * 0.8);
          c.fillRect(p.x, p.y + Math.sin(p.x * 0.03) * 8, 1.6, 1.6);
        }
        const g = c.createLinearGradient(sx - 60, 0, sx, 0);
        g.addColorStop(0, col(0));
        g.addColorStop(1, col(0.4));
        c.fillStyle = g;
        c.fillRect(sx - 60, 0, 60, h);
        c.fillStyle = col(0.9);
        c.fillRect(sx, 0, 1.5, h);
      },
    };
  },
  // ERP: columns of figures rising like a live chart
  columns: (w, h) => {
    const n = Math.ceil(w / 34);
    const cols = Array.from({ length: n }, (_, i) => ({ v: Math.random(), t: Math.random(), s: rnd(0.2, 0.7), ph: i * 0.4 }));
    let t = 0;
    return {
      draw(c, dt, col) {
        t += dt;
        cols.forEach((k, i) => {
          const v = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * k.s + k.ph)) * k.v + 0.1;
          const bh = v * h * 0.55;
          const g = c.createLinearGradient(0, h, 0, h - bh);
          g.addColorStop(0, col(0));
          g.addColorStop(1, col(0.34));
          c.fillStyle = g;
          c.fillRect(i * 34 + 6, h - bh, 22, bh);
          c.fillStyle = col(0.85);
          c.fillRect(i * 34 + 6, h - bh, 22, 1.5);
        });
      },
    };
  },
};

export function ambient(canvas, kind) {
  const make = PRESETS[kind];
  if (!make) return;
  const ctx = canvas.getContext("2d");
  const hex = getComputedStyle(canvas).getPropertyValue("--ac").trim() || "#35c8f5";
  const n = parseInt(hex.slice(1), 16);
  const ink = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  // on the light theme the same colour is drawn as ink: deeper, towards navy
  const dark = ink.join(","), light = ink.map((v, i) => Math.round(v * 0.62 + [7, 16, 34][i] * 0.38)).join(",");
  let rgb = dark;
  const col = (a) => `rgba(${rgb},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  let prog, w, h, raf = 0, last = 0, visible = false;
  const size = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = r.width;
    h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    prog = make(w, h);
  };
  const frame = (t) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.max(0.001, Math.min(0.05, (t - last) / 1000 || 0.016));
    last = t;
    ctx.clearRect(0, 0, w, h);
    rgb = document.documentElement.dataset.theme === "dark" ? dark : light;
    prog.draw(ctx, dt, col);
  };
  size();
  let rt;
  addEventListener("resize", () => (clearTimeout(rt), (rt = setTimeout(size, 200))));
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }).observe(canvas);
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(raf);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  });
}
