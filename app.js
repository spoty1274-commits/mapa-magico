/*! Mapa Mágico. Código y diseño de esta página: Chuy Sotorius, 2026. No copiar ni volver a publicar sin su permiso. */
// En la versión pública, crear-publica.js cambia esta línea a false: los visitantes solo miran.
const EDITA = false;

const $ = id => document.getElementById(id);
const nodo = (etiqueta, props, ...hijos) => { const e = Object.assign(document.createElement(etiqueta), props); e.append(...hijos.filter(h => h != null)); return e; };
const svg = dentro => `<svg viewBox="0 0 24 24" aria-hidden="true">${dentro}</svg>`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const mem = {
  lee(k, d) { try { return JSON.parse(localStorage[k] ?? "null") ?? d; } catch { return d; } },
  pon(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage[k] = JSON.stringify(v); } catch { } }
};
const MOVIL = matchMedia("(max-width: 799px)"), TACTIL = matchMedia("(pointer: coarse)").matches;
const QUIETO = matchMedia("(prefers-reduced-motion: reduce)").matches;
const { ANCHO, ALTO, cantidad, nombreCorto, claveNombre } = CALC;

const TIPOS = {
  ingrediente: ["Ingredientes", "Ingrediente", "#4f7d16"], peligro: ["Peligros", "Peligro", "#a82f26"], tienda: ["Tiendas", "Tienda", "#2766ad"],
  viaje: ["Red Flu", "Red Flu", "#17754f"], sala: ["Salas del castillo", "Sala del castillo", "#5b45a0"], lugar: ["Pueblos y lugares", "Lugar", "#7a4a2c"],
  criatura: ["Criaturas mágicas", "Criatura mágica", "#b8642a"], mision: ["Misiones", "Misión", "#96690a"], secreto: ["Secretos", "Secreto", "#a02352"], otro: ["Otros", "Otro", "#4b5a63"]
};
const tipoDe = p => TIPOS[p.c] ? p.c : "otro";
const dePueblo = p => String(p.id || "").startsWith("hm-");
const esPueblo = p => p.c === "lugar" && !dePueblo(p) && !/callej/i.test(p.n);          // se ve como nombre, no como icono
const GRANDES = { hogsmeade: p => p.c === "tienda" || dePueblo(p), hogwarts: p => p.c === "sala" };   // por dentro tienen sus propios sitios
const dentroDe = p => GRANDES[(p.n || "").toLowerCase()];

