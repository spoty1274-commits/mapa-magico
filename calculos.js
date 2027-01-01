// Mapa Mágico, de Chuy Sotorius. Cálculos: nombres, búsqueda, rutas, ventas y plantas. Aquí no se dibuja nada.
const CALC = (() => {
  // ---------- El mapa ----------
  const ANCHO = 2640, ALTO = 2464;            // un punto en x=1, y=1 cae en este píxel
  const distancia = (a, b) => Math.hypot((a.x - b.x) * ANCHO, (a.y - b.y) * ALTO);

  // ---------- Nombres ----------
  const sinAcentos = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const nombreCorto = n => n.replace(/\s*\([^)]*\)\s*|\s*#\d+/g, " ").trim();
  const claveNombre = p => sinAcentos(nombreCorto(p.n)).split(/\s+/).map(e => e.length > 3 ? e.replace(/s$/, "") : e).join(" ");
  const cantidad = p => Math.max(1, +(/hay\s+(\d+)/i.exec(p.n) || [])[1] || 1);

  // ---------- Búsqueda con tolerancia a faltas ----------
  const SINONIMOS = [[/piedra lunar/, "cristal cristales lunares azul"], [/horklump/, "horlunk hongo morado"], [/crisopo/, "crisopio grisopio insecto"], [/setas? saltarina/, "sombrero rojo hongo"], [/huevo/, "ceniza ashwinder"], [/hierro/, "mineral metal"], [/madera/, "leña tronco"]];
  const textoBuscable = nombres => {
    const t = sinAcentos(nombres);
    return t + " " + SINONIMOS.filter(s => s[0].test(t)).map(s => sinAcentos(s[1])).join(" ");
  };
  const diferencia = (a, b) => {
    let f = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const g = [i];
      for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] !== b[j - 1]));
      f = g;
    }
    return Math.min(...f);
  };
  // lista: objetos con .t (texto ya preparado)
  const busca = (lista, texto) => {
    const pal = sinAcentos(texto).split(/\s+/).filter(Boolean);
    if (!pal.length) return lista;
    const si = lista.filter(e => pal.every(p => e.t.split(" ").some(x => x.startsWith(p)) || p.length > 2 && e.t.includes(p)));
    if (si.length) return si;
    const todo = pal.join(" ");
    if (todo.length < 4) return [];
    const notas = lista.map(e => [Math.min(...[e.t, ...e.t.split(" ").filter(x => x.length > 3)].map(x => diferencia(todo, x))), e]);
    const mejor = Math.min(...notas.map(n => n[0]));
    return mejor <= Math.floor(todo.length / 3) ? notas.filter(n => n[0] === mejor).map(n => n[1]) : [];
  };

  // ---------- Rutas ----------
  // De a hasta b: andando o, si sale a cuenta, entre dos chimeneas de la Red Flu (usarla «cuesta» 140)
  const tramo = (a, b, chimeneas) => {
    const d = distancia(a, b);
    if (chimeneas.length < 2) return { d };
    const cerca = p => chimeneas.reduce((m, c) => distancia(c, p) < distancia(m, p) ? c : m);
    const f = cerca(a), g = cerca(b), r = distancia(a, f) + distancia(g, b) + 140;
    return f !== g && r < d ? { d: r, f, g } : { d };
  };

  // grupos: [[puntos donde hay algo, cuántos quiero], …]. Devuelve los puntos en el orden más corto que encuentra.
  const mejorRuta = (grupos, inicio, vuelve, chimeneas) => {
    const nodos = [];
    grupos.forEach(([puntos], g) => puntos.forEach(p => nodos.push({ p, g, q: cantidad(p) })));
    const N = nodos.length, INI = N;
    if (!N) return [];
    const M = Array.from({ length: N + 2 }, () => new Float64Array(N + 2));
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < i; j++) M[i][j] = M[j][i] = tramo(nodos[i].p, nodos[j].p, chimeneas).d;
      if (inicio) {
        M[i][INI] = M[INI][i] = tramo(inicio, nodos[i].p, chimeneas).d;
        if (vuelve) M[i][INI + 1] = M[INI + 1][i] = M[INI][i];
      }
    }
    const falta = r => { const f = grupos.map(g => g[1]); for (const k of r) if (k < N) f[nodos[k].g] -= nodos[k].q; return f; };
    const largo = r => {
      let d = 0;
      for (let i = 1; i < r.length; i++) d += M[r[i - 1]][r[i]];
      return d + (!inicio && vuelve && r.length > 2 ? M[r[1]][r[r.length - 2]] : 0);
    };
    const hueco = (r, k) => {
      let m = 1e18, en = 1;
      for (let i = 1; i < r.length; i++) { const d = M[r[i - 1]][k] + M[k][r[i]] - M[r[i - 1]][r[i]]; if (d < m) { m = d; en = i; } }
      return [m, en];
    };
    // Añade paradas hasta tener todo lo pedido, primero las que más dan por lo que alejan
    const completa = r => {
      for (;;) {
        const f = falta(r);
        let m = 1e18, k = -1, en = 0;
        for (let i = 0; i < N; i++) if (f[nodos[i].g] > 0 && !r.includes(i)) {
          const [d, h] = hueco(r, i), v = (d + 1) / Math.min(nodos[i].q, f[nodos[i].g]);
          if (v < m) { m = v; k = i; en = h; }
        }
        if (k < 0) return r;
        r.splice(en, 0, k);
      }
    };
    // Mejora: invierte tramos, mueve grupos de paradas y cambia unas por otras mientras se acorte
    const mejora = r => {
      let L = largo(r);
      for (let v = 0, sigue = true; sigue && v < 40; v++) {
        sigue = false;
        const prueba = s => { const l = largo(s); if (l < L - 1e-6) { r = s; L = l; sigue = true; return true; } };
        for (let i = 1; i < r.length - 2; i++) for (let j = i + 1; j < r.length - 1; j++) prueba([...r.slice(0, i), ...r.slice(i, j + 1).reverse(), ...r.slice(j + 1)]);
        for (let n = 1; n < 4; n++) for (let i = 1; i + n < r.length; i++) {
          const t = r.slice(i, i + n), s = [...r.slice(0, i), ...r.slice(i + n)];
          for (let j = 1; j < s.length && (j === i || !prueba([...s.slice(0, j), ...t, ...s.slice(j)])); j++);
        }
        for (const k of r.slice(1, -1)) {
          if (!r.includes(k)) continue;
          const s = r.filter(x => x !== k);
          if (falta(s).every(f => f <= 0)) prueba(s);
          else for (let i = 0; i < N; i++) if (nodos[i].g === nodos[k].g && !r.includes(i)) {
            const t = s.slice();
            t.splice(hueco(t, i)[1], 0, i);
            if (falta(t).every(f => f <= 0) && prueba(t)) break;
          }
        }
      }
      return [r, L];
    };
    let mejor = null;
    for (const s of [null, ...Array.from({ length: N }, (_, i) => i).filter((_, i) => i % Math.ceil(N / 14) === 0)]) {
      const [r, l] = mejora(completa(s === null ? [INI, INI + 1] : [INI, s, INI + 1]));
      if (!mejor || l < mejor[1]) mejor = [r, l];
    }
    return mejor[0].slice(1, -1).map(k => nodos[k].p);
  };

  // ---------- Ventas ----------
  // Cada cosa vendida baja el precio; al llegar al cupo del día ha perdido el 90 %. 17 sickles = 1 galeón.
  const BAJA = .9;
  const TIENDAS = [
    { busca: /pippin/i, n: "Pociones J. Pippin", donde: "Al sur de Hogsmeade, junto a la Enfermería. Red Flu: Hogsmeade Sur" },
    { busca: /diagon/i, n: "Slug and Jiggers", donde: "En el Callejón Diagon. La entrada está al sur de Hogsmeade, junto a las vías del tren" },
    { busca: /dogweed/i, n: "Dogweed and Deathcap", donde: "Al oeste de Hogsmeade, al lado de El Nabo Mágico. Red Flu: Hogsmeade Oeste" },
    { busca: /nabo/i, n: "El Nabo Mágico", donde: "Al oeste de Hogsmeade, al lado de Dogweed and Deathcap. Red Flu: Hogsmeade Oeste" },
    { busca: /ferreter/i, n: "Ferretería del Molino", donde: "Al norte de Hogsmeade, pasando la Tienda de Animales Mágicos. Red Flu: Hogsmeade Norte" }
  ];
  // [nombre, nombre corto, [precio en sickles, cupo al día] por tienda, sinónimos]
  const PRODUCTOS = [
    ["Mandrágora", "Mandrágoras", [null, null, [340, 10]], "mandragoras", true],
    ["Fruto de higo seco", "Higo seco", [null, null, [85, 50]]],
    ["Setas saltarinas", "Setas saltarinas", [[34, 40], [34, 40], [68, 50]], "seta hongos rojas"],
    ["Setas silvestres", "Setas silvestres", [[34, 40], [34, 40], null, [34, 24]], "seta hongos"],
    ["Asfódelo", "Asfódelo", [null, null, [68, 50]]],
    ["Ajenjo", "Ajenjo", [null, null, [85, 45]]],
    ["Hierba estornudatoria", "Estornudatoria", [null, null, [34, 60]]],
    ["Malvadulce", "Malvadulce", [null, null, [51, 60]]],
    ["Levístico", "Levístico", [null, null, [51, 60]]],
    ["Ramita de centinodia", "Centinodia", [[34, 40], [34, 40], [51, 60]]],
    ["Hojas de díctamo", "Díctamo", [[34, 60], [34, 60], [34, 80]], "dictamos hoja"],
    ["Jugo de horklump", "Horklump", [[34, 40], [34, 40]], "horlunk horlump jugos"],
    ["Jugo de sanguijuela", "Sanguijuela", [[34, 40], [34, 40]], "jugos"],
    ["Moscas de crisopo", "Moscas", [[34, 40], [34, 40]], "grisopio mosca"],
    ["Huevos de serpiente", "Huevos", [[34, 20], [34, 20]], "ceniza huevo"],
    ["Piedra lunar", "Piedra lunar", [[34, 40], [34, 40]], "cristal lunares cristales"],
    ["Hierbas secas", "Hierbas secas", [[34, 40], [34, 40]]],
    ["Lengua de dugbog", "Lengua de dugbog", [[34, 30], [34, 30]]],
    ["Colmillo de araña", "Colmillos", [[34, 30], [34, 30]]],
    ["Seda de araña", "Seda de araña", [[34, 15], [34, 15]]],
    ["Bezoar", "Bezoar", [[34, 5], [34, 5]]],
    ["Chatarra de forja duende", "Chatarra duende", [null, null, null, null, [34, 15]]]
  ].map(([n, corto, t, sinonimos = "", soloDueno = false]) => ({ n, corto, t: TIENDAS.map((_, i) => t[i] || null), sinonimos, soloDueno }));
  const FACILES = ["Setas saltarinas", "Piedra lunar", "Jugo de sanguijuela", "Moscas de crisopo", "Huevos de serpiente", "Jugo de horklump"];
  const esFacil = p => FACILES.includes(p.n);
  const POCIONES = { tiendas: [0, 1], cupo: 20, tipos: [["Obra maestra", 272, "#a87be8"], ["Superior", 170, "#62a9d6"], ["Fina", 102, "#79c98a"]] };

  const galeones = s => Math.floor(s / 17 + 1e-9);
  const precioDe = ([p, cupo], k) => p * (1 - BAJA * (k - 1) / cupo);                   // lo que pagan por el número k
  const pagan = ([p, cupo], n) => n * p - p * BAJA * n * (n - 1) / 2 / cupo;             // lo que pagan por n juntos
  const hastaUnGaleon = t => t && t[1] ? Math.max(0, Math.min(t[1], Math.floor(1 + (1 - 17 / t[0]) / BAJA * t[1] + 1e-9))) : 0;
  const recomendado = p => p.t.reduce((s, t) => s + hastaUnGaleon(t), 0);
  const cupoTotal = p => p.t.reduce((s, t) => s + (t && t[1] || 0), 0);
  const ganancia = (p, reparto) => reparto.reduce((s, n, i) => s + (n ? galeones(pagan(p.t[i], n)) : 0), 0);
  // Reparte n cosas entre las tiendas para ganar lo máximo
  const reparte = (p, n) => {
    const r = p.t.map(() => 0);
    for (let k = n; k > 0; k--) {
      let en = -1, m = 0;
      p.t.forEach((t, i) => { if (t && t[1] && r[i] < t[1]) { const v = precioDe(t, r[i] + 1); if (v > m + 1e-9) { m = v; en = i; } } });
      if (en < 0) break;
      r[en]++;
    }
    let mejor = r;
    p.t.forEach((t, i) => {
      if (!t || !t[1] || n > t[1]) return;
      const una = p.t.map((_, j) => j === i ? n : 0), d = ganancia(p, una) - ganancia(p, mejor);
      if (d > 0 || d === 0 && mejor.filter(Boolean).length > 1) mejor = una;
    });
    return mejor;
  };
  // Las pociones comparten cupo entre calidades. cuantas: una cantidad por tipo
  const reparteWiggenweld = cuantas => {
    const van = POCIONES.tiendas.map(() => 0);
    return POCIONES.tipos.map(([, precio], k) => {
      const n = cuantas[k] || 0, dinero = van.map(() => 0), reparto = van.map(() => 0);
      let vendidas = 0;
      for (; vendidas < n; vendidas++) {
        const m = Math.min(...van);
        if (m >= POCIONES.cupo) break;
        const i = van.indexOf(m);
        dinero[i] += precio * (1 - BAJA * m / POCIONES.cupo); reparto[i]++; van[i]++;
      }
      return { vendidas, reparto: TIENDAS.map((_, i) => reparto[POCIONES.tiendas.indexOf(i)] || 0), gana: TIENDAS.map((_, i) => galeones(dinero[POCIONES.tiendas.indexOf(i)] || 0)) };
    });
  };
  // El punto «economia» del mapa puede traer precios nuevos
  const ponPrecios = punto => {
    try { const e = JSON.parse(punto.t); for (const p of PRODUCTOS) if (Array.isArray(e[p.n])) p.t = TIENDAS.map((_, i) => e[p.n][i] || null); } catch { }
  };

  // ---------- Plantas ----------
  const HERBOLARIO = "Dogweed and Deathcap", HUERTO = "El Nabo Mágico";
  const PLANTAS = [
    { n: "Acónito", semilla: 36 },
    { n: "Ajenjo", semilla: 12, nivel: 10, min: 30, da: 4 },
    { n: "Asfódelo", semilla: 10, nivel: 8, min: 25, da: 4, agua: "2 de agua", luz: "Necesita luz" },
    { n: "Bubotubérculo", semilla: 24 },
    { n: "Centinodia", semilla: 10, v: "Ramita de centinodia", nivel: 10, min: 30, da: 5 },
    { n: "Col mordedora china", semilla: 36 },
    { n: "Descurainia", semilla: 20, agua: "4 de agua", luz: "Necesita luz" },
    { n: "Díctamo", semilla: 5, v: "Hojas de díctamo", nivel: 1, min: 20, da: 5, agua: "2 de agua", luz: "No necesita luz, crece en la oscuridad" },
    { n: "Eléboro", semilla: 28 },
    { n: "Hierba estornudatoria", semilla: 8, nivel: 4, min: 20, da: 4, agua: "2 de agua", luz: "Necesita luz (sirve Lumos Solem)" },
    { n: "Higo seco", semilla: 15, v: "Fruto de higo seco", agua: "1 de agua", luz: "Necesita luz" },
    { n: "Lazo del diablo", semilla: 50 },
    { n: "Levístico", semilla: 8, nivel: 6, min: 20, da: 4, agua: "2 de agua", luz: "Necesita luz" },
    { n: "Malvadulce", semilla: 10, nivel: 5, min: 25, da: 5, agua: "2 de agua", luz: "Necesita luz (sirve Lumos Solem)", ojo: "Con una hoja despiertas la piedra de una Prueba de Merlín." },
    { n: "Mandrágora", semilla: 22, soloDueno: true },
    { n: "Muérdago", semilla: 18 },
    { n: "Setas saltarinas", semilla: 10, nivel: 8, min: 25, da: 4, agua: "3 de agua", luz: "No necesita luz, crece en la oscuridad", ojo: "Es rentable con fertilizante. Ponte guantes al cosechar, porque contamina. Sirve para la Poción de invisibilidad." },
    { n: "Tentácula venenosa", semilla: 50 },
    { n: "Valeriana", semilla: 14, nivel: 12 },
    // Huerto: [nombre, semilla, minutos, cosecha, agua]
    ...[["Bayas del Nabo Mágico", 7, 28, 5], ["Calabaza", 8, 32, 3, 4], ["Cebolla", 4, 14, 4], ["Champiñón de huerto", 5, 12, 4], ["Fresa", 6, 22, 4], ["Girasol", 6, 24, 4], ["Guisante", 6, 20, 5, 3], ["Nabo", 4, 12, 4, 2], ["Patata", 5, 18, 5, 2], ["Puerro", 5, 18, 4], ["Repollo", 6, 24, 3, 3], ["Tomate", 7, 25, 5, 3], ["Trigo", 5, 20, 5], ["Zanahoria", 5, 15, 5, 2]]
      .map(([n, semilla, min, da, agua]) => ({ n, semilla, min, da, nivel: 1, d: HUERTO, ...agua && { agua: agua + " de agua", luz: "Necesita luz" } }))
  ];
  const ventaDe = planta => PRODUCTOS.find(p => p.n === (planta.v || planta.n) && p.t.some(Boolean));
  // Cuántas semillas conviene sembrar al día para vender la cosecha
  const siembra = planta => {
    const p = ventaDe(planta), cupo = p && cupoTotal(p);
    if (!cupo || !planta.da || !planta.semilla) return null;
    const max = Math.ceil(cupo / planta.da);
    const paga = s => ganancia(p, reparte(p, Math.min(cupo, s * planta.da)));
    const queda = s => paga(s) - s * planta.semilla;
    let mejor = 1;
    for (let s = 2; s <= max; s++) if (queda(s) > queda(mejor)) mejor = s;
    return {
      mejor, conviene: queda(mejor) > 0, vendes: Math.min(cupo, mejor * planta.da), queda: queda(mejor),
      filas: [...new Set([1, mejor, max])].sort((a, b) => a - b).map(s => ({ s, gastas: s * planta.semilla, pagan: paga(s), queda: queda(s) }))
    };
  };

  return { ANCHO, ALTO, distancia, sinAcentos, nombreCorto, claveNombre, cantidad, textoBuscable, busca, tramo, mejorRuta, TIENDAS, PRODUCTOS, POCIONES, FACILES, esFacil, galeones, pagan, recomendado, cupoTotal, ganancia, reparte, reparteWiggenweld, ponPrecios, HERBOLARIO, HUERTO, PLANTAS, ventaDe, siembra };
})();
if (typeof module !== "undefined") module.exports = CALC;
