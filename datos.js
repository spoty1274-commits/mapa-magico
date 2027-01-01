// Datos de la versión pública: solo lectura. Nada de lo que haga un visitante cambia el mapa de los demás.
(() => {
  let todo;
  const carga = () => todo ??= fetch("contenido.json?v=1ec1bf5b").then(r => { if (!r.ok) throw new Error("No se pudo cargar"); return r.json(); }).catch(e => { todo = null; throw e; });
  const no = async () => ({ data: null, error: new Error("Esta versión es solo para mirar") });
  const guias = () => { try { return localStorage.mapaGuias || ""; } catch { return ""; } };
  class Consulta {
    constructor(t) { this.t = t; this.f = []; }
    select() { return this; }
    eq(c, v) { this.f.push([c, v]); return this; }
    order(c, o) { this.o = [c, !(o && o.ascending === false)]; return this; }
    single() { this.uno = true; return this; }
    insert() { this.no = true; return this; }
    upsert() { this.no = true; return this; }
    update() { this.no = true; return this; }
    delete() { this.no = true; return this; }
    async lee() {
      if (this.no) return no();
      try {
        const l = (await carga())[this.t].filter(x => this.f.every(([c, v]) => x[c] === v));
        if (this.o) { const [c, s] = this.o; l.sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (s ? 1 : -1)); }
        return { data: this.uno ? l[0] : l, error: null };
      } catch (error) { return { data: null, error }; }
    }
    then(a, b) { return this.lee().then(a, b); }
  }
  window.supabase = { createClient: () => ({
    async rpc(n, a) {
      if (n === "guia_lista") try { localStorage.mapaGuias = [...new Set([...guias().split(",").filter(Boolean), a.cual])].join(","); } catch {}
      return { data: n === "latido" ? { guias: guias() } : null, error: null };
    },
    from: t => new Consulta(t),
    storage: { from: () => ({ getPublicUrl: r => ({ data: { publicUrl: "medios/" + r } }), upload: no, remove: no }) }
  }) };
})();