// ======================== Dibujos ========================
const EXTRAS = [[/ara[ñn]a|acrom[aá]ntula|matriarca/, "criatura", 41], [/madera|le[ñn]a/, "ingrediente", 42], [/esquirla/, "secreto", 43], [/esquirla/, "ingrediente", 43]];
const numRecorte = nombre => DIBUJOS.recortes.findIndex(r => r.test(nombre.toLowerCase()));
// Qué cosa es: los puntos con la misma clave se filtran y se agrupan juntos
const claseDe = p => {
  if (p._clase) return p._clase;
  const t = tipoDe(p), n = (p.n || "").toLowerCase(), f = t === "peligro" ? "criatura" : t;
  const x = EXTRAS.findIndex(e => e[1] === f && e[0].test(n));
  if (x >= 0) return p._clase = "x" + x;
  const k = ["ingrediente", "secreto", "otro"].includes(t) ? numRecorte(n) : -1;
  return p._clase = k >= 0 ? "f" + k : f === "criatura" || t === "ingrediente" ? t + claveNombre(p) : t + (p.id || "");
};
const recorte = k => { const e = nodo("i", { className: "rec" }); e.style.backgroundPosition = `${k % 9 / 8 * 100}% ${Math.floor(k / 9) / 4 * 100}%`; return e; };
const CASAS = { gryffindor: "#a3282c", slytherin: "#1f7a4c", ravenclaw: "#2d5ba8", hufflepuff: "#b07a0c" };
const dibujo = p => {
  const clase = claseDe(p), t = tipoDe(p), n = (p.n || "").toLowerCase();
  if (/^x\d$/.test(clase)) return recorte(EXTRAS[clase[1]][2]);
  if (/^f\d+$/.test(clase)) return recorte(+clase.slice(1));
  const de = (tabla, si) => (tabla.find(r => r[0].test(n)) || [0, si])[1];
  const g = t === "viaje" ? "fuego" : t === "tienda" ? de(DIBUJOS.tiendas, "bolsa") : t === "sala" ? de(DIBUJOS.salas, "torre") : t === "ingrediente" ? "hoja"
    : t === "criatura" || t === "peligro" ? de(DIBUJOS.bichos, "huella") : t === "secreto" ? "ojo" : t === "mision" ? "aviso2" : t === "otro" ? "punto"
    : p.id === "hogsmeade" ? "cerdo" : /callej[oó]n|diagon/.test(n) ? "ladrillo" : /^hogwarts$/.test(n) ? "castillo" : dePueblo(p) ? de(DIBUJOS.tiendas, "casa") : "casa";
  const e = nodo("i", { className: "sello" + (t === "tienda" || dePueblo(p) ? " cuadro" : t === "sala" ? " arco" : ""), innerHTML: `<svg viewBox="0 0 40 40" aria-hidden="true">${DIBUJOS.glifos[g] || DIBUJOS.glifos.punto}</svg>` });
  e.style.setProperty("--c", CASAS[(/gryffindor|slytherin|ravenclaw|hufflepuff/.exec(n) || [])[0]] || TIPOS[t][2]);
  return e;
};
const recorteDe = nombre => recorte(Math.max(0, numRecorte(nombre)));
const frasco = color => nodo("i", { className: "frasco", innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6h4v5c0 1.500 3.500 3 3.500 6.500 0 3-2 4.500-5.500 4.500s-5.500-1.500-5.500-4.500C6.500 14 10 12.500 10 11z" fill="#2fae55" stroke="#f7eed6"/><path d="M9.500 2.500h5V6h-5z" fill="${color}" stroke="#f7eed6"/><path d="M7.500 16h9" stroke="${color}" stroke-width="3"/></svg>` });

// ======================== Datos ========================
let puntos = [], cargado = false, base = null, escribe = null, borrado = null;
const punto = id => puntos.find(p => p.id === id);
const dato = r => { if (r.error) throw r.error; return r.data; };
const limpio = p => ({ n: p.n.trim(), c: tipoDe(p), t: (p.t || "").trim(), d: !!p.d, x: p.x, y: p.y });

// Ingredientes que se pueden filtrar, con su total
const ingredientes = () => {
  const m = new Map();
  for (const p of puntos) {
    if (p.c !== "ingrediente" && !(p.c === "secreto" && /^[fx]\d/.test(claseDe(p)))) continue;
    const k = claseDe(p), e = m.get(k) || { k, p, sitios: 0, total: 0, nombres: new Map() }, n = nombreCorto(p.n);
    e.sitios++; e.total += cantidad(p); e.nombres.set(n, (e.nombres.get(n) || 0) + 1); m.set(k, e);
  }
  return [...m.values()].map(e => {
    const l = [...e.nombres].sort((a, b) => b[1] - a[1]);
    return { ...e, n: l.reduce((m, x) => x[0].length > m.length ? x[0] : m, ""), t: CALC.textoBuscable(l.map(x => x[0]).join(" ")) };
  }).sort((a, b) => b.sitios - a.sitios || a.n.localeCompare(b.n, "es"));
};

// ======================== Estado ========================
let seccion = "mapa", anterior = "mapa", sel = null, pone = null;       // pone: null, "nuevo", "mover" o "salida"
let texto = "", soloFaltan = false, todosIngr = false;
const filtro = new Set(), abiertas = new Set();
const apagadas = new Set(mem.lee("mapaOff", []));
const ruta = { q: new Map(), ini: null, nIni: "", flu: false, vuelve: false, pasos: [], hechos: new Set(), salt: new Set(), fijos: new Set() };
{
  const r = mem.lee("mapaRuta");
  if (r && Array.isArray(r.pasos)) Object.assign(ruta, { pasos: r.pasos, hechos: new Set(r.hechos), salt: new Set(r.salt), ini: r.ini, q: new Map(r.q), flu: !!r.flu, vuelve: !!r.vuelve, nIni: r.nIni || "" });
}
const conRuta = () => seccion === "ruta" && ruta.pasos.some(punto);

// ======================== Mapa: posición y gestos ========================
const mapa = $("mapa"), mundo = $("mundo"), pines = $("pines");
const ZMAX = 5.5, TIERRA = { x0: 20, x1: 2350, y0: -50, y1: 3790 };
let z = .2, tx = 0, ty = 0, W = 1, H = 1, zPintado = 0, zGrupos = 0, cuadro = 0, espera = 0, ultimoGrupo = 0, tocado = false;
const libre = () => MOVIL.matches ? Math.max(160, H - altoHoja()) : H;     // alto del mapa que no tapa el panel
const arriba = () => MOVIL.matches ? 62 : 0;                               // lo que tapa la cabecera
const medio = () => arriba() + (libre() - arriba()) / 2;
const zTodo = () => Math.min((W - 24) / (TIERRA.x1 - TIERRA.x0), (libre() - arriba() - 64) / (TIERRA.y1 - TIERRA.y0));
const zMin = () => zTodo() * .8;
const limita = () => {
  const cx = W / 2, cy = medio();
  tx = 3290 * z < W ? cx - 1045 * z : Math.min(cx + 600 * z, Math.max(cx - 2690 * z, tx));
  ty = Math.min(cy + 270 * z, Math.max(cy - 3920 * z, ty));
};
const pinta = () => {
  limita();
  mundo.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${z})`;
  pines.style.transform = `translate3d(${tx}px,${ty}px,0)`;
  if (z !== zPintado) { zPintado = z; mapa.style.setProperty("--z", z); }
  const ahora = performance.now();
  if (Math.abs(Math.log(z / zGrupos)) > .25 && ahora - ultimoGrupo > 160) { ultimoGrupo = ahora; pintaPines(); }
  clearTimeout(espera);
  espera = setTimeout(asienta, 130);
};
const asienta = () => { clearTimeout(espera); teselas(); if (z !== zGrupos) pintaPines(); };
const para = () => { cancelAnimationFrame(cuadro); cuadro = 0; tocado = true; };
const pideCuadro = () => { cuadro ||= requestAnimationFrame(() => { cuadro = 0; pinta(); }); };
const escala = (nz, px, py) => { nz = Math.min(ZMAX, Math.max(zMin(), nz)); tx = px - (px - tx) * nz / z; ty = py - (py - ty) * nz / z; z = nz; };

// Rueda y botones: se acerca con suavidad hacia el punto señalado
let zMeta = 0, metaX = 0, metaY = 0, tAntes = 0;
const acercar = (factor, px = W / 2, py = medio()) => {
  const sigue = zMeta && cuadro;
  if (!sigue) para();
  zMeta = Math.min(ZMAX, Math.max(zMin(), (sigue ? zMeta : z) * factor)); metaX = px; metaY = py;
  if (QUIETO) { escala(zMeta, px, py); zMeta = 0; return pinta(); }
  if (sigue) return;
  tAntes = performance.now();
  const paso = t => {
    const a = Math.log(zMeta / z), fin = Math.abs(a) < .002;
    escala(fin ? zMeta : z * Math.exp(a * (1 - Math.exp(-Math.min(50, Math.max(4, t - tAntes)) / 55))), metaX, metaY);
    tAntes = t; pinta();
    cuadro = fin ? (zMeta = 0) : requestAnimationFrame(paso);
  };
  cuadro = requestAnimationFrame(paso);
};
// Lleva el punto (x, y) del mapa, en píxeles, al centro de lo que se ve
const volar = (x, y, nz = z, ms = 480) => {
  para(); zMeta = 0;
  nz = Math.min(ZMAX, Math.max(zMin(), nz));
  const fin = () => { z = nz; tx = W / 2 - x * z; ty = medio() - y * z; pinta(); };
  if (QUIETO || !ms || document.hidden) { fin(); return asienta(); }
  const a = [(W / 2 - tx) / z, (medio() - ty) / z, Math.log(z)], b = [x, y, Math.log(nz)], t0 = performance.now();
  const paso = t => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
    if (k === 1) { cuadro = 0; return fin(); }
    const [cx, cy, lz] = a.map((v, i) => v + (b[i] - v) * e);
    z = Math.exp(lz); tx = W / 2 - cx * z; ty = medio() - cy * z; pinta();
    cuadro = requestAnimationFrame(paso);
  };
  cuadro = requestAnimationFrame(paso);
};
const verTodo = ms => { volar((TIERRA.x0 + TIERRA.x1) / 2, (TIERRA.y0 + TIERRA.y1) / 2, zTodo(), ms); tocado = false; };
const encuadra = (ps, max = 1.5) => {
  if (!ps.length) return;
  const xs = ps.map(p => p.x * ANCHO), ys = ps.map(p => p.y * ALTO), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  volar((x0 + x1) / 2, (y0 + y1) / 2, Math.min(max, (W - 110) / Math.max(1, x1 - x0), (libre() - arriba() - 110) / Math.max(1, y1 - y0)));
};
const seVe = p => { const x = tx + p.x * ANCHO * z, y = ty + p.y * ALTO * z; return x > 40 && y > 70 && x < W - 60 && y < libre() - 50; };

const dedos = new Map();
let movido = 0, vel = [0, 0], tDedo = 0, pinTocado = null;
mapa.addEventListener("pointerdown", e => {
  if (e.button || e.target.closest("#mandos, #anadir, #aviso")) return;
  para(); zMeta = 0;
  if (!dedos.size) { movido = 0; vel = [0, 0]; pinTocado = e.target.closest(".pin"); }
  dedos.set(e.pointerId, [e.clientX, e.clientY]); tDedo = performance.now();
  mapa.setPointerCapture(e.pointerId);
});
mapa.addEventListener("pointermove", e => {
  const a = dedos.get(e.pointerId);
  if (!a) return;
  const b = [e.clientX, e.clientY], dx = b[0] - a[0], dy = b[1] - a[1];
  movido += Math.hypot(dx, dy);
  if (dedos.size === 1) {
    if (movido < 6) { dedos.set(e.pointerId, b); return; }
    const t = performance.now(), dt = Math.max(1, t - tDedo), k = Math.min(1, dt / 40);
    tDedo = t; vel = [vel[0] + (dx / dt - vel[0]) * k, vel[1] + (dy / dt - vel[1]) * k];
    tx += dx; ty += dy; mapa.classList.add("arrastra");
  } else {
    movido = 99;
    const o = [...dedos].find(d => d[0] !== e.pointerId)[1], r = mapa.getBoundingClientRect(), d = p => Math.hypot(p[0] - o[0], p[1] - o[1]);
    tx += dx / 2; ty += dy / 2; vel = [0, 0];
    escala(z * d(b) / (d(a) || 1), (b[0] + o[0]) / 2 - r.left, (b[1] + o[1]) / 2 - r.top);
  }
  dedos.set(e.pointerId, b); pideCuadro();
});
const sueltaDedo = e => {
  if (!dedos.delete(e.pointerId) || dedos.size) return;
  mapa.classList.remove("arrastra");
  if (e.type !== "pointerup") return;
  if (movido >= 6) {
    if (!QUIETO && performance.now() - tDedo < 50 && Math.hypot(...vel) > .3) {
      let t0 = performance.now(), [vx, vy] = vel;
      const paso = t => {
        const dt = Math.min(40, Math.max(1, t - t0)), f = Math.exp(-dt / 200);
        t0 = t; tx += vx * dt; ty += vy * dt; vx *= f; vy *= f; pinta();
        cuadro = Math.hypot(vx, vy) > .02 ? requestAnimationFrame(paso) : 0;
      };
      cuadro = requestAnimationFrame(paso);
    }
    return;
  }
  const r = mapa.getBoundingClientRect(), x = (e.clientX - r.left - tx) / z / ANCHO, y = (e.clientY - r.top - ty) / z / ALTO;
  if (pone) return ponEn(x, y);
  if (pinTocado?._g) return tocaPin(pinTocado._g);
  if (seccion === "ficha") cierraFicha();
};
mapa.addEventListener("pointerup", sueltaDedo);
mapa.addEventListener("pointercancel", sueltaDedo);
mapa.addEventListener("wheel", e => {
  e.preventDefault();
  const r = mapa.getBoundingClientRect();
  acercar(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0015) * (e.ctrlKey ? 4 : 1)), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
pines.addEventListener("click", e => { if (!e.detail) { const g = e.target.closest(".pin")?._g; if (g) tocaPin(g); } });      // teclado
$("m-mas").onclick = () => acercar(1.6);
$("m-menos").onclick = () => acercar(1 / 1.6);
$("m-todo").onclick = () => verTodo();
addEventListener("keydown", e => {
  if (e.key === "Escape") return pone ? dejaDePoner() : seccion === "editar" ? cierraEditor() : seccion === "ficha" && cierraFicha();
  if (e.target.closest?.("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
  const f = { ArrowUp: [0, 90], ArrowDown: [0, -90], ArrowLeft: [90, 0], ArrowRight: [-90, 0] }[e.key];
  if (f && !e.target.closest?.("#panel")) { e.preventDefault(); para(); tx += f[0]; ty += f[1]; pideCuadro(); }
  else if (e.key === "+" || e.key === "=") acercar(1.4);
  else if (e.key === "-") acercar(1 / 1.4);
});
new ResizeObserver(() => {
  W = mapa.clientWidth; H = mapa.clientHeight;
  ponHoja(hoja);
  if (!tocado) verTodo(0); else { pinta(); asienta(); }
}).observe(mapa);

// ---------- Detalle del mapa: solo se descarga lo que se está mirando ----------
const CASILLAS = "0-5 0-6 0-7 1-0 1-1 1-2 1-3 1-4 1-5 1-6 1-7 1-8 2-0 2-1 2-2 2-3 2-4 2-5 2-6 2-7 2-8 3-0 3-1 3-2 3-3 3-4 3-5 3-6 3-7 3-8 3-9 4-1 4-10 4-11 4-2 4-3 4-4 4-5 4-7 4-8 4-9 5-1 5-10 5-11 5-7 5-8 5-9 6-0 6-1 6-10 6-11 6-8 6-9 7-0 7-10 7-11".split(" ")
  .map(k => { const [a, b] = k.split("-"); return [k, 330 * a, 330 * b - 120, 330, 330]; }).concat([["pueblo", 929.88, 582.43, 305.29, 236.35]]);
const puestas = new Map();
const teselas = () => {
  const d = z * Math.min(3, devicePixelRatio || 1), nivel = d > 2.2 && !TACTIL ? "hd" : d > .55 ? "mhd" : "", quiere = new Set();
  if (nivel) for (const [k, x, y, w, h] of CASILLAS) {
    if (tx + (x + w) * z < -80 || tx + x * z > W + 80 || ty + (y + h) * z < -80 || ty + y * z > H + 80) continue;
    const c = nivel + k;
    quiere.add(c); if (nivel === "hd") quiere.add("mhd" + k);
    if (puestas.has(c)) continue;
    const i = new Image();
    if (k === "pueblo") i.className = "pueblo";
    i.alt = ""; i.draggable = false; i.decoding = "async";
    i.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${(nivel === "hd" ? 1 : 0) + (k === "pueblo" ? 2 : 0)}`;
    i.onload = () => i.classList.add("ya");
    i.onerror = () => { i.remove(); puestas.delete(c); };
    i.src = k === "pueblo" ? (nivel === "hd" ? "" : "m") + "zona-hogsmeade.webp" : `${nivel}-${k}.webp`;
    puestas.set(c, i); $("teselas").append(i);
  }
  for (const [c, i] of puestas) if (!quiere.has(c)) { i.onload = i.onerror = null; i.remove(); puestas.delete(c); }
};

// ======================== Mapa: qué se ve ========================
const zNecesario = p => p.c === "sala" ? .9 : dePueblo(p) || p.c === "tienda" ? 1.3 : /callej/i.test(p.n) ? .7 : 0;
const coincide = p => soloFaltan ? !p.d : true;
const buscados = () => {
  const t = CALC.sinAcentos(texto.trim()), ks = new Set(CALC.busca(ingredientes(), texto).map(i => i.k)), pal = t.split(/\s+/);
  const nombra = puntos.filter(p => { const s = CALC.sinAcentos(p.n + " " + (p.t || "")); return pal.every(x => s.includes(x)); });
  // Si ya hay lugares con ese texto, no se cuelan ingredientes que solo se parecen
  const ingr = ingredientes().filter(i => ks.has(i.k) && (!nombra.length || pal.every(x => i.t.includes(x))));
  return { ingr, lugares: nombra.filter(p => !ingr.some(i => i.k === claseDe(p))) };
};
const visibles = () => {
  let l;
  if (conRuta()) {
    const ids = new Set(ruta.pasos);
    if (ruta.flu) for (const t of tramos()) if (t.f) { ids.add(t.f.id); ids.add(t.g.id); }
    l = puntos.filter(p => ids.has(p.id));
  } else if (seccion === "ruta") l = puntos.filter(p => p.c === "ingrediente");
  else if (texto.trim()) { const b = buscados(), ks = new Set(b.ingr.map(i => i.k)), s = new Set(b.lugares); l = puntos.filter(p => s.has(p) || ks.has(claseDe(p))); }
  else if (filtro.size) l = puntos.filter(p => filtro.has(claseDe(p)) && (p.c === "ingrediente" || p.c === "secreto") || esPueblo(p) && !apagadas.has("lugar"));
  else l = puntos.filter(p => !apagadas.has(tipoDe(p)) && coincide(p));
  if (seccion === "ruta") l = l.concat(puntos.filter(esPueblo));          // los nombres ayudan a situarse
  if (sel) l = l.filter(p => p.id !== sel.id).concat(sel);
  return l;
};
// Junta los recortes que se pisarían: primero los iguales, luego los que quedan encima de otro
const esSello = o => !/^[fx]\d/.test(o.clase) && !/^(ingrediente|criatura)/.test(o.clase);      // tiendas, salas, Red Flu…: no se agrupan de cerca
const agrupa = (l, tam) => {
  const g = [], d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * z;
  for (const p of l) {
    const n = { ps: [p], clase: claseDe(p), x: p.x * ANCHO, y: p.y * ALTO, solo: p === sel || conRuta() };
    const j = n.solo ? null : g.find(o => !o.solo && o.clase === n.clase && d(o, n) < tam * 1.25);
    if (j) { j.ps.push(p); j.x += (n.x - j.x) / j.ps.length; j.y += (n.y - j.y) / j.ps.length; } else g.push(n);
  }
  const libres = g.filter(o => !o.solo);
  for (let hay = true; hay;) {
    hay = false;
    let par = null, min = 1;
    for (let i = 0; i < libres.length; i++) for (let j = 0; j < i; j++) { const a = libres[i], b = libres[j], k = d(a, b) / (tam * (z > 1.3 && esSello(a) && esSello(b) ? .55 : .86)); if (k < min) { min = k; par = [i, j]; } }
    if (par) {
      const [b] = libres.splice(par[0], 1), a = libres[par[1]], na = a.ps.length, nb = b.ps.length;
      a.x = (a.x * na + b.x * nb) / (na + nb); a.y = (a.y * na + b.y * nb) / (na + nb);
      if (a.clase !== b.clase) a.clase = "";
      a.ps.push(...b.ps); hay = true;
    }
  }
  return g.filter(o => o.solo).concat(libres);
};
const PRIMERO = ["viaje", "tienda", "sala", "lugar"];
function pintaPines() {
  zGrupos = z;
  if (!cargado) return;
  const tam = Math.round(Math.min(48, Math.max(32, 28 + 16 * z)));
  pines.style.setProperty("--tp", tam + "px");
  mapa.classList.toggle("cerca", z > 1.3);
  mapa.classList.toggle("lejos", z < .34);
  mapa.classList.toggle("conruta", conRuta());
  const l = visibles().filter(p => p === sel || texto.trim() || z >= zNecesario(p)), guia = conRuta(), elige = seccion === "ruta" && !guia;
  const sig = guia ? siguiente() : null, orden = ruta.pasos.filter(punto), foco = document.activeElement?._g?.ps[0].id;
  // Al elegir qué recoger, lo elegido va aparte y lo demás solo se ve de cerca, apagado
  const quiere = p => ruta.fijos.has(p.id) || ruta.q.has(claveNombre(p)), aparta = elige && (ruta.q.size || ruta.fijos.size), cosas = l.filter(p => !esPueblo(p) || p === sel);
  const grupos = (aparta ? agrupa(cosas.filter(quiere), tam).concat(z > .5 ? agrupa(cosas.filter(p => !quiere(p)), tam) : []) : agrupa(cosas, tam)).concat(l.filter(p => esPueblo(p) && p !== sel && !(z > 1.3 && dentroDe(p))).sort((a, b) => !!dentroDe(b) - !!dentroDe(a)).map(p => ({ ps: [p], pueblo: true, x: p.x * ANCHO, y: p.y * ALTO })));
  const puestos = [];            // rectángulos ya ocupados por rótulos, en píxeles de pantalla: [centro x, centro y, media anchura]
  const ocupado = (x, y, w, h, g) => puestos.some(r => Math.abs(r[0] - x) < r[2] + w && Math.abs(r[1] - y) < h + 9)
    || grupos.some(o => o !== g && !o.pueblo && Math.abs(o.x * z + (o.ps.length > 1 ? 7 : 0) - x) < tam * (o.ps.length > 1 ? .62 : .4) + w && Math.abs(o.y * z - y) < tam * .42 + h);
  pines.replaceChildren(...grupos.map(g => {
    const p = g.ps[0], varios = g.ps.length > 1, mezcla = varios && !g.clase, total = g.ps.reduce((s, q) => s + cantidad(q), 0);
    const nombre = mezcla ? plural(g.ps.length, "sitio", "sitios") : (varios ? nombreCorto(p.n) : p.n.replace(/\s*\(hay \d+\)/i, "")) + (total > 1 ? ` ×${total}` : "") || "Lugar nuevo";
    const e = nodo("button", { type: "button", className: "pin" });
    e._g = g; e.style.setProperty("--x", g.x.toFixed(1)); e.style.setProperty("--y", g.y.toFixed(1));
    const pon = (c, si) => si && e.classList.add(c);
    if (g.pueblo) {              // el nombre se aparta de los iconos; si no cabe, aparece al acercarse
      const w = p.n.length * (z < .34 ? 3.7 : 4.5) + 3, x = g.x * z, y = g.y * z;
      const sitio = [[0, 0], [0, -20], [0, 20], [w + 12, 0], [-w - 12, 0], [0, -38], [0, 38], [w + 26, -14], [-w - 26, -14], [w + 26, 14], [-w - 26, 14], [-w - 44, 0], [w + 44, 0], [-w - 62, 0], [w + 62, 0], [-w - 84, 0], [w + 84, 0]].find(s => !ocupado(x + s[0], y + s[1], w, 7, g));
      e.classList.add("pueblo"); e.append(nodo("span", {}, p.n)); e.hidden = !sitio && z < .8;
      const [dx, dy] = sitio || [0, 0];
      e.style.setProperty("--dx", dx + "px"); e.style.setProperty("--dy", dy + "px");
      if (!e.hidden) puestos.push([x + dx, y + dy, w]);
      return e;
    }
    e.setAttribute("aria-label", nombre);
    e.append(dibujo(p));
    if (mezcla) {                // las dos cosas que más hay
      const c = new Map(); for (const q of g.ps) c.set(claseDe(q), (c.get(claseDe(q)) || 0) + 1);
      const dos = [...c].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => dibujo(g.ps.find(q => claseDe(q) === k)));
      e.replaceChildren(...dos);
    }
    pon("mezcla", mezcla); pon("on", p === sel); pon("pendiente", !varios && !p.d);
    let num = mezcla ? g.ps.length : total > 1 && (varios || z > .5) ? "×" + total : "";
    if (elige) {
      const si = g.ps.some(q => ruta.fijos.has(q.id));
      pon("apagado", aparta && !quiere(p)); pon("elegido", si);
      if (si) num = "✓";
    }
    if (guia && ruta.pasos.includes(p.id)) {
      const ya = ruta.hechos.has(p.id);
      num = ya ? "✓" : orden.indexOf(p.id) + 1; pon("parada", true); pon("hecha", ya); pon("ahora", p === sig);
    }
    if (num) e.append(nodo("b", {}, String(num)));
    e.append(nodo("span", {}, nombre));
    if (!varios && p !== sel && (PRIMERO.includes(p.c) ? z > .62 : z > 2.4)) {        // rótulo fijo solo si cabe
      const w = nombre.length * 3.6 + 9, x = g.x * z, y = g.y * z + tam / 2 + 6;
      if (!ocupado(x, y, w, 9, g)) { puestos.push([x, y, w]); e.classList.add("rotulo"); }
    }
    return e;
  }));
  if (foco) [...pines.children].find(e => e._g.ps[0].id === foco)?.focus({ preventScroll: true });
}
const tocaPin = g => {
  if (pone) return;
  const p = g.ps[0];
  if (g.ps.length > 1) {
    const xs = g.ps.map(q => q.x * ANCHO), ys = g.ps.map(q => q.y * ALTO), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    let cerca = 1e9;
    for (const a of g.ps) for (const b of g.ps) if (a !== b) cerca = Math.min(cerca, CALC.distancia(a, b));
    const caben = Math.min((W - 120) / Math.max(20, Math.max(...xs) - Math.min(...xs)), (libre() - 130) / Math.max(20, Math.max(...ys) - Math.min(...ys)));
    if (z > ZMAX * .95) return seccion !== "ruta" && muestraLista(g.ps);
    return volar(mx, my, Math.min(ZMAX, Math.max(z * 1.7, Math.min(62 / cerca, caben))));
  }
  if (conRuta()) return tocaParada(p);
  if (seccion === "ruta") {
    if (p.c !== "ingrediente") return;
    ruta.fijos.has(p.id) ? ruta.fijos.delete(p.id) : ruta.fijos.add(p.id);
    return refresca();
  }
  if (z < 1.3 && dentroDe(p)) { const ps = puntos.filter(dentroDe(p)); if (ps.length) { encuadra(ps, 2.8); return; } }
  abreFicha(p);
};

// ======================== Panel ========================
let hoja = "baja", arrastre = null;
const altos = () => { const t = MOVIL.matches ? H : 0; return { baja: 204, media: Math.max(250, Math.round(t * .47)), alta: Math.max(300, t - 74) }; };
const altoHoja = () => MOVIL.matches ? altos()[hoja] : 0;
function ponHoja(h) {
  hoja = h; document.body.classList.toggle("baja", h === "baja"); document.body.classList.toggle("alta", h === "alta");
  document.documentElement.style.setProperty("--alto", altoHoja() + "px");
  $("asa").setAttribute("aria-expanded", h !== "baja");
}
$("asa").onpointerdown = e => { $("asa").setPointerCapture(e.pointerId); arrastre = { y: e.clientY, h: altoHoja(), d: 0 }; };
$("asa").onpointermove = e => {
  if (!arrastre) return;
  arrastre.d = arrastre.y - e.clientY;
  if (Math.abs(arrastre.d) > 5) { $("panel").classList.add("arrastra"); document.documentElement.style.setProperty("--alto", Math.min(altos().alta, Math.max(90, arrastre.h + arrastre.d)) + "px"); }
};
$("asa").onpointerup = $("asa").onpointercancel = () => {
  if (!arrastre) return;
  const { h, d } = arrastre, a = altos(), orden = ["baja", "media", "alta"];
  arrastre = null; $("panel").classList.remove("arrastra");
  ponHoja(Math.abs(d) < 6 ? (hoja === "media" ? "baja" : "media") : orden.reduce((m, k) => Math.abs(a[k] - h - d * 1.3) < Math.abs(a[m] - h - d * 1.3) ? k : m));
  pinta();
};
$("asa").onclick = e => { if (!e.detail) ponHoja(hoja === "baja" ? "media" : "baja"); };

const PESTANA = { ficha: "mapa", editar: "mapa", ayuda: "" };
const subido = {};               // por dónde iba cada sección
const abre = (s, alto) => {
  subido[seccion] = $("cuerpo").scrollTop;
  const cambia = s !== seccion;
  if (!["ficha", "editar", "ayuda"].includes(seccion)) anterior = seccion;
  if (pone && s !== "editar") dejaDePoner();
  seccion = s;
  if (s !== "ficha" && s !== "editar") sel = null;
  for (const e of document.querySelectorAll("section")) e.hidden = e.dataset.seccion !== s;
  for (const b of $("pestanas").children) b.toggleAttribute("aria-current", b.dataset.ir === (PESTANA[s] ?? s));
  if (alto) ponHoja(alto);
  refresca();
  if (cambia) $("cuerpo").scrollTop = ["ficha", "editar", "ayuda"].includes(s) ? 0 : subido[s] || 0;
};
$("pestanas").onclick = e => {
  const s = e.target.closest("button")?.dataset.ir;
  if (!s) return;
  if (s === seccion && MOVIL.matches) return ponHoja(hoja === "baja" ? "media" : "baja"), pinta();
  abre(s, { mapa: "baja", ruta: "media", ventas: "alta", plantas: "alta" }[s]);
  if (s === "ruta" && conRuta()) irA(siguiente() || punto(ruta.pasos.at(-1)));
};
$("b-ayuda").onclick = () => seccion === "ayuda" ? abre(anterior) : abre("ayuda", "alta");
$("a-volver").onclick = () => abre(anterior, anterior === "mapa" ? "baja" : undefined);
// Vuelve a dibujar lo que depende de los datos o del estado
const refresca = () => {
  $("anadir").hidden = !EDITA || seccion !== "mapa" && !pone;
  ({ mapa: pintaMapa, ruta: pintaRuta, ventas: pintaVentas, plantas: pintaPlantas, ficha: pintaFicha })[seccion]?.();
  pintaLinea(); pintaPines();
};
const avisa = (t, deshacer) => {
  clearTimeout(avisa.t);
  $("aviso").hidden = !t; $("aviso").firstChild.textContent = t || ""; $("aviso").lastChild.hidden = !deshacer;
  if (t) avisa.t = setTimeout(() => $("aviso").hidden = true, deshacer ? 9000 : 4000);
};
for (const b of document.querySelectorAll("[data-borra]")) b.onclick = () => { const i = $(b.dataset.borra); i.value = ""; i.dispatchEvent(new Event("input")); i.focus(); };

// ---------- Mapa: buscador, ingredientes y capas ----------
const ficheIngrediente = (i, marcado, alTocar) => {
  const b = nodo("button", { type: "button", onclick: alTocar }, dibujo(i.p), nodo("span", {}, i.n));
  b.dataset.k = i.k; b.setAttribute("aria-pressed", marcado);
  return b;
};
const rehaz = (caja, hijos) => {       // cambia el contenido sin perder el foco del teclado
  const k = caja.contains(document.activeElement) && document.activeElement.dataset.k;
  caja.replaceChildren(...hijos);
  if (k) [...caja.querySelectorAll("[data-k]")].find(e => e.dataset.k === k)?.focus({ preventScroll: true });
};
const filaLugar = p => nodo("li", {}, nodo("button", { type: "button", onclick: () => abreFicha(p, true) }, dibujo(p), nodo("span", {}, nodo("strong", {}, p.n), p.t ? nodo("small", {}, p.t) : null)));
const filtraPor = k => {
  filtro.has(k) ? filtro.delete(k) : filtro.add(k);
  if (texto) { texto = $("busca").value = ""; }
  refresca();
  if (filtro.size) encuadra(puntos.filter(p => filtro.has(claseDe(p))));
};
const pintaMapa = () => {
  const l = ingredientes(), t = texto.trim();
  for (const k of filtro) if (!l.some(i => i.k === k)) filtro.delete(k);
  $("busca").nextElementSibling.hidden = !texto;
  $("resultados").hidden = !t; $("explora").hidden = !!t;
  if (t) {
    const b = buscados(), caja = $("resultados");
    caja.replaceChildren();
    if (b.ingr.length) caja.append(nodo("div", { className: "rejilla" }, ...b.ingr.slice(0, 8).map(i => ficheIngrediente(i, false, () => filtraPor(i.k)))));
    if (b.lugares.length) caja.append(nodo("ul", { className: "lista" }, ...b.lugares.slice(0, 60).map(filaLugar)));
    if (!caja.firstChild) caja.append(nodo("p", { className: "vacio" }, "No hay nada con ese nombre. Prueba con otra palabra."));
    return;
  }
  const MAX = 12;
  rehaz($("rejilla"), l.filter((i, n) => todosIngr || n < MAX || filtro.has(i.k)).map(i => ficheIngrediente(i, filtro.has(i.k), () => filtraPor(i.k))));
  $("mas").hidden = l.length <= MAX; $("mas").textContent = todosIngr ? "Ver menos" : `Ver los ${l.length}`; $("mas").setAttribute("aria-expanded", todosIngr);
  const f = l.filter(i => filtro.has(i.k));
  $("quita").hidden = $("resumen").hidden = !f.length;
  $("resumen").textContent = f.map(i => `${i.n}: ${i.total} en ${plural(i.sitios, "sitio", "sitios")}`).join(" · ");
  // Conseguidos: solo aparece si queda algo por conseguir
  const faltan = puntos.filter(p => !p.d).length;
  if (!faltan) soloFaltan = false;
  $("progreso").hidden = !faltan;
  $("progreso").firstChild.textContent = `Llevas ${puntos.length - faltan} de ${puntos.length} sitios`;
  $("progreso").lastChild.textContent = soloFaltan ? "Ver todo" : faltan === 1 ? "Ver el que falta" : `Ver los ${faltan} que faltan`;
  // Capas
  const interruptor = (nombre, si, alCambiar) => { const i = nodo("input", { type: "checkbox", className: "interruptor", checked: si, onchange: alCambiar }); i.setAttribute("role", "switch"); i.setAttribute("aria-label", "Mostrar " + nombre); i.dataset.k = "i" + nombre; return i; };
  const capas = Object.keys(TIPOS).map(c => {
    const ps = puntos.filter(p => tipoDe(p) === c);
    if (!ps.length) return null;
    const muestra = { ...ps.find(p => c !== "peligro" || /lobo/i.test(p.n)) || ps[0] }, abierta = abiertas.has(c);
    const b = nodo("button", { type: "button", className: "abre", onclick: () => { abierta ? abiertas.delete(c) : abiertas.add(c); pintaMapa(); } }, dibujo(muestra), nodo("span", {}, TIPOS[c][0] + " ", nodo("b", {}, String(ps.length))));
    b.insertAdjacentHTML("beforeend", '<svg class="flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
    b.setAttribute("aria-expanded", abierta); b.dataset.k = "a" + c;
    return nodo("li", {}, nodo("div", {}, b, interruptor(TIPOS[c][0], !apagadas.has(c), () => {
      apagadas.has(c) ? apagadas.delete(c) : apagadas.add(c);
      mem.pon("mapaOff", [...apagadas]); pintaPines();
    })), abierta ? nodo("ul", { className: "lista" }, ...ps.sort((a, b) => a.n.localeCompare(b.n, "es")).map(filaLugar)) : null);
  }).filter(Boolean);
  const nombre = "Bosque Prohibido y tren";
  const zonas = nodo("div", {}, nodo("span", { className: "abre", style: "display:flex;align-items:center;gap:11px;flex:1;min-height:50px;font-weight:500", innerHTML: '<svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true"><rect x="4" y="6" width="26" height="22" rx="7" fill="#06201a" stroke="#ff6a52" stroke-width="2.500" stroke-dasharray="5 4"/></svg>' + nombre }), interruptor(nombre, verZonas, e => { verZonas = e.target.checked; try { localStorage.zonas2 = verZonas ? "si" : "no"; } catch { } ponZonas(); }));
  rehaz($("capas"), [...capas, nodo("li", {}, zonas)]);
};
let verZonas = true;
try { verZonas = localStorage.zonas2 !== "no"; } catch { }
const ponZonas = () => $("zonas").style.display = verZonas ? "" : "none";
ponZonas();
// Sitios tan juntos que ni de cerca se separan
const muestraLista = ps => {
  abre("mapa", "media");
  $("explora").hidden = true; $("resultados").hidden = false;
  const v = nodo("button", { type: "button", className: "volver", onclick: () => pintaMapa() }, "Volver");
  $("resultados").replaceChildren(v, nodo("h2", {}, "Aquí hay"), nodo("ul", { className: "lista" }, ...ps.map(filaLugar)));
};
$("busca").oninput = e => {
  texto = e.target.value;
  if (texto.trim() && MOVIL.matches && hoja === "baja") ponHoja("media");
  refresca();
};
$("busca").onkeydown = e => { if (e.key === "Enter" && texto.trim()) { e.preventDefault(); $("resultados").querySelector("button")?.click(); e.target.blur(); } };
$("quita").onclick = () => { filtro.clear(); refresca(); verTodo(); };
$("mas").onclick = () => { todosIngr = !todosIngr; pintaMapa(); };
$("progreso").lastChild.onclick = () => { soloFaltan = !soloFaltan; filtro.clear(); refresca(); soloFaltan ? encuadra(puntos.filter(p => !p.d)) : verTodo(); };

// ---------- Ficha ----------
const GUIAS = [[/lobo/i, [["Cómo pelear", "Si te embiste desde lejos, lánzale Depulso. De cerca, bloquea con Protego y contraataca. Atacan en manada."], ["Cuáles hay", "Lobo oscuro (Dark Mongrel): el más común.\nLobo normal (Mongrel): menos común.\nLobo blanco (The White Wolf): jefe de pelo blanco.\nEl Grim (The Grim): jefe, comparte guarida con el lobo blanco."], ["Dónde buscar más", "Guaridas en el valle de Hogsmeade, Lower Hogsfield y Cragcroft, y también en el Bosque Prohibido. Es así en el juego normal; en el servidor puede cambiar."]]]];
const abreFicha = (p, acerca) => {
  sel = p; abre("ficha", "media");
  const nz = Math.max(z, zNecesario(p) * 1.25, acerca ? 1.1 : 0);
  if (acerca || nz > z || !seVe(p)) volar(p.x * ANCHO, p.y * ALTO, nz);
};
const cierraFicha = () => abre(anterior, anterior === "mapa" ? "baja" : anterior === "ruta" ? "media" : "alta");
const pintaFicha = () => {
  const p = sel;
  if (!p) return;
  const iguales = puntos.filter(q => claseDe(q) === claseDe(p)), cuenta = /^(ingrediente|peligro|criatura|secreto)$/.test(p.c) && !/^animales m/i.test(p.n);
  const filtrable = ingredientes().find(i => i.k === claseDe(p));
  $("f-dibujo").replaceChildren(dibujo(p));
  $("f-nombre").textContent = p.n.replace(/\s*\(hay \d+\)/i, "");
  $("f-tipo").textContent = TIPOS[tipoDe(p)][1] + (p.d ? "" : ", pendiente");
  $("f-nota").textContent = p.t || ""; $("f-nota").hidden = !p.t;
  $("f-cuenta").hidden = !cuenta;
  $("f-cuenta").textContent = (/hay \d/i.test(p.t || "") ? "" : `Aquí hay ${cantidad(p)}. `) + (iguales.length < 2 ? "Es el único sitio en el mapa." : `En todo el mapa hay ${iguales.reduce((s, q) => s + cantidad(q), 0)}, en ${iguales.length} sitios.`);
  const g = (p.c === "peligro" || p.c === "criatura") && GUIAS.find(x => x[0].test(p.n));
  $("f-guia").replaceChildren(...(g ? g[1].flatMap(([t, d]) => [nodo("h3", {}, t), nodo("p", {}, d)]) : []));
  $("f-solo").hidden = !filtrable || iguales.length < 2;
  if (filtrable) { $("f-solo").textContent = "Ver todos los sitios"; $("f-solo").onclick = () => { filtro.clear(); abre("mapa", "baja"); filtraPor(filtrable.k); }; }
  $("f-editar").hidden = !EDITA;
};
$("f-volver").onclick = () => cierraFicha();
$("f-editar").onclick = () => abreEditor(sel);

// ---------- Editar (solo en tu ordenador) ----------
const INDICA = { nuevo: "Toca en el mapa dónde va el lugar", mover: "Toca el sitio nuevo", salida: "Toca en el mapa desde dónde sales" };
const empiezaAPoner = modo => { pone = modo; mapa.classList.add("pone"); $("indicacion").textContent = INDICA[modo]; $("indicacion").hidden = false; $("anadir").textContent = modo === "nuevo" ? "Cancelar" : "Agregar lugar"; if (MOVIL.matches) ponHoja("baja"); };
const dejaDePoner = () => { pone = null; mapa.classList.remove("pone"); $("indicacion").hidden = true; $("anadir").textContent = "Agregar lugar"; };
const ponEn = (x, y) => {
  const modo = pone;
  if (x < -600 / ANCHO || x > 2690 / ANCHO || y < -270 / ALTO || y > 3920 / ALTO) return;
  dejaDePoner();
  if (modo === "salida") { ruta.ini = { x, y }; ruta.nIni = "mapa"; ponHoja("media"); return refresca(); }
  if (modo === "nuevo") return abreEditor({ x, y, n: "", c: "ingrediente", t: "", d: true });
  Object.assign(sel, { x, y }); ponHoja("media"); refresca();
};
$("anadir").onclick = () => pone ? dejaDePoner() : empiezaAPoner("nuevo");
$("e-c").append(...Object.keys(TIPOS).map(c => new Option(TIPOS[c][1], c)));
const abreEditor = p => {
  sel = { ...p, _clase: null }; abre("editar", "media");
  $("e-titulo").textContent = p.id ? "Editar lugar" : "Lugar nuevo";
  $("e-n").value = p.n; $("e-c").value = tipoDe(p); $("e-t").value = p.t || ""; $("e-d").checked = !!p.d; $("e-mas").hidden = !p.id;
  if (!TACTIL && !p.id) $("e-n").focus();
};
const cierraEditor = () => { const p = sel?.id && punto(sel.id); p ? abreFicha(p) : abre("mapa", "baja"); };
$("editor").oninput = () => { Object.assign(sel, { n: $("e-n").value, c: $("e-c").value, t: $("e-t").value, d: $("e-d").checked, _clase: null }); pintaPines(); };
$("e-cancelar").onclick = cierraEditor;
$("e-mover").onclick = () => empiezaAPoner("mover");
const guardando = async (f, bien, deshacer) => { try { await f(); avisa(bien, deshacer); return true; } catch { avisa("No se pudo guardar. Revisa tu conexión e inténtalo otra vez."); } };
$("editor").onsubmit = async e => {
  e.preventDefault();
  if (!sel?.n.trim() || !escribe) return;
  const p = { ...limpio(sel), id: sel.id || crypto.randomUUID() };
  $("e-guardar").disabled = true;
  if (await guardando(() => escribe.pon(p), "Guardado")) { puntos = puntos.filter(q => q.id !== p.id).concat(p); abreFicha(p); }
  $("e-guardar").disabled = false;
};
$("e-borrar").onclick = async () => {
  const p = punto(sel?.id);
  if (!p || !escribe) return;
  if (await guardando(() => escribe.quita(p.id), `Borraste «${p.n}»`, true)) { borrado = p; puntos = puntos.filter(q => q !== p); abre("mapa", "baja"); }
};
$("aviso").lastChild.onclick = async () => {
  const p = borrado && { ...limpio(borrado), id: borrado.id };
  if (p && await guardando(() => escribe.pon(p), "Recuperado")) { borrado = null; puntos = puntos.filter(q => q.id !== p.id).concat(p); refresca(); }
};
if (EDITA) $("copia").hidden = false;
$("copia").onclick = () => {
  const l = puntos.map(({ _clase, ...p }) => p), a = nodo("a", { href: URL.createObjectURL(new Blob([JSON.stringify(l, null, 1)], { type: "application/json" })), download: "mapa-copia.json" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// Botones − y + (si se dejan apretados, siguen)
const pasos = ({ valor, min, max, nombre, alCambiar }) => {
  const menos = nodo("button", { type: "button" }, "−"), mas = nodo("button", { type: "button" }, "+"), caja = nodo("input", { type: "number", inputMode: "numeric", min, max, placeholder: "0" });
  const pon = (v, escribiendo) => { valor = Math.max(min, Math.min(max, Math.floor(v) || 0)); if (!escribiendo) caja.value = valor || ""; menos.disabled = valor <= min; mas.disabled = valor >= max; };
  const cambia = (v, esc) => { pon(v, esc); alCambiar(valor); };
  menos.setAttribute("aria-label", "Quitar uno de " + nombre); mas.setAttribute("aria-label", "Sumar uno de " + nombre); caja.setAttribute("aria-label", "Cuántos de " + nombre);
  for (const [b, s] of [[menos, -1], [mas, 1]]) {
    let t = 0, seguido = false;
    const fin = () => { clearTimeout(t); t = 0; };
    b.onpointerdown = e => { if (e.button) return; seguido = false; let n = 0; const r = () => { seguido = true; n++; cambia(valor + s); t = setTimeout(r, n > 12 ? 35 : n > 4 ? 80 : 150); }; fin(); t = setTimeout(r, 450); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = fin;
    b.oncontextmenu = e => e.preventDefault();
    b.onclick = () => { seguido ? seguido = false : cambia(valor + s); };
  }
  caja.onfocus = () => caja.select(); caja.oninput = () => cambia(+caja.value, true); caja.onblur = () => pon(valor);
  pon(valor);
  return nodo("div", { className: "pasos" }, menos, caja, mas);
};

// ======================== Ruta ========================
const guardaRuta = () => mem.pon("mapaRuta", ruta.pasos.length ? { pasos: ruta.pasos, hechos: [...ruta.hechos], salt: [...ruta.salt], ini: ruta.ini, q: [...ruta.q], flu: ruta.flu, vuelve: ruta.vuelve, nIni: ruta.nIni } : null);
const chimeneas = () => ruta.flu ? puntos.filter(p => p.c === "viaje") : [];
const recogibles = () => {
  const m = new Map();
  for (const p of puntos) if (p.c === "ingrediente") {
    const k = claveNombre(p), n = nombreCorto(p.n), e = m.get(k) || { k, n, p, L: [], T: 0 };
    if (n.length > e.n.length) e.n = n;
    e.L.push(p); e.T += cantidad(p); m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.L.length - a.L.length || a.n.localeCompare(b.n, "es"));
};
const siguiente = () => ruta.pasos.map(punto).find(p => p && !ruta.hechos.has(p.id));
const tramos = () => {
  const ps = ruta.pasos.map(punto).filter(Boolean), ch = chimeneas(), l = [];
  let a = ruta.ini;
  for (const b of ps) { if (a) l.push({ a, b, hecho: ruta.hechos.has(b.id), ...CALC.tramo(a, b, ch) }); a = b; }
  const o = ruta.ini || ps[0];
  if (ruta.vuelve && a && o && a !== o) l.push({ a, b: o, fin: true, ...CALC.tramo(a, o, ch) });
  return l;
};
function pintaLinea() {
  let h = "";
  if (conRuta()) {
    const sig = siguiente(), pt = p => `${(p.x * ANCHO).toFixed(1)} ${(p.y * ALTO).toFixed(1)}`;
    const une = (a, b, c) => { h += `<path class="borde ${c}" d="M${pt(a)}L${pt(b)}"/><path class="${c}" d="M${pt(a)}L${pt(b)}"/>`; };
    for (const t of tramos().reverse()) {
      const c = t.hecho ? "hecho" : t.b === sig && !t.fin ? "ya" : "luego";
      if (t.f) { une(t.a, t.f, c); une(t.f, t.g, "flu " + (t.hecho ? "hecho" : "")); une(t.g, t.b, c); } else une(t.a, t.b, c);
    }
    if (ruta.ini) { const [x, y] = pt(ruta.ini).split(" "); h += `<circle cx="${x}" cy="${y}"/>`; }
  }
  $("linea").innerHTML = h;
}
const cuentas = ps => {
  const m = new Map();
  for (const p of ps) if (!ruta.salt.has(p.id)) { const k = claveNombre(p), e = m.get(k) || { n: nombreCorto(p.n), T: 0, H: 0 }; e.T += cantidad(p); if (ruta.hechos.has(p.id)) e.H += cantidad(p); m.set(k, e); }
  const l = [...m.values()];
  return { l, T: l.reduce((s, e) => s + e.T, 0), H: l.reduce((s, e) => s + e.H, 0) };
};
const pintaRuta = () => {
  const guia = conRuta();
  $("r-elige").hidden = guia; $("r-guia").hidden = !guia;
  if (guia) return pintaGuia();
  const l = recogibles();
  for (const k of ruta.q.keys()) if (!l.some(i => i.k === k)) ruta.q.delete(k);
  for (const k of ruta.fijos) if (!punto(k)) ruta.fijos.delete(k);
  rehaz($("r-rejilla"), l.map(i => ficheIngrediente(i, ruta.q.has(i.k), () => { ruta.q.has(i.k) ? ruta.q.delete(i.k) : ruta.q.set(i.k, i.T); refresca(); })));
  $("r-cantidades").replaceChildren(...l.filter(i => ruta.q.has(i.k)).map(i => {
    const p = pasos({ valor: Math.min(i.T, ruta.q.get(i.k)), min: 1, max: i.T, nombre: i.n, alCambiar: v => ruta.q.set(i.k, v) });
    p.append(nodo("small", {}, `de ${i.T}`));
    return nodo("li", {}, nodo("span", {}, i.n), p);
  }));
  const n = ruta.fijos.size;
  $("r-fijos").hidden = !n; $("r-fijos").firstElementChild.textContent = `Elegiste ${plural(n, "sitio", "sitios")} en el mapa.`;
  const s = $("r-inicio");
  s.replaceChildren(new Option("Donde más convenga", ""), new Option(ruta.nIni === "mapa" ? "El punto que marqué" : "Marcar en el mapa…", "mapa"));
  for (const [nombre, c] of [["Red Flu", "viaje"], ["Lugares", "lugar"]]) {
    const ps = puntos.filter(p => p.c === c).sort((a, b) => a.n.localeCompare(b.n, "es"));
    if (ps.length) s.append(nodo("optgroup", { label: nombre }, ...ps.map(p => new Option(p.n, p.id))));
  }
  s.value = ruta.nIni; if (s.selectedIndex < 0) { s.value = ruta.nIni = ""; ruta.ini = null; }
  $("r-flu").checked = ruta.flu; $("r-vuelve").checked = ruta.vuelve;
  $("r-empezar").disabled = !ruta.q.size && !n; $("r-empezar").textContent = ruta.q.size || n ? "Empezar la ruta" : "Elige qué recoger";
};
const pintaGuia = () => {
  const ps = ruta.pasos.map(punto).filter(Boolean), sig = siguiente(), c = cuentas(ps), ts = tramos(), caja = $("r-parada");
  const flu = p => ts.find(t => t.b === p && !t.fin && t.f);
  if (sig) {
    const f = flu(sig);
    caja.replaceChildren(
      nodo("div", { className: "quien" }, dibujo(sig), nodo("div", {}, nodo("small", {}, `Parada ${ps.indexOf(sig) + 1} de ${ps.length}`), nodo("h2", {}, sig.n.replace(/\s*\(hay \d+\)/i, "")))),
      nodo("p", {}, nodo("strong", {}, `Aquí recoges ${cantidad(sig)}. `), (f ? `Toma ${f.f.n} hasta ${f.g.n}. ` : "") + (sig.t || "")),
      nodo("div", { className: "fila" }, nodo("button", { type: "button", className: "fuerte", onclick: () => avanza(true) }, "Lo recogí"), nodo("button", { type: "button", onclick: () => avanza(false) }, "Saltar"), nodo("button", { type: "button", onclick: () => irA(sig) }, "Ver en el mapa")));
  } else caja.replaceChildren(nodo("h2", {}, "¡Ruta completa!"), nodo("p", {}, `Pasaste por las ${ps.length} paradas y sacaste ${c.H} en total.`));
  $("r-avance").max = ps.length || 1; $("r-avance").value = ps.filter(p => ruta.hechos.has(p.id)).length;
  $("r-total").textContent = `Llevas ${c.H} de ${c.T}` + (c.l.length > 1 ? ": " + c.l.map(e => `${e.n} ${e.H}/${e.T}`).join(", ") : "") + ".";
  $("r-lista").className = "lista";
  rehaz($("r-lista"), ps.map((p, i) => {
    const ya = ruta.hechos.has(p.id), f = flu(p), nota = (f ? `Por Red Flu: ${f.f.n} → ${f.g.n}. ` : "") + (p.t || "");
    const m = nodo("button", { type: "button", className: "hecho", onclick: () => { ruta.salt.delete(p.id); ya ? ruta.hechos.delete(p.id) : ruta.hechos.add(p.id); guardaRuta(); refresca(); } }, ya ? "✓" : "");
    m.dataset.k = p.id; m.setAttribute("aria-pressed", ya); m.setAttribute("aria-label", (ya ? "Desmarcar: " : "Marcar como recogido: ") + p.n);
    return nodo("li", { className: p === sig ? "ahora" : ya ? "hecha" : "" }, nodo("button", { type: "button", className: "ir", onclick: () => tocaParada(p) }, dibujo(p), nodo("span", {}, nodo("strong", {}, `${i + 1}. ${p.n.replace(/\s*\(hay (\d+)\)/i, " ×$1")}`), nota ? nodo("small", {}, nota) : null)), m);
  }));
};
const irA = p => p && volar(p.x * ANCHO, p.y * ALTO, Math.max(.9, z));
const avanza = recogido => {
  const p = siguiente();
  if (!p) return;
  ruta.hechos.add(p.id); if (!recogido) ruta.salt.add(p.id);
  guardaRuta(); refresca(); $("cuerpo").scrollTop = 0;
  siguiente() ? irA(siguiente()) : encuadra(ruta.pasos.map(punto).filter(Boolean));
};
const tocaParada = p => {
  if (ruta.pasos.includes(p.id) && !ruta.hechos.has(p.id) && p !== siguiente()) {      // ir antes a esta: se reordena lo que falta
    const hechas = ruta.pasos.filter(k => ruta.hechos.has(k)), faltan = ruta.pasos.filter(k => !ruta.hechos.has(k) && k !== p.id).map(punto).filter(Boolean);
    ruta.pasos = [...hechas, p.id, ...CALC.mejorRuta(faltan.map(q => [[q], cantidad(q)]), p, false, chimeneas()).map(q => q.id)];
    guardaRuta(); refresca(); $("cuerpo").scrollTop = 0;
  }
  irA(p);
};
$("r-inicio").onchange = e => {
  const v = e.target.value, p = punto(v);
  if (v === "mapa") { ruta.nIni = ""; ruta.ini = null; return empiezaAPoner("salida"); }
  if (pone) dejaDePoner();
  ruta.nIni = v; ruta.ini = p ? { x: p.x, y: p.y } : null;
};
$("r-flu").onchange = e => ruta.flu = e.target.checked;
$("r-vuelve").onchange = e => ruta.vuelve = e.target.checked;
$("r-fijos").lastElementChild.onclick = () => { ruta.fijos.clear(); refresca(); };
$("r-empezar").onclick = () => {
  if (pone) return avisa(INDICA.salida);
  const l = recogibles(), fijos = [...ruta.fijos].map(punto).filter(Boolean), g = [];
  for (const [k, n] of ruta.q) {
    const i = l.find(x => x.k === k);
    if (!i) continue;
    const resto = i.L.filter(p => !ruta.fijos.has(p.id)), falta = Math.min(n, i.T) - i.L.filter(p => ruta.fijos.has(p.id)).reduce((s, p) => s + cantidad(p), 0);
    if (falta > 0 && resto.length) g.push([resto, falta]);
  }
  for (const p of fijos) g.push([[p], cantidad(p)]);
  ruta.pasos = CALC.mejorRuta(g, ruta.ini, ruta.vuelve, chimeneas()).map(p => p.id);
  ruta.hechos = new Set(); ruta.salt = new Set();
  guardaRuta(); refresca(); $("cuerpo").scrollTop = 0; ponHoja("media");
  verRuta();
};
const verRuta = () => encuadra([...ruta.pasos.map(punto).filter(Boolean), ...ruta.ini ? [ruta.ini] : []]);
$("r-todo").onclick = verRuta;
$("r-otra").onclick = () => { Object.assign(ruta, { pasos: [], hechos: new Set(), salt: new Set(), fijos: new Set() }); guardaRuta(); refresca(); $("cuerpo").scrollTop = 0; verTodo(); };

// ======================== Ventas ========================
const tengo = {};
let hoy = false;
const vendibles = () => CALC.PRODUCTOS.filter(p => (EDITA || !p.soloDueno) && CALC.recomendado(p));
const cosas = () => {
  const l = vendibles().map(p => ({ k: p.n, n: p.corto, p, dibuja: () => recorteDe(p.n), primera: CALC.galeones(Math.max(...p.t.map(t => t ? t[0] : 0))), q: CALC.sinAcentos([p.corto, p.n, p.sinonimos].join(" ")) }));
  const pociones = CALC.POCIONES.tipos.map(([t, precio, color], i) => ({ k: "poc " + t, n: "Wiggenweld " + t.toLowerCase(), i, dibuja: () => frasco(color), primera: CALC.galeones(precio), q: CALC.sinAcentos(`wiggenweld ${t} pocion pociones`) }));
  return [...l.filter(c => CALC.esFacil(c.p)).sort((a, b) => CALC.FACILES.indexOf(a.k) - CALC.FACILES.indexOf(b.k)), ...pociones, ...l.filter(c => !CALC.esFacil(c.p))];
};
const tiendaEnMapa = i => puntos.find(p => CALC.TIENDAS[i].busca.test(p.n));
const pintaVentas = () => {
  $("v-tengo").setAttribute("aria-pressed", !hoy); $("v-hoy").setAttribute("aria-pressed", hoy);
  $("v-a").hidden = hoy; $("v-b").hidden = !hoy;
  if (hoy) pintaHoy();
  else {
    $("v-lista").replaceChildren(...cosas().map(c => {
      const li = nodo("li", {}, c.dibuja(), nodo("label", {}, c.n, nodo("small")), pasos({ valor: tengo[c.k] || 0, min: 0, max: 999, nombre: c.n, alCambiar: v => { tengo[c.k] = v; pintaReparto(); } }));
      li._c = c; li.dataset.q = c.q;
      return li;
    }));
    pintaReparto();
  }
  filtraVentas();
};
const pintaReparto = () => {
  const porTienda = CALC.TIENDAS.map((t, i) => ({ t, i, gana: 0, l: [] })), sobra = [], saca = {};
  const poc = CALC.reparteWiggenweld(CALC.POCIONES.tipos.map(t => tengo["poc " + t[0]] || 0));
  for (const c of cosas()) {
    const n = tengo[c.k] || 0;
    if (!n) continue;
    let vende, reparto, gana;
    if (c.p) { vende = Math.min(n, CALC.recomendado(c.p)); reparto = CALC.reparte(c.p, vende); gana = reparto.map((m, i) => m ? CALC.galeones(CALC.pagan(c.p.t[i], m)) : 0); }
    else ({ vendidas: vende, reparto, gana } = poc[c.i]);
    saca[c.k] = gana.reduce((a, b) => a + b, 0);
    reparto.forEach((m, i) => { if (m) { porTienda[i].gana += gana[i]; porTienda[i].l.push([c, m, gana[i]]); } });
    if (n > vende) sobra.push([c, n - vende]);
  }
  for (const li of $("v-lista").children) { const c = li._c, s = saca[c.k]; li.classList.toggle("si", s != null); li.querySelector("small").textContent = s == null ? `La primera: ${c.primera} gal.` : `Te dan ${s} gal.`; }
  const total = porTienda.reduce((s, t) => s + t.gana, 0), hay = Object.keys(saca).length > 0;
  const fila = ([c, n]) => nodo("li", {}, c.dibuja(), c.n, nodo("span", {}, "×" + n));
  $("v-cero").hidden = $("v-total").hidden = !hay;
  $("v-total").replaceChildren(nodo("span", {}, "Ganas ", nodo("b", {}, String(total)), " galeones"), nodo("span", {}, "¿A dónde voy?"));
  $("v-tiendas").replaceChildren(...porTienda.filter(t => t.l.length).sort((a, b) => b.gana - a.gana).map(({ t, i, gana, l }) => {
    const p = tiendaEnMapa(i);
    return nodo("div", { className: "tienda" }, nodo("h3", {}, t.n), nodo("p", {}, t.donde), nodo("ul", {}, ...l.sort((a, b) => b[2] - a[2]).map(fila)),
      nodo("div", { className: "fila" }, nodo("b", {}, gana + " galeones"), p ? nodo("button", { type: "button", onclick: () => abreFicha(p, true) }, "Ver en el mapa") : null));
  }), ...(sobra.length ? [nodo("div", { className: "tienda" }, nodo("h3", {}, "Guárdalo para mañana"), nodo("p", {}, "Hoy ya pagan muy poco por esto."), nodo("ul", {}, ...sobra.map(fila)))] : []),
  ...(hay ? [] : [nodo("p", { className: "suave" }, "Pon cuántos tienes de cada cosa y aquí sale a qué tienda ir.")]));
};
const pintaHoy = () => {
  const gana = p => CALC.ganancia(p, CALC.reparte(p, CALC.recomendado(p))), todo = p => CALC.ganancia(p, p.t.map(t => t && t[1] || 0));
  const l = vendibles().map(p => [p, gana(p)]).sort((a, b) => b[1] - a[1]), ingr = ingredientes();
  const tarjeta = ([p, g]) => {
    const r = CALC.recomendado(p), cupo = CALC.cupoTotal(p), resto = cupo - r, enMapa = ingr.find(i => i.k === "f" + numRecorte(p.n));
    const caja = nodo("li", { className: "cosa" }, nodo("h3", {}, recorteDe(p.n), p.corto),
      nodo("dl", {}, nodo("div", { className: "recomendado" }, nodo("dt", {}, `Recomendado: vende ${r}`), nodo("dd", {}, nodo("b", {}, g + " gal."))), resto > 0 ? nodo("div", {}, nodo("dt", {}, `Todo lo que piden: ${cupo}`), nodo("dd", {}, nodo("b", {}, todo(p) + " gal."))) : null),
      resto > 0 ? nodo("p", {}, `Guarda las otras ${resto}: hoy te dan ${todo(p) - g} gal. y mañana ${CALC.ganancia(p, CALC.reparte(p, resto))}.`) : null);
    CALC.reparte(p, r).map((n, i) => [n, i, n ? CALC.pagan(p.t[i], n) : 0]).sort((a, b) => b[2] - a[2]).forEach(([n, i, s]) => {
      if (!n) return;
      const m = tiendaEnMapa(i);
      caja.append(nodo("button", { type: "button", className: "lugar", disabled: !m, onclick: () => abreFicha(m, true) }, CALC.TIENDAS[i].n, nodo("small", {}, `${n} por ${CALC.galeones(s)} gal.`)));
    });
    if (enMapa) caja.append(nodo("button", { type: "button", className: "enlace", onclick: () => { filtro.clear(); abre("mapa", "baja"); filtraPor(enMapa.k); } }, "Ver dónde hay"));
    caja.dataset.q = CALC.sinAcentos([p.corto, p.n, p.sinonimos].join(" "));
    return caja;
  };
  const f = l.filter(x => CALC.esFacil(x[0])), suma = g => f.reduce((s, x) => s + g(x[0]), 0), A = suma(gana), B = suma(todo), n = suma(CALC.recomendado), N = suma(CALC.cupoTotal);
  $("v-b").replaceChildren(
    nodo("li", { className: "grupo" }, nodo("h2", {}, "Fácil de conseguir"), nodo("p", { className: "suave" }, `Con ${n} cosas ganas ${A} galeones al día. Si vendes todo lo que piden son ${N} y ganas ${B}: ${N - n} cosas más por solo ${B - A} galeones. Mejor guárdalas para mañana.`)),
    ...f.map(tarjeta), nodo("li", { className: "grupo" }, nodo("h2", {}, "Difícil de conseguir"), nodo("p", { className: "suave" }, "Déjalo para después.")), ...l.filter(x => !CALC.esFacil(x[0])).map(tarjeta));
};
const filtraVentas = () => {
  const pal = CALC.sinAcentos($("v-busca").value).split(/\s+/).filter(Boolean), lista = hoy ? $("v-b") : $("v-lista");
  for (const li of lista.children) li.hidden = pal.length > 0 && !(li.dataset.q && pal.every(p => li.dataset.q.includes(p)));
  $("v-busca").nextElementSibling.hidden = !pal.length;
  $("v-nada").hidden = !pal.length || [...lista.children].some(li => !li.hidden);
};
$("v-busca").oninput = filtraVentas;
$("v-tengo").onclick = () => { hoy = false; pintaVentas(); $("cuerpo").scrollTop = 0; };
$("v-hoy").onclick = () => { hoy = true; pintaVentas(); $("cuerpo").scrollTop = 0; };
$("v-cero").onclick = () => { for (const k in tengo) delete tengo[k]; pintaVentas(); $("cuerpo").scrollTop = 0; };
$("v-total").onclick = () => $("v-donde").scrollIntoView({ behavior: QUIETO ? "auto" : "smooth" });

// ======================== Plantas ========================
let pagina = 0;
const dibujaPlanta = p => {
  const l = DIBUJOS.laminas.find(x => x[0].test(p.n.toLowerCase()));
  return l ? nodo("i", { className: "lamina", innerHTML: l[1] }) : recorteDe(numRecorte(p.n) >= 0 ? p.n : "semillas de planta");
};
const pintaPlantas = () => {
  const l = CALC.PLANTAS.filter(p => EDITA || !p.soloDueno), caja = document.querySelector("section[data-seccion=plantas]");
  const ve = n => () => { pagina = n; pintaPlantas(); $("cuerpo").scrollTop = 0; };
  if (!pagina) return caja.replaceChildren(...[["Herbología", CALC.HERBOLARIO], ["Huerto", CALC.HUERTO]].flatMap(([t, tienda]) => [nodo("h2", {}, t), nodo("p", { className: "suave" }, `Semillas en ${tienda}`),
    nodo("div", { className: "rejilla" }, ...l.map((p, i) => (p.d || CALC.HERBOLARIO) === tienda ? nodo("button", { type: "button", onclick: ve(i + 1) }, dibujaPlanta(p), nodo("span", {}, p.n), nodo("small", {}, p.semilla + " gal.")) : null))]));
  const p = l[pagina - 1], dato = (icono, t, v) => nodo("li", { className: v ? "" : "falta", innerHTML: svg(DIBUJOS.datos[icono]) }, nodo("div", {}, nodo("b", {}, t), v || "Próximamente"));
  const venta = CALC.ventaDe(p), s = CALC.siembra(p), volver = nodo("button", { type: "button", className: "volver", innerHTML: svg('<path d="M14.500 5.500L8 12l6.500 6.500"/>'), onclick: ve(0) }, "Todas las plantas");
  const e = nodo("div", { className: "planta" }, dibujaPlanta(p), nodo("h2", {}, p.n),
    nodo("ul", { className: "datos" }, dato("nivel", "Nivel de herbología", p.nivel && `Nivel ${p.nivel}`), dato("luz", "Luz", p.luz), dato("agua", "Riego", p.agua), dato("crece", "Tarda en crecer", p.min && `${p.min} minutos, menos si tienes más nivel`), dato("cosecha", "Cosecha", p.da && `Salen ${p.da} por cada semilla`), p.ojo ? dato("nota", "Consejo", p.ojo) : null),
    nodo("h3", {}, "Lo que cuesta y lo que deja"),
    nodo("ul", { className: "datos" }, dato("semilla", "Semilla", `${p.semilla} galeones, en ${p.d || CALC.HERBOLARIO}`), dato("venta", "Se vende", venta && venta.t.map((t, i) => t ? `${CALC.TIENDAS[i].n}: ${CALC.galeones(t[0])} galeones el primero${t[1] ? `, piden ${t[1]} al día` : ""}` : "").filter(Boolean).join(". "))));
  if (s) e.append(nodo("h3", {}, "Cuánto sembrar al día"),
    nodo("p", { className: "consejo" }, s.conviene ? `Lo mejor ${s.mejor === 1 ? "es 1 semilla" : `son ${s.mejor} semillas`}: vendes ${s.vendes} y te quedan ${s.queda} galeones limpios.` : "No sale a cuenta comprar la semilla para vender: cuesta lo mismo o más de lo que te pagan."),
    nodo("table", {}, nodo("thead", {}, nodo("tr", {}, ...["Siembras", "Gastas", "Te pagan", "Te queda"].map(t => nodo("th", { scope: "col" }, t)))), nodo("tbody", {}, ...s.filas.map(f => nodo("tr", { className: s.conviene && f.s === s.mejor ? "mejor" : "" }, ...[f.s, f.gastas, f.pagan, f.queda].map(v => nodo("td", {}, String(v))))))),
    nodo("p", { className: "suave consejo" }, "A veces recuperas la semilla al recolectar, y ahí ganas un poco más. Con más nivel pasa más seguido."));
  e.append(nodo("div", { className: "pasa" }, pagina > 1 ? nodo("button", { type: "button", onclick: ve(pagina - 1) }, "← " + l[pagina - 2].n) : null, pagina < l.length ? nodo("button", { type: "button", onclick: ve(pagina + 1) }, l[pagina].n + " →") : null));
  caja.replaceChildren(volver, e);
};

// ======================== Arranque ========================
let antes = "";
const carga = async () => {
  dato(await base.rpc("latido"));
  const l = dato(await base.from("puntos").select("*")), s = JSON.stringify(l);
  if (s === antes) return;
  antes = s; cargado = true;
  const eco = l.find(p => p.id === "economia");
  if (eco) CALC.ponPrecios(eco);
  puntos = l.filter(p => p.id !== "economia");
  if (seccion === "editar") return pintaPines();            // no pisar lo que se está escribiendo
  if (seccion === "ficha") { sel = punto(sel.id); if (!sel) return abre("mapa"); }
  refresca();
};
escribe = EDITA && {
  pon: async p => { dato(await base.from("puntos").upsert(p)); antes = ""; },
  quita: async id => { dato(await base.from("puntos").delete().eq("id", id)); antes = ""; }
};
base = supabase.createClient();
ponHoja("baja"); abre("mapa");
carga().catch(() => avisa("No se pudieron cargar los lugares. Vuelve a cargar la página."));
if (EDITA) setInterval(() => { if (!document.hidden) carga().catch(() => { }); }, 20000);
