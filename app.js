// Santidad Matrimonial: renders the cards, filters and fichas from data/matrimonios.json.
(function () {
  // Link to the podcast's channel or playlist; leave empty to hide the button.
  var CANAL_PODCAST = "https://open.spotify.com/show/1JpMc7SNgKkQx8vrc84TUn";

  // Translation: en/, fr/, it/ and pt/index.html load i18n-en.js, i18n-fr.js, i18n-it.js or i18n-pt.js first, which set window.TRADUCCION.
  // Texts are written in Spanish and looked up in it; anything missing stays in Spanish.
  var TR = window.TRADUCCION || {};
  var BASE = TR.base || "";
  function t(s, v) {
    var r = (TR.ui && TR.ui[s]) || s;
    return v ? r.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }) : r;
  }
  // Data values (countries, references, months...) stay in Spanish for filtering; only the label changes.
  function tv(grupo, s) { return (TR[grupo] && TR[grupo][s]) || s; }
  function paisTxt(p) { return p ? p.split("/").map(function (x) { return tv("paises", x.trim()); }).join(" / ") : p; }
  function refTxt(r) { return tv("referencias", r); }
  function beatitudTxt(b) { return b ? b.split("/").map(function (x) { return tv("beatitudes", x.trim().toLowerCase()); }).join("/") : b; }
  var LOCALE = TR.locale || "es";
  // The Films tab is hidden in a translation that sets peliculas: false (no dubbed or subtitled versions yet).
  var VISTAS = ["podcast", "peliculas", "libro", "estadisticas", "acerca"].filter(function (n) { return n !== "peliculas" || TR.peliculas !== false; });
  if (TR.peliculas === false) document.querySelectorAll('[data-nav="peliculas"]').forEach(function (a) { a.remove(); });

  var ETAPAS = [
    { cod: "S", nombre: t("Santo"), plural: t("Santos"), c: "var(--st-s)" },
    { cod: "B", nombre: t("Beato"), plural: t("Beatos"), c: "var(--st-b)" },
    { cod: "V", nombre: t("Venerable"), plural: t("Venerables"), c: "var(--st-v)" },
    { cod: "SdD", nombre: t("Siervo de Dios"), plural: t("Siervos de Dios"), c: "var(--st-sdd)" }
  ];
  var ROMANOS = ["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"];
  var LOTE = 48;
  var datos = [], episodios = [], peliculas = [], filtrados = [], mostrados = 0;
  var etapasActivas = {};
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  // Compares texts ignoring case, accents, spaces and punctuation.
  function soloLetras(s) { return norm(s).replace(/[^a-z0-9]/g, ""); }
  function etapa(m) { return ETAPAS.find(function (e) { return e.cod === m.proceso; }) || ETAPAS[ETAPAS.length - 1]; }
  function sigloNum(s) { var i = ROMANOS.indexOf(String(s || "").trim()); return i < 0 ? 99 : i; }
  function ytThumb(url) {
    var m = String(url || "").match(/(?:youtu\.be\/|v=)([\w-]{11})/);
    return m ? "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" : null;
  }
  // YouTube links play inside the page: the button swaps the photo for the player.
  function ytAttr(id) { return id ? ' data-yt="' + esc(id) + '"' : ''; }
  function reproductor(id) {
    return '<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
      '?autoplay=1&rel=0" title="' + esc(t("Reproductor de YouTube")) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>';
  }
  function reproducir(a, ev) {
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
    var caja = a.closest(".ficha, .ep"); if (!caja) return;
    ev.preventDefault();
    if (caja.closest("#lista-peliculas")) { abrirCine(a.dataset.yt, caja.querySelector("h3").textContent, a); return; }
    var lugar = caja.querySelector(".foto, .video");
    lugar.outerHTML = reproductor(a.dataset.yt);
    if (caja.id === "ficha") caja.scrollTop = 0;
  }
  // Films open in a large player over the page (about 3/4 of the screen); closing it stops the video.
  var cineOrigen = null;
  function abrirCine(id, titulo, origen) {
    if (!$("cine")) {
      document.body.insertAdjacentHTML("beforeend", '<div class="visor cine" id="cine" role="dialog" aria-modal="true" hidden>' +
        '<button type="button" class="visor-x" aria-label="' + esc(t("Cerrar")) + '">×</button><figure><div class="cine-video"></div><figcaption></figcaption></figure></div>');
      $("cine").addEventListener("click", function (ev) {
        if (ev.target.closest(".visor-x") || !ev.target.closest("figure")) cerrarCine();
      });
    }
    var c = $("cine");
    c.setAttribute("aria-label", titulo);
    c.querySelector(".cine-video").innerHTML = reproductor(id);
    c.querySelector("figcaption").textContent = titulo;
    cineOrigen = origen; c.hidden = false; document.body.style.overflow = "hidden";
    c.querySelector(".visor-x").focus();
  }
  function cerrarCine() {
    var c = $("cine"); if (!c || c.hidden) return false;
    c.hidden = true; c.querySelector(".cine-video").innerHTML = ""; document.body.style.overflow = "";
    if (cineOrigen) cineOrigen.focus();
    return true;
  }
  var ANILLOS = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="15" cy="20" r="10"/><circle cx="25" cy="20" r="10"/></svg>';

  function fotoHTML(m, sizes) {
    var src = m.foto ? BASE + m.foto + "?v=" + DATOS_V : ytThumb(m.fotoYT); // ?v: una foto reemplazada con el mismo nombre se ve enseguida
    var em = '<div class="emblema">' + ANILLOS + '<span>' + esc(m.siglo ? t("Siglo {s}", { s: m.siglo }) : "") + '</span></div>';
    if (!src) return '<div class="foto">' + em + '</div>';
    return '<div class="foto">' + em + '<img src="' + esc(src) + '" alt="' + esc(m.nombres) + '" loading="lazy" onerror="this.remove()"></div>';
  }

  function tarjeta(m) {
    var e = etapa(m);
    return '<a class="card" href="#m' + m.id + '" style="--c:' + e.c + '">' + fotoHTML(m) +
      '<div class="card-body"><span class="estado">' + esc(beatitudTxt(m.beatitud) || e.nombre) + '</span>' +
      '<h3>' + esc(m.nombres) + '</h3>' +
      (m.descripcion ? '<p>' + esc(m.descripcion) + '</p>' : '') +
      '<div class="meta">' + (m.pais ? '<span>' + esc(paisTxt(m.pais)) + '</span>' : '') + (m.siglo ? '<span>' + esc(t("s. {s}", { s: m.siglo })) + '</span>' : '') +
      (m.fiesta ? '<span>' + esc(m.fiesta) + '</span>' : '') + '</div></div></a>';
  }

  // Filtro por día (barra de días en el recuadro de filtros): muestra las fichas cuya fiesta o memoria cae ese día,
  // de los santos a los siervos de Dios. Con un día elegido, ‹ ›, deslizar sobre las tarjetas o ←/→ pasan al día
  // anterior o siguiente que tenga fichas (con los demás filtros puestos).
  var DIAS_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  var diaSel = null, diaMes = null, mesSel = null; // mesSel: month filter (1-12) when no day is chosen
  function hoyOrden() { var d = new Date(); return (d.getMonth() + 1) * 100 + d.getDate(); }
  function fechaTxt(o) {
    var s = (o % 100) + " de " + MESES_LARGOS[Math.floor(o / 100) - 1].toLowerCase();
    return TR.fecha ? TR.fecha(s) : s;
  }
  function nMatrimonios(n) { return n === 1 ? t("1 matrimonio") : t("{n} matrimonios", { n: n }); }
  function iniciarDias() {
    $("dia-barra").innerHTML = '<div class="dia-cab"><span class="lbl" id="dia-lbl">' + esc(t("Fiesta o memoria")) + '</span>' +
      '<button type="button" class="limpiar-dia" id="dia-hoy" data-dia="hoy">' + esc(t("Hoy")) + '</button>' +
      '<button type="button" class="limpiar-dia" id="dia-todos" hidden>' + esc(t("Todas las fechas")) + '</button></div>' +
      '<div class="dia-fila"><label class="sr" for="dia-mes">' + esc(t("Mes")) + '</label><select id="dia-mes"><option value="">' + esc(t("Todos los meses")) + '</option>' +
      MESES_LARGOS.map(function (m, i) { return '<option value="' + (i + 1) + '">' + esc(tv("meses", m)) + '</option>'; }).join("") +
      '</select><div class="cal-dias" id="dia-dias" role="group" aria-labelledby="dia-lbl"></div></div>';
    $("dia-barra").addEventListener("click", function (ev) {
      if (ev.target.closest("#dia-todos")) { elegirDia(null); return; }
      var b = ev.target.closest("[data-dia]"); if (!b) return;
      var o = b.dataset.dia === "hoy" ? hoyOrden() : +b.dataset.dia;
      elegirDia(o === diaSel && b.dataset.dia !== "hoy" ? null : o);
    });
    // A month alone lists that month's cases in calendar order; a day inside it narrows to that day.
    $("dia-mes").addEventListener("change", function () { elegirMes(+this.value || null); });
    $("dia-actual").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-paso]"); if (b) pasarDia(+b.dataset.paso);
      if (ev.target.closest("[data-quitar]")) elegirDia(null);
    });
    var x0 = null, y0 = 0, zona = [$("grid"), $("dia-actual")];
    zona.forEach(function (z) {
      z.addEventListener("touchstart", function (ev) { x0 = diaSel ? ev.touches[0].clientX : null; y0 = ev.touches[0].clientY; }, { passive: true });
      z.addEventListener("touchend", function (ev) {
        if (x0 === null) return;
        var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) pasarDia(dx < 0 ? 1 : -1);
      });
    });
    document.addEventListener("keydown", function (ev) {
      if (!diaSel || $("vista-inicio").hidden || !$("ficha").hidden || visorAbierto() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (ev.target.closest && ev.target.closest("input, select, textarea, details")) return;
      if (ev.key === "ArrowLeft") pasarDia(-1); else if (ev.key === "ArrowRight") pasarDia(1);
    });
    pintarDias(Math.floor(hoyOrden() / 100));
  }
  // The strip of days of one month: a dot in the colour of the highest title among that day's fichas.
  function pintarDias(mes) {
    var porDia = {}, orden = ETAPAS.map(function (e) { return e.cod; });
    datos.forEach(function (m) {
      var k = m.fiestaOrden; if (!k || Math.floor(k / 100) !== mes) return;
      if (!porDia[k] || orden.indexOf(m.proceso) < orden.indexOf(porDia[k].proceso)) porDia[k] = m;
    });
    var cuenta = {}; datos.forEach(function (m) { if (m.fiestaOrden) cuenta[m.fiestaOrden] = (cuenta[m.fiestaOrden] || 0) + 1; });
    var h = "";
    for (var n = 1; n <= DIAS_MES[mes - 1]; n++) {
      var k = mes * 100 + n, m = porDia[k];
      h += '<button type="button" class="cal-d' + (m ? '' : ' vacio') + (k === hoyOrden() ? ' hoy' : '') + (k === diaSel ? ' sel' : '') + '" data-dia="' + k + '"' +
        (m ? ' style="--c:' + etapa(m).c + '"' : '') + ' aria-pressed="' + (k === diaSel) + '" aria-label="' + esc(fechaTxt(k) + (cuenta[k] ? " · " + nMatrimonios(cuenta[k]) : "")) + '">' +
        '<b>' + n + '</b><i></i></button>';
    }
    diaMes = mes; $("dia-mes").value = diaSel || mesSel ? mes : "";
    var dias = $("dia-dias"); dias.innerHTML = h;
    centrarDia();
  }
  function centrarDia() {
    var dias = $("dia-dias"), b = dias.querySelector(".sel") || dias.querySelector(".hoy");
    if (b && dias.clientWidth) dias.scrollLeft = b.offsetLeft - dias.clientWidth / 2 + b.offsetWidth / 2;
  }
  function elegirDia(o, paso) {
    diaSel = o;
    mesSel = o ? Math.floor(o / 100) : null;
    $("dia-todos").hidden = !o;
    pintarDias(o ? Math.floor(o / 100) : diaMes);
    aplicarFiltros();
    var g = $("grid");
    g.classList.remove("desde-der", "desde-izq");
    if (paso) { void g.offsetWidth; g.classList.add(paso > 0 ? "desde-der" : "desde-izq"); }
  }
  function elegirMes(mes) {
    diaSel = null; mesSel = mes;
    if (mes && $("f-orden").value === "destacados") $("f-orden").value = "fiesta";
    $("dia-todos").hidden = !mes;
    pintarDias(mes || Math.floor(hoyOrden() / 100));
    aplicarFiltros();
  }
  // Next (d = 1) or previous (d = -1) day with fichas under the other filters, going round the year.
  function pasarDia(d) {
    var guardado = [diaSel, mesSel]; diaSel = mesSel = null;
    var dias = {}; filtrar().forEach(function (m) { if (m.fiestaOrden) dias[m.fiestaOrden] = 1; });
    diaSel = guardado[0]; mesSel = guardado[1];
    var l = Object.keys(dias).map(Number).sort(function (a, b) { return a - b; }), i, desde = diaSel || hoyOrden();
    if (!l.length) return;
    if (d > 0) { i = l.findIndex(function (o) { return o > desde; }); if (i < 0) i = 0; }
    else { i = -1; l.forEach(function (o, j) { if (o < desde) i = j; }); if (i < 0) i = l.length - 1; }
    elegirDia(l[i], d);
  }
  function pintarDiaActual(n) {
    var c = $("dia-actual");
    c.hidden = !diaSel;
    if (!diaSel) { c.innerHTML = ""; return; }
    c.innerHTML = '<button type="button" class="cal-flecha" data-paso="-1" aria-label="' + esc(t("Día anterior")) + '">‹</button>' +
      '<div class="dia-txt">' + (diaSel === hoyOrden() ? '<p class="eyebrow">' + esc(t("Hoy")) + '</p>' : '') +
      '<h2>' + esc(fechaTxt(diaSel)) + '</h2><p>' + esc(n ? nMatrimonios(n) : t("Ningún matrimonio con estos filtros este día.")) +
      '<button type="button" class="quitar-dia" data-quitar>' + esc(t("Ver todos los días")) + '</button></p></div>' +
      '<button type="button" class="cal-flecha" data-paso="1" aria-label="' + esc(t("Día siguiente")) + '">›</button>';
  }

  // The filter box shows only the titles and the search box; "Filtros" opens the rest and counts what is set there.
  function contarFiltros() {
    var n = ["f-pais", "f-siglo", "f-ref"].filter(function (id) { return elegidos(id).length; }).length +
      ($("f-ambos").checked ? 1 : 0) + ($("f-religiosos").checked ? 1 : 0) + ($("f-orden").value !== "destacados" ? 1 : 0) + (diaSel || mesSel ? 1 : 0);
    $("mas-filtros").innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>' + esc(t("Filtros")) + '</span>' +
      (n ? '<b>' + n + '</b>' : '');
  }
  function abrirFiltros(abrir) {
    $("filtros-mas").hidden = !abrir;
    $("mas-filtros").setAttribute("aria-expanded", abrir);
    if (abrir) centrarDia();
  }
  function filtrar() {
    var q = norm($("q").value).trim();
    var pais = elegidos("f-pais"), siglo = elegidos("f-siglo"), ref = elegidos("f-ref");
    var ambos = $("f-ambos").checked, religiosos = $("f-religiosos").checked || ref.indexOf("religioso/a") >= 0;
    var algunaEtapa = Object.keys(etapasActivas).some(function (k) { return etapasActivas[k]; });
    return datos.filter(function (m) {
      if (algunaEtapa && !etapasActivas[m.proceso]) return false;
      if (pais.length && !m._paises.some(function (p) { return pais.indexOf(p) >= 0; })) return false;
      if (siglo.length && siglo.indexOf(m.siglo) < 0) return false;
      if (ref.length && ref.indexOf(m.referencia) < 0 && ref.indexOf(m.referencia2) < 0) return false;
      if (!diaSel && mesSel && Math.floor((m.fiestaOrden || 0) / 100) !== mesSel) return false;
      if (ambos && !m.ambos) return false;
      if (!religiosos && m.referencia === "religioso/a") return false;
      if (q && m._txt.indexOf(q) < 0) return false;
      if (diaSel && m.fiestaOrden !== diaSel) return false;
      return true;
    });
  }
  var ORDEN_ETAPA = { S: 0, B: 1, V: 2, SdD: 3 };
  function aplicarFiltros() {
    filtrados = filtrar();
    var orden = $("f-orden").value;
    filtrados.sort(function (a, b) {
      // One day: from santos down to siervos de Dios.
      if (diaSel) return ORDEN_ETAPA[a.proceso] - ORDEN_ETAPA[b.proceso] || (a.destacado || 1e9) - (b.destacado || 1e9) || b._peso - a._peso || a._orden.localeCompare(b._orden, LOCALE);
      if (orden === "siglo") return sigloNum(a.siglo) - sigloNum(b.siglo) || a._orden.localeCompare(b._orden);
      if (orden === "siglo-desc") return sigloNum(b.siglo) - sigloNum(a.siglo) || a._orden.localeCompare(b._orden);
      if (orden === "fiesta") return (a.fiestaOrden || 9999) - (b.fiestaOrden || 9999) || a._orden.localeCompare(b._orden, LOCALE);
      if (orden === "destacados") return (a.destacado || 1e9) - (b.destacado || 1e9) || b._peso - a._peso || a._orden.localeCompare(b._orden, LOCALE);
      return a._orden.localeCompare(b._orden, LOCALE);
    });
    mostrados = 0;
    $("grid").innerHTML = "";
    pintarLote();
    var n = filtrados.length;
    pintarDiaActual(n);
    contarFiltros();
    $("conteo").hidden = !!diaSel;
    $("conteo").textContent = n === datos.length ? t("{n} matrimonios", { n: n }) : t("{n} de {total} matrimonios", { n: n, total: datos.length });
    if (!n && !diaSel) $("grid").innerHTML = '<p class="conteo">' + esc(t("No hay fichas con esos filtros. Probá quitar alguno.")) + '</p>';
  }
  function pintarLote() {
    var trozo = filtrados.slice(mostrados, mostrados + LOTE);
    $("grid").insertAdjacentHTML("beforeend", trozo.map(tarjeta).join(""));
    mostrados += trozo.length;
    $("btn-mas").hidden = mostrados >= filtrados.length;
    $("btn-mas").textContent = t("Mostrar más ({n} restantes)", { n: filtrados.length - mostrados });
  }

  // Quotes always use « » instead of “ ” or straight double quotes.
  function angulares(s) {
    return s.replace(/(^|[\s(\[:;—–-])["“”](?=[\p{L}\d¿¡.…])/gu, "$1«").replace(/["“”]/g, "»");
  }

  // Reseñas del "Santoral de Laicos Casados" (data/resenas.json, por id), cargadas aparte.
  // En otros idiomas, TR.resenas (data/resenas-en.json, data/resenas-fr.json, data/resenas-it.json, data/resenas-pt.json) reemplaza el texto de las que estén traducidas.
  var resenas = {}, resenaES = {};
  // "4 hijos y 25 años de matrimonio": each i18n-*.js translates it with TR.familia.
  function datosTxt(s) { return LOCALE !== "es" && TR.familia ? TR.familia(s) : s; }
  function resenaHTML(m) {
    var r = resenas[m.id];
    if (!r || !r.texto || !r.texto.length) return "";
    var fuente = "";
    if (r.fuente && [m.articulo, m.masInfo].indexOf(r.fuente) < 0) {
      var host = r.fuente.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      fuente = '<p class="fuente">' + t("Fuente") + ': <a href="' + esc(r.fuente) + '" target="_blank" rel="noopener">' + esc(host) + '</a></p>';
    }
    // *texto* va en bastardilla (por ejemplo, una cita de una carta).
    var texto = r.texto.map(function (p) { return "<p>" + esc(LOCALE === "es" ? angulares(p) : p).replace(/\*([^*]+)\*/g, "<em>$1</em>") + "</p>"; }).join("");
    return '<div class="resena"><h4>' + t("Su historia") + '</h4>' +
      (LOCALE !== "es" && resenaES[m.id] ? '<p class="fuente">' + t("(en español)") + '</p>' : '') +
      texto + fuente + '</div>';
  }

  // Galería de fotos (data/galerias.json, por id): fotos extra de Drive, Biografias > [Apellido] > Destacadas.
  // Se muestran como miniaturas bajo el título y en un visor a pantalla completa; la foto principal no se repite.
  var galerias = {};
  function galeriaFotos(m) {
    var l = [];
    (galerias[m.id] || []).forEach(function (f) { l.push({ src: BASE + f.src + "?v=" + DATOS_V, texto: f[LOCALE] || f.texto || "" }); });
    return l;
  }
  function galeriaHTML(m, clase) {
    if (!galerias[m.id] || !galerias[m.id].length) return "";
    var l = galeriaFotos(m);
    return '<div class="galeria ' + clase + '"><h4>' + t("Galería") + ' · ' + (l.length === 1 ? t("1 foto") : t("{n} fotos", { n: l.length })) + '</h4><div class="tira">' +
      l.map(function (f, i) { return '<button type="button" class="mini" data-foto="' + i + '" aria-label="' + esc(t("Ver foto {n}", { n: i + 1 })) + '"><img src="' + esc(f.src) + '" alt="" loading="lazy"></button>'; }).join("") +
      '</div></div>';
  }
  function fotoFichaHTML(m) {
    if (!galerias[m.id] || !galerias[m.id].length) return fotoHTML(m);
    return '<div class="foto-gal" data-foto="0" role="button" tabindex="0" aria-label="' + esc(t("Ver las fotos")) + '">' + fotoHTML(m) + '</div>';
  }
  var visor = { lista: [], i: 0 };
  function pintarVisor() {
    var f = visor.lista[visor.i], el = $("visor"), img = el.querySelector("img");
    img.src = f.src; img.alt = f.texto;
    // La fuente del epígrafe va en bastardilla: "Epígrafe · Fuente: sitio" o "Epígrafe (EWTN News)".
    var tx = el.querySelector(".visor-txt"), mf = /^(.* · )((?:Fuente|Source|Fonte) ?:.*)$/.exec(f.texto) || /^(.* )(\(EWTN News\))$/.exec(f.texto);
    tx.textContent = mf ? mf[1] : f.texto;
    if (mf) { var em = document.createElement("em"); em.textContent = mf[2]; tx.appendChild(em); }
    el.querySelector(".visor-n").textContent = (visor.i + 1) + " / " + visor.lista.length;
    el.classList.toggle("una", visor.lista.length < 2); // una sola foto: sin flechas ni contador
  }
  function moverVisor(d) { visor.i = (visor.i + d + visor.lista.length) % visor.lista.length; pintarVisor(); }
  function visorAbierto() { return !!$("visor") && !$("visor").hidden; }
  function cerrarVisor() { if (visorAbierto()) { $("visor").hidden = true; var b = [].find.call($("ficha").querySelectorAll(".galeria .mini"), function (x) { return x.offsetParent; }); if (b) b.focus(); } }
  function abrirVisor(m, i) {
    if (!$("visor")) {
      document.body.insertAdjacentHTML("beforeend", '<div class="visor" id="visor" role="dialog" aria-modal="true" aria-label="' + esc(t("Galería")) + '" hidden>' +
        '<button type="button" class="visor-x" data-v="x" aria-label="' + esc(t("Cerrar")) + '">×</button>' +
        '<button type="button" class="visor-flecha ant" data-v="-1" aria-label="' + esc(t("Foto anterior")) + '">‹</button>' +
        '<figure><img alt=""><figcaption><span class="visor-txt"></span><span class="visor-n"></span></figcaption></figure>' +
        '<button type="button" class="visor-flecha sig" data-v="1" aria-label="' + esc(t("Foto siguiente")) + '">›</button></div>');
      $("visor").addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-v]");
        if ((b && b.dataset.v === "x") || ev.target.id === "visor") cerrarVisor();
        else if (b) moverVisor(+b.dataset.v);
      });
      var x0 = null;
      $("visor").addEventListener("touchstart", function (ev) { x0 = ev.touches[0].clientX; }, { passive: true });
      $("visor").addEventListener("touchend", function (ev) {
        if (x0 === null) return;
        var dx = ev.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 40) moverVisor(dx < 0 ? 1 : -1);
      });
    }
    visor.lista = galeriaFotos(m); visor.i = Math.min(i, visor.lista.length - 1);
    pintarVisor();
    $("visor").hidden = false;
    $("visor").querySelector(".visor-x").focus();
  }
  function fichaAbierta() {
    var mm = (location.hash || "").match(/^#m(\d+)$/);
    return mm && datos.find(function (x) { return x.id === +mm[1]; });
  }

  // The usual share icon: three linked dots.
  var ICONO_COMPARTIR = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
  function fichaHTML(m) {
    var e = etapa(m);
    var filas = [
      [t("País"), paisTxt(m.pais)], [t("Siglo"), m.siglo], [t("Fiesta o Memoria"), m.fiesta], [t("Causa"), m.ambos ? t("De ambos esposos") : t("De uno de los esposos")], ["", m.josefino ? t("Matrimonio josefino") : null],
      [t("Referencia"), refTxt(m.referencia) + (m.referencia2 ? ", " + refTxt(m.referencia2) : "")],
      [t("Mártir"), m.martir ? t("Sí") : null],
      [t("Familia"), resenas[m.id] && resenas[m.id].datos ? datosTxt(resenas[m.id].datos) : null]
    ].filter(function (f) { return f[1]; }).map(function (f) { return '<div class="dato"><dt>' + f[0] + "</dt><dd>" + esc(f[1]) + "</dd></div>"; }).join("");
    var cita = m.cita ? '<blockquote class="cita">' + esc(LOCALE === "es" ? angulares(m.cita) : m.cita) + '</blockquote>' : '';
    var resena = resenaHTML(m);
    var links = [];
    if (m.podcast) links.push('<a class="btn" href="' + esc(m.podcast) + '"' + ytAttr(m.podcastId) + ' target="_blank" rel="noopener">' + t("Escuchar el podcast") + '</a>');
    if (m.articulo) links.push('<a class="btn' + (m.podcast ? ' sec' : '') + '" href="' + esc(m.articulo) + '" target="_blank" rel="noopener">' + t("Leer artículo") + '</a>');
    if (m.video) links.push('<a class="btn sec" href="' + esc(m.video) + '"' + ytAttr(m.videoId) + ' target="_blank" rel="noopener">' + t("Ver video") + '</a>');
    if (m.masInfo && m.masInfo !== m.articulo) links.push('<a class="btn sec" href="' + esc(m.masInfo) + '" target="_blank" rel="noopener">' + t("Más información") + '</a>');
    links.push('<a class="btn sec" href="https://www.google.com/search?q=' + encodeURIComponent(sinPrefijo(m._tituloES || m.titulo)) + '" target="_blank" rel="noopener">' + t("Buscar en la web") + '</a>');
    links.push('<button class="btn sec compartir" type="button" data-compartir="' + m.id + '">' + ICONO_COMPARTIR + '<span>' + t("Compartir") + '</span></button>');
    return '<button class="cerrar" type="button" aria-label="' + esc(t("Cerrar ficha")) + '" data-cerrar>×</button>' +
      '<div class="ficha-cuerpo" style="--c:' + e.c + '"><div class="ficha-izq">' + fotoFichaHTML(m) + '<div class="ficha-in">' +
      '<div><span class="estado">' + esc(beatitudTxt(m.beatitud) || e.nombre) + '</span><h2 id="ficha-titulo">' + esc(m.titulo) + '</h2>' +
      (m.descripcion ? '<p class="sub">' + esc(m.descripcion) + '</p>' : '') +
      '</div>' + galeriaHTML(m, "gal-arriba") +
      (m.resumen && soloLetras(m.resumen) !== soloLetras(m.descripcion) ? '<div><h4>' + t("En pocas palabras") + '</h4><p class="texto">' + esc(m.resumen) + '</p></div>' : '') +
      (filas ? '<dl class="datos">' + filas + '</dl>' : '') +
      '</div></div><div class="ficha-lado">' + (cita || resena ? '<div class="ficha-in ficha-der">' + cita + resena + '</div>' : '') +
      '<div class="ficha-in ficha-fin">' + galeriaHTML(m, "gal-abajo") + '<div><h4>' + t("Para conocer más") + '</h4><div class="enlaces">' + links.join("") + '</div></div>' +
      (m.bibliografia ? '<div><h4>' + t("Bibliografía") + '</h4><p class="biblio">' + esc(m.bibliografia) + '</p></div>' : '') +
      '</div></div></div>';
  }

  var ultimaVista = "inicio";
  var TITULO = document.title;
  function mostrarVista(v) {
    ["inicio", "podcast", "peliculas", "libro", "estadisticas", "acerca"].forEach(function (n) { $("vista-" + n).hidden = n !== v; });
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    ultimaVista = v;
  }
  function abrirFicha(m) {
    $("ficha").innerHTML = fichaHTML(m);
    $("ficha").hidden = false; $("ficha-fondo").hidden = false;
    $("ficha").scrollTop = 0;
    document.title = m.nombres + " · " + TITULO;
    $("ficha").querySelector("[data-cerrar]").focus();
  }
  function cerrarFicha() {
    if (visorAbierto()) $("visor").hidden = true;
    $("ficha").innerHTML = "";
    $("ficha").hidden = true; $("ficha-fondo").hidden = true;
    document.title = TITULO;
  }
  function ruta() {
    var h = (location.hash || "").replace("#", "");
    var mm = h.match(/^m(\d+)$/);
    if (mm) {
      var m = datos.find(function (x) { return x.id === +mm[1]; });
      if (m) { abrirFicha(m); return; }
    }
    cerrarFicha();
    var v = VISTAS.indexOf(h) >= 0 ? h : "inicio";
    if (v !== ultimaVista) window.scrollTo(0, 0);
    mostrarVista(v);
  }
  // The ES/EN/FR/IT/PT links keep the open tab or ficha.
  function idioma() {
    document.querySelectorAll("a.idioma").forEach(function (a) { a.href = a.getAttribute("href").split("#")[0] + location.hash; });
  }
  // Share link: m/<id>/ has this ficha's photo and name for WhatsApp, Facebook, etc. (they ignore #m<id>)
  // and sends the visitor on to #m<id>. Generated by herramientas/generar-fichas.py.
  function compartir(b) {
    var m = datos.find(function (x) { return x.id === +b.dataset.compartir; });
    var url = new URL("m/" + b.dataset.compartir + "/", location.href.split("#")[0]).href;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      navigator.share({ title: m ? m.nombres : document.title, url: url }).catch(function () {});
      return;
    }
    var listo = function () {
      var txt = b.querySelector("span") || b;
      txt.textContent = t("¡Link copiado!");
      setTimeout(function () { txt.textContent = t("Compartir"); }, 2500);
    };
    var aMano = function () {
      var i = document.createElement("textarea");
      i.value = url; i.setAttribute("readonly", ""); i.style.position = "fixed"; i.style.opacity = "0";
      document.body.appendChild(i); i.select();
      try { document.execCommand("copy"); listo(); } catch (e) {}
      i.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(listo, aMano);
    else aMano();
  }
  function cerrarYVolver() {
    if (/^#m\d+$/.test(location.hash)) {
      try { history.pushState(null, "", "#" + ultimaVista); } catch (e) {}
    }
    cerrarFicha();
  }

  // Multi-select dropdowns: a <details> with one checkbox per value.
  function opciones(sel, valores) {
    $(sel).querySelector(".opts").insertAdjacentHTML("beforeend", valores.map(function (v) {
      return '<label><input type="checkbox" value="' + esc(v) + '"> ' + esc(etiquetas[sel](v)) + '</label>';
    }).join(""));
  }
  var etiquetas = {
    "f-pais": function (v) { return tv("paises", v); }, "f-siglo": function (v) { return v; },
    "f-ref": refTxt
  };
  function elegidos(sel) {
    return Array.prototype.map.call($(sel).querySelectorAll("input:checked"), function (i) { return i.value; });
  }
  function rotular(sel) {
    var v = elegidos(sel), d = $(sel);
    $(sel + "-txt").textContent = !v.length ? d.dataset.todos : v.length === 1 ? etiquetas[sel](v[0]) : t("{n} elegidos", { n: v.length });
    d.classList.toggle("activo", v.length > 0);
  }

  // Statistics tab: plain HTML bars; each bar links to the cards with that filter.
  var MESES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
  var MESES_LARGOS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  var CONTINENTES = {
    "Europa": ["Italia","España","Francia","Inglaterra","Polonia","Alemania","Bélgica","Hungría","Irlanda","Suecia","Portugal","Ucrania","Austria","Chequia","Suiza","Grecia","Islandia","Rusia","Dinamarca","Noruega","Escocia","Bielorrusia","Malta","Chipre","Albania","Eslovaquia","Rumania","Croacia","Gales","Luxemburgo"],
    "América": ["México","Argentina","EEUU","Brasil","Canadá","Venezuela","Chile","El Salvador","Guatemala","Ecuador","Haiti","Trinidad","Colombia","Honduras","Perú","Uruguay"],
    "Asia": ["Turquía","Japón","China","Siria","Israel","Vietnam","Filipinas","Tailandia","Iran","Corea","India","Arabia","Arabia Saudita","Líbano","Georgia","Laos","Jordania"],
    "África": ["Madagascar","Argelia","Sudáfrica","Egipto","Túnez","Ruanda","Burkina Faso","Etiopía","Lesotho","Tanzania","Costa de Marfil","Uganda","Mauritania"],
    "Oceanía": ["Papua Nueva Guinea","Australia"]
  };
  var PAISES_VISIBLES = 20;
  // Spreadsheet country -> name in data/mundo.json (Natural Earth). England, Scotland and Wales share the United Kingdom.
  var MAPA = {
    "Italia": "Italy", "España": "Spain", "Francia": "France", "Inglaterra": "United Kingdom", "Escocia": "United Kingdom", "Gales": "United Kingdom",
    "Polonia": "Poland", "Alemania": "Germany", "Turquía": "Turkey", "México": "Mexico", "Argentina": "Argentina", "Bélgica": "Belgium",
    "Hungría": "Hungary", "EEUU": "United States of America", "Japón": "Japan", "China": "China", "Siria": "Syria", "Brasil": "Brazil",
    "Canadá": "Canada", "Irlanda": "Ireland", "Suecia": "Sweden", "Portugal": "Portugal", "Ucrania": "Ukraine", "Austria": "Austria", "Luxemburgo": "Luxembourg",
    "Israel": "Israel", "Venezuela": "Venezuela", "Vietnam": "Vietnam", "Chequia": "Czechia", "Suiza": "Switzerland", "Grecia": "Greece",
    "Islandia": "Iceland", "Madagascar": "Madagascar", "Argelia": "Algeria", "Chile": "Chile", "Rusia": "Russia", "Filipinas": "Philippines",
    "Sudáfrica": "South Africa", "Egipto": "Egypt", "Dinamarca": "Denmark", "El Salvador": "El Salvador", "Guatemala": "Guatemala",
    "Tailandia": "Thailand", "Ecuador": "Ecuador", "Iran": "Iran", "Corea": "South Korea", "India": "India", "Noruega": "Norway",
    "Túnez": "Tunisia", "Papua Nueva Guinea": "Papua New Guinea", "Haiti": "Haiti", "Trinidad": "Trinidad and Tobago", "Colombia": "Colombia",
    "Ruanda": "Rwanda", "Burkina Faso": "Burkina Faso", "Arabia": "Saudi Arabia", "Arabia Saudita": "Saudi Arabia", "Etiopía": "Ethiopia", "Bielorrusia": "Belarus",
    "Malta": "Malta", "Chipre": "Cyprus", "Lesotho": "Lesotho", "Albania": "Albania", "Eslovaquia": "Slovakia", "Honduras": "Honduras",
    "Líbano": "Lebanon", "Georgia": "Georgia", "Tanzania": "Tanzania", "Costa de Marfil": "Côte d'Ivoire", "Laos": "Laos", "Rumania": "Romania",
    "Uganda": "Uganda", "Croacia": "Croatia", "Perú": "Peru", "Jordania": "Jordan", "Uruguay": "Uruguay", "Mauritania": "Mauritania", "Australia": "Australia"
  };
  // Upper bound of each color step; counts above the last one take the darkest.
  var ESCALONES = [4, 9, 24, 69];

  // Números counts people: each ficha weighs its "cant" (1 spouse, 2 both, from the sheet's Cant column).
  function peso(m) { return m.cant || 1; }
  function sumar(lista) { return lista.reduce(function (a, m) { return a + peso(m); }, 0); }
  function contar(lista, clave) {
    var c = {};
    datos.forEach(function (m) { [].concat(clave(m)).forEach(function (k) { if (k) c[k] = (c[k] || 0) + peso(m); }); });
    return (lista || Object.keys(c)).map(function (k) { return { k: k, n: c[k] || 0 }; });
  }
  function porMayor(a, b) { return b.n - a.n || a.k.localeCompare(b.k, "es"); }
  function pct(n) { return Math.round(n * 100 / sumar(datos)) + "%"; }
  function barras(id, filas, opc) {
    opc = opc || {};
    var max = Math.max.apply(null, filas.map(function (f) { return f.n; })) || 1;
    $(id).innerHTML = filas.map(function (f, i) {
      var tip = t(f.n === 1 ? "{n} persona" : "{n} personas", { n: f.n }) + " · " + t("{p} del total", { p: pct(f.n) });
      var dentro = '<span class="b-lbl">' + esc(f.lbl || f.k) + '</span>' +
        '<span class="b-pista"><span class="b-barra" style="width:' + (f.n * 100 / max) + '%;' + (f.c ? '--c:' + f.c : '') + '"></span></span>' +
        '<span class="b-num">' + f.n + '</span>';
      var oculto = opc.visibles && i >= opc.visibles ? " hidden" : "";
      return f.filtro ? '<a class="b-fila" href="#inicio" data-filtro="' + esc(f.filtro) + '" data-tip="' + esc(tip) + '"' + oculto + '>' + dentro + '</a>'
        : '<div class="b-fila" data-tip="' + esc(tip) + '"' + oculto + '>' + dentro + '</div>';
    }).join("");
  }
  function pintarEstadisticas() {
    var nPaises = contar(null, function (m) { return m._paises; }).length;
    var cifras = [
      [sumar(datos), t("esposos y esposas")],
      [datos.filter(function (m) { return m.ambos; }).length, t("matrimonios con causa de ambos esposos"), "ambos"],
      [sumar(datos.filter(function (m) { return m.martir; })), t("mártires")],
      [nPaises, t("países")]
    ];
    $("est-cifras").innerHTML = cifras.map(function (c) {
      var dentro = '<b>' + c[0] + '</b><span>' + c[1] + '</span>';
      return '<li>' + (c[2] ? '<a class="cifra" href="#inicio" data-filtro="' + c[2] + '">' + dentro + '</a>' : '<div class="cifra">' + dentro + '</div>') + '</li>';
    }).join("");

    barras("est-etapa", ETAPAS.map(function (e) {
      return { k: e.plural, n: sumar(datos.filter(function (m) { return m.proceso === e.cod; })), c: e.c, filtro: "etapa|" + e.cod };
    }));

    barras("est-continente", contar(Object.keys(CONTINENTES), function (m) {
      var cs = m._paises.map(function (p) { return Object.keys(CONTINENTES).find(function (c) { return CONTINENTES[c].indexOf(p) >= 0; }); });
      return cs.filter(function (c, i) { return c && cs.indexOf(c) === i; });
    }).sort(porMayor).map(function (f) { f.lbl = tv("continentes", f.k); return f; }));

    var paises = contar(null, function (m) { return m._paises; }).sort(porMayor);
    paises.forEach(function (f) { f.filtro = "pais|" + f.k; f.lbl = tv("paises", f.k); });
    barras("est-pais", paises, { visibles: PAISES_VISIBLES });
    $("est-pais-nota").textContent = t("Los {n} con más casos.", { n: PAISES_VISIBLES });
    var todosAbiertos = false;
    $("est-pais-todos").onclick = function () {
      todosAbiertos = !todosAbiertos;
      $("est-pais").querySelectorAll(".b-fila").forEach(function (b, i) { b.hidden = !todosAbiertos && i >= PAISES_VISIBLES; });
      this.textContent = todosAbiertos ? t("Ver menos") : t("Ver todos los países");
    };

    var refs = contar(null, function (m) { return m.referencia; }).sort(porMayor);
    refs.forEach(function (f) { var r = refTxt(f.k); f.filtro = "ref|" + f.k; f.lbl = r.charAt(0).toUpperCase() + r.slice(1); });
    barras("est-ref", refs);

    // Centuries: one stacked column per century, split by stage.
    var usados = ROMANOS.filter(function (r) { return datos.some(function (m) { return m.siglo === r; }); });
    var tot = usados.map(function (r) { return sumar(datos.filter(function (m) { return m.siglo === r; })); });
    var max = Math.max.apply(null, tot);
    $("est-leyenda").innerHTML = ETAPAS.map(function (e) { return '<li style="--c:' + e.c + '"><i></i>' + e.plural + '</li>'; }).join("");
    $("est-siglo").innerHTML = usados.map(function (r, i) {
      var segs = ETAPAS.map(function (e) {
        var n = sumar(datos.filter(function (m) { return m.siglo === r && m.proceso === e.cod; }));
        return n ? '<span class="c-seg" style="height:' + (n * 88 / max) + '%;--c:' + e.c + '" data-tip="' + esc(t("Siglo {s}", { s: r })) + ': ' + n + ' ' + (n === 1 ? e.nombre : e.plural).toLowerCase() + '"></span>' : "";
      }).reverse().join("");
      return '<a class="c-col" href="#inicio" data-filtro="siglo|' + r + '" aria-label="' + esc(t("Siglo {s}", { s: r }) + ': ' + t("{n} personas", { n: tot[i] })) + '">' +
        '<span class="c-pila"><span class="c-num">' + tot[i] + '</span>' + segs + '</span><span class="c-lbl">' + r + '</span></a>';
    }).join("");

    var meses = MESES.map(function (mes, i) {
      return { k: tv("meses", mes), largo: MESES_LARGOS[i], n: datos.filter(function (m) { return m._mes === MESES_LARGOS[i]; }).length };
    });
    var maxMes = Math.max.apply(null, meses.map(function (f) { return f.n; }));
    $("est-mes").innerHTML = meses.map(function (f) {
      return '<a class="c-col" href="#inicio" data-filtro="mes|' + f.largo + '" data-tip="' + esc(tv("meses", f.largo) + ': ' + t("{n} fiestas o memorias", { n: f.n })) + '">' +
        '<span class="c-pila"><span class="c-num">' + f.n + '</span><span class="c-seg" style="height:' + (f.n * 88 / maxMes) + '%"></span></span><span class="c-lbl">' + f.k + '</span></a>';
    }).join("");
  }
  // World map: each country shaded by its number of cases, in steps of one hue.
  function pintarMapa(mundo) {
    var grupos = {};
    datos.forEach(function (m) {
      var vistos = {};
      m._paises.forEach(function (p) {
        var en = MAPA[p]; if (!en || vistos[en]) return;
        vistos[en] = 1;
        var g = grupos[en] || (grupos[en] = { n: 0, es: [] });
        g.n += peso(m); if (g.es.indexOf(p) < 0) g.es.push(p);
      });
    });
    function paso(n) { var i = 0; while (i < ESCALONES.length && n > ESCALONES[i]) i++; return i + 1; }
    function etiqueta(g) { var ns = g.es.map(function (p) { return tv("paises", p); }); return ns.length > 1 ? t("Reino Unido") + " (" + ns.join(", ") + ")" : ns[0]; }
    var formas = mundo.paises.map(function (p) {
      var g = grupos[p.n];
      if (!g) return '<path class="m-pais" d="' + p.d + '"/>';
      var tip = etiqueta(g) + ": " + t(g.n === 1 ? "{n} persona" : "{n} personas", { n: g.n });
      var marca = p.c ? '<circle class="m-punto" cx="' + p.c[0] + '" cy="' + p.c[1] + '" r="4"/>' : "";
      return '<a href="#inicio" data-filtro="pais|' + esc(g.es.join(",")) + '" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '">' +
        '<path class="m-pais m' + paso(g.n) + '" d="' + p.d + '"/>' + marca + '</a>';
    }).join("");
    $("est-mapa").innerHTML = '<svg viewBox="0 0 ' + mundo.w + ' ' + mundo.h + '" role="group" aria-label="' + esc(t("Mapamundi de casos por país")) + '">' + formas + '</svg>';
    var desde = 1;
    $("est-mapa-ley").innerHTML = ESCALONES.concat([null]).map(function (hasta, i) {
      var txt = hasta == null ? t("Más de {n}", { n: desde - 1 }) : hasta === desde ? String(hasta) : t("{a} a {b}", { a: desde, b: hasta });
      desde = (hasta || 0) + 1;
      return '<li><i class="m' + (i + 1) + '"></i>' + txt + '</li>';
    }).join("");
  }
  // Clear every filter, then apply the one the bar stands for.
  function filtrarDesde(filtro) {
    var p = filtro.split("|"), tipo = p[0], valor = p[1];
    $("q").value = "";
    ["f-ambos"].forEach(function (id) { $(id).checked = false; });
    $("f-religiosos").checked = true; // the bars count every case
    ["f-pais", "f-siglo", "f-ref"].forEach(function (id) {
      $(id).querySelectorAll("input").forEach(function (i) { i.checked = false; });
    });
    diaSel = mesSel = null; $("dia-todos").hidden = true;
    if (tipo !== "etapa") abrirFiltros(true);
    etapasActivas = {};
    $("chips-etapa").querySelectorAll("[data-etapa]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
    if (tipo === "etapa") { etapasActivas[valor] = true; $("chips-etapa").querySelector('[data-etapa="' + valor + '"]').setAttribute("aria-pressed", "true"); }
    else if (tipo === "ambos" || tipo === "podcast") $("f-" + tipo).checked = true;
    else if (tipo === "mes") mesSel = MESES_LARGOS.indexOf(valor) + 1 || null;
    else {
      var sel = { pais: "f-pais", siglo: "f-siglo", ref: "f-ref" }[tipo];
      var valores = valor.split(",");
      $(sel).querySelectorAll("input").forEach(function (i) { if (valores.indexOf(i.value) >= 0) i.checked = true; });
    }
    ["f-pais", "f-siglo", "f-ref"].forEach(rotular);
    $("dia-todos").hidden = !mesSel;
    pintarDias(mesSel || Math.floor(hoyOrden() / 100));
    // Within one month, list the cases in calendar order.
    if (tipo === "mes") $("f-orden").value = "fiesta";
    aplicarFiltros();
  }
  function tooltip() {
    var t = document.createElement("div");
    t.className = "tip"; t.hidden = true; document.body.appendChild(t);
    function mostrar(ev) {
      var el = ev.target.closest && ev.target.closest("[data-tip]");
      if (!el || !$("vista-estadisticas").contains(el)) { t.hidden = true; return; }
      t.textContent = el.dataset.tip; t.hidden = false;
      var r = el.getBoundingClientRect(), x = ev.clientX != null && ev.type !== "focusin" ? ev.clientX : r.left + r.width / 2;
      var y = ev.type === "focusin" ? r.top : Math.min(ev.clientY, r.bottom);
      t.style.left = Math.max(8, Math.min(window.innerWidth - t.offsetWidth - 8, x - t.offsetWidth / 2)) + "px";
      t.style.top = Math.max(8, y - t.offsetHeight - 12) + "px";
    }
    document.addEventListener("mousemove", mostrar);
    document.addEventListener("focusin", mostrar);
    document.addEventListener("scroll", function () { t.hidden = true; }, { passive: true });
  }

  // "Buscar en la web" leaves out the Servant of God and Venerable prefixes (SdD, SSdD, SS. de Dios,
  // Siervo/a/os de Dios, Ven., Venerable(s), VV.), which only add noise to the search:
  // "SdD Aldo Moro y Eleonora Chiavarelli" → "Aldo Moro y Eleonora Chiavarelli". Beato and Santo stay.
  function sinPrefijo(s) {
    return String(s || "")
      .replace(/(^|\s)(SS?dD|SS\.\s?de Dios|Sierv[oa]s? de Dios|Venerables?|Ven\b\.?|VV\.)(?:\s+|(?<=\.)(?=\S))/g, "$1")
      .replace(/\s+/g, " ").trim();
  }

  // Translated fields for each ficha and episode (data/en.json), keyed by id and by video id.
  function traducir(json, tr) {
    var tm = tr.matrimonios || {}, te = tr.episodios || {};
    json.matrimonios.forEach(function (m) {
      var x = tm[m.id];
      m._es = [m.titulo, m.nombres, m.descripcion, m.resumen].join(" ");
      m._tituloES = m.titulo;
      if (x) ["titulo", "nombres", "descripcion", "resumen", "cita"].forEach(function (k) { if (x[k] != null && m[k]) m[k] = x[k]; });
      // A language may keep its own video for a ficha (e.g. one in English).
      if (x && x.video) { m.video = x.video; m.videoId = x.videoId || null; }
      // ...or its own main article (e.g. one in English); if it equals "Más información", that button is not repeated.
      if (x && x.articulo) m.articulo = x.articulo;
      if (m.fiesta && TR.fecha) m.fiesta = TR.fecha(m.fiesta);
    });
    json.episodios.forEach(function (ep) {
      var x = te[ep.podcastId];
      if (x) ["nombre", "descripcion"].forEach(function (k) { if (x[k] != null && ep[k]) ep[k] = x[k]; });
    });
    return json;
  }

  function iniciar(json) {
    datos = json.matrimonios; episodios = json.episodios; peliculas = json.peliculas || [];
    datos.forEach(function (m) {
      m._orden = norm(m.nombres);
      // "Italia/Francia" counts for each country.
      m._paises = m.pais ? m.pais.split("/").map(function (p) { return p.trim(); }).filter(Boolean) : [];
      m._peso = (m.foto ? 2 : 0) + (m.podcast ? 2 : 0) + (m.fotoYT ? 1 : 0);
      m._mes = m.fiestaOrden ? MESES_LARGOS[Math.floor(m.fiestaOrden / 100) - 1] : null;
      m._txt = norm([m.titulo, m.fiesta, m.nombres, m.descripcion, m.resumen, m.pais, m.referencia, m.referencia2, m.beatitud,
        m._es, paisTxt(m.pais), refTxt(m.referencia), m.referencia2 ? refTxt(m.referencia2) : "", beatitudTxt(m.beatitud)].join(" "));
    });
    $("resumen").innerHTML = ETAPAS.map(function (e) {
      var n = sumar(datos.filter(function (m) { return m.proceso === e.cod; }));
      return '<li style="--c:' + e.c + '"><b>' + n + '</b><span>' + e.plural + '</span></li>';
    }).join("");
    $("chips-etapa").innerHTML = ETAPAS.map(function (e) {
      return '<button type="button" class="chip" aria-pressed="false" data-etapa="' + e.cod + '" style="--c:' + e.c + '"><i></i>' + e.plural + '</button>';
    }).join("");
    var cuenta = function (k) {
      var c = {}; datos.forEach(function (m) { if (m[k]) c[m[k]] = (c[m[k]] || 0) + 1; });
      return Object.keys(c);
    };
    var paises = {}; datos.forEach(function (m) { m._paises.forEach(function (p) { paises[p] = 1; }); });
    var porEtiqueta = function (sel) { return function (a, b) { return etiquetas[sel](a).localeCompare(etiquetas[sel](b), LOCALE); }; };
    opciones("f-pais", Object.keys(paises).sort(porEtiqueta("f-pais")));
    opciones("f-siglo", cuenta("siglo").sort(function (a, b) { return sigloNum(a) - sigloNum(b); }));
    // A second Referencia only widens the filter; stats count the first one alone.
    var refs = {}; cuenta("referencia").concat(cuenta("referencia2")).forEach(function (r) { refs[r] = 1; });
    opciones("f-ref", Object.keys(refs).sort(porEtiqueta("f-ref")));

    $("episodios").innerHTML = episodios.map(function (ep) {
      // Each episode links to its couple's ficha (matched by the same YouTube video).
      ep._ficha = ep.podcastId ? datos.find(function (m) { return m.podcastId === ep.podcastId; }) : null;
      var mini = ytThumb(ep.podcast);
      return '<li class="ep"><div class="foto"><div class="emblema">' + ANILLOS + '</div>' +
        (mini ? '<img src="' + mini + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</div>' +
        '<div class="ep-body">' + (ep.numero ? '<span class="ep-num">' + t("Episodio {n}", { n: ep.numero }) + '</span>' : '') + '<h3>' + esc(ep.nombre) + '</h3>' + (ep.descripcion ? '<p>' + esc(ep.descripcion) + '</p>' : '') +
        '<div class="ep-links">' + (ep.podcast ? '<a href="' + esc(ep.podcast) + '"' + ytAttr(ep.podcastId) + ' target="_blank" rel="noopener">' + t("Escuchar") + '</a>' : '') +
        (ep._ficha ? '<a href="#m' + ep._ficha.id + '">' + t("Ver ficha") + '</a>' : '') + '</div></div></li>';
    }).join("");
    // Films: the thumbnail plays the video in place; the couple's name opens its ficha.
    $("lista-peliculas").innerHTML = peliculas.map(function (p) {
      var m = datos.find(function (x) { return x.id === p.ficha; });
      return '<li class="ep"><a class="foto" href="' + esc(p.video) + '"' + ytAttr(p.videoId) + ' target="_blank" rel="noopener" aria-label="' + esc(t("Ver {t}", { t: p.titulo })) + '">' +
        '<div class="emblema">' + ANILLOS + '</div>' + (ytThumb(p.video) ? '<img src="' + ytThumb(p.video) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '<span class="play" aria-hidden="true"></span></a>' +
        '<div class="ep-body">' + (m ? '<a class="ep-num" href="#m' + m.id + '">' + esc(m.nombres) + '</a>' : '') + '<h3>' + esc(p.titulo) + '</h3>' + (p.descripcion ? '<p>' + esc(p.descripcion) + '</p>' : '') +
        '<div class="ep-links"><a href="' + esc(p.video) + '"' + ytAttr(p.videoId) + ' target="_blank" rel="noopener">' + t("Ver película") + '</a>' +
        (m ? '<a href="#m' + m.id + '">' + t("Ver ficha") + '</a>' : '') + '</div></div></li>';
    }).join("");
    // Search boxes on the Podcast and Films tabs filter their lists as you type.
    var buscarLista = function (inputId, listaId, vacioId, items, texto) {
      var lis = $(listaId).children;
      items.forEach(function (it) { it._txt = norm(texto(it)); });
      $(inputId).addEventListener("input", function () {
        var palabras = norm(this.value).trim().split(/\s+/).filter(Boolean), n = 0;
        items.forEach(function (it, i) {
          var ok = palabras.every(function (w) { return it._txt.indexOf(w) >= 0; });
          lis[i].hidden = !ok; if (ok) n++;
        });
        $(vacioId).hidden = n > 0;
      });
    };
    buscarLista("q-podcast", "episodios", "episodios-vacio", episodios, function (ep) {
      return [ep.nombre, ep.descripcion, ep.numero, ep._ficha && ep._ficha.nombres].join(" ");
    });
    buscarLista("q-peliculas", "lista-peliculas", "peliculas-vacio", peliculas, function (p) {
      var m = datos.find(function (x) { return x.id === p.ficha; });
      return [p.titulo, p.descripcion, m && m.nombres].join(" ");
    });
    pintarEstadisticas();
    iniciarDias();
    $("mas-filtros").addEventListener("click", function () { abrirFiltros($("filtros-mas").hidden); });
    fetch(BASE + "data/mundo.json?v=2026-11-07").then(function (r) { return r.json(); }).then(pintarMapa).catch(function () {
      $("est-mapa").textContent = t("No se pudo cargar el mapa.");
    });
    tooltip();
    if (CANAL_PODCAST) { $("canal").href = CANAL_PODCAST; $("canal").hidden = false; }

    // Shorter search placeholder on phones.
    var q = $("q"), qLargo = q.placeholder, qMovil = window.matchMedia("(max-width: 720px)");
    var qTexto = function () { q.placeholder = qMovil.matches && q.dataset.movil ? q.dataset.movil : qLargo; };
    qTexto();
    if (qMovil.addEventListener) qMovil.addEventListener("change", qTexto);

    ["q", "f-orden", "f-ambos", "f-religiosos"].forEach(function (id) {
      $(id).addEventListener(id === "q" ? "input" : "change", aplicarFiltros);
    });
    var multis = ["f-pais", "f-siglo", "f-ref"];
    multis.forEach(function (id) {
      var d = $(id);
      d.addEventListener("change", function () {
        rotular(id); aplicarFiltros();
      });
      d.addEventListener("click", function (ev) {
        if (!ev.target.closest("[data-limpiar]")) return;
        d.querySelectorAll("input:checked").forEach(function (i) { i.checked = false; });
        rotular(id); aplicarFiltros(); d.open = false;
      });
      // Only one dropdown open at a time.
      d.addEventListener("toggle", function () {
        if (d.open) multis.forEach(function (o) { if (o !== id) $(o).open = false; });
      });
    });
    document.addEventListener("click", function (ev) {
      multis.forEach(function (id) { if (!$(id).contains(ev.target)) $(id).open = false; });
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") multis.forEach(function (id) { $(id).open = false; });
    });
    $("chips-etapa").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-etapa]"); if (!b) return;
      var on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on); etapasActivas[b.dataset.etapa] = on; aplicarFiltros();
    });
    $("btn-mas").addEventListener("click", pintarLote);
    // Contact form: "Enviar" stays greyed out until the email address looks valid.
    var correo = $("contacto").querySelector('input[type="email"]');
    function revisarCorreo() {
      var v = correo.value.trim();
      $("contacto").querySelector("button").disabled = !(correo.validity.valid && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v));
    }
    correo.addEventListener("input", revisarCorreo);
    revisarCorreo();
    // Contact form: send through FormSubmit without leaving the page.
    $("contacto").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = ev.target, estado = $("contacto-estado"), boton = f.querySelector("button");
      boton.disabled = true; estado.hidden = false; estado.textContent = t("Enviando…");
      fetch(f.action.replace("formsubmit.co/", "formsubmit.co/ajax/"), { method: "POST", headers: { Accept: "application/json" }, body: new FormData(f) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (String(r.success) !== "true") throw new Error(r.message);
          f.reset(); estado.textContent = t("¡Gracias! Recibimos su mensaje y le responderemos a la brevedad.");
          revisarCorreo();
        })
        .catch(function () {
          // AJAX refused (form not yet activated, blocker, network): send it the classic way so the message is not lost.
          estado.textContent = t("Enviando…");
          HTMLFormElement.prototype.submit.call(f);
        });
    });
    if (/[?&]enviado=1/.test(location.search)) {
      var est = $("contacto-estado"); est.hidden = false;
      est.textContent = t("¡Gracias! Recibimos su mensaje y le responderemos a la brevedad.");
    }
    $("ficha-fondo").addEventListener("click", cerrarYVolver);
    $("ficha").addEventListener("click", function (ev) {
      if (ev.target.closest("[data-cerrar]")) cerrarYVolver();
      var b = ev.target.closest("[data-compartir]"); if (b) compartir(b);
      var f = ev.target.closest("[data-foto]"), m = f && fichaAbierta();
      if (m) abrirVisor(m, +f.dataset.foto);
    });
    $("ficha").addEventListener("keydown", function (ev) {
      var f = ev.target.closest(".foto-gal"), m = f && (ev.key === "Enter" || ev.key === " ") && fichaAbierta();
      if (m) { ev.preventDefault(); abrirVisor(m, 0); }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && cerrarCine()) return;
      if (visorAbierto()) {
        if (ev.key === "Escape") cerrarVisor();
        else if (ev.key === "ArrowRight") moverVisor(1);
        else if (ev.key === "ArrowLeft") moverVisor(-1);
        return;
      }
      if (ev.key === "Escape" && !$("ficha").hidden) cerrarYVolver();
    });
    // Cards and nav use plain #anchors; handle clicks directly so it also works where hashchange is unavailable.
    document.addEventListener("click", function (ev) {
      var yt = ev.target.closest("a[data-yt]"); if (yt) { reproducir(yt, ev); return; }
      var a = ev.target.closest('a[href^="#"]'); if (!a) return;
      ev.preventDefault();
      if (a.dataset.filtro) filtrarDesde(a.dataset.filtro);
      try { history.pushState(null, "", a.getAttribute("href")); } catch (e) {}
      ruta(); idioma();
    });
    window.addEventListener("popstate", function () { ruta(); idioma(); });
    window.addEventListener("hashchange", function () { ruta(); idioma(); });
    aplicarFiltros();
    ruta(); idioma();
  }

  // Noticias: data/noticias.json, newest first. Shows the 3 latest; "Ver todas" shows the rest.
  // Each item: fecha (AAAA-MM-DD), fuente (optional: the news outlet), titulo, texto, link (a ficha "#m9", a page or an outside link), foto (optional),
  // and optionally en/fr/it/pt: { titulo, texto }. Without a translation the item shows in Spanish.
  var NOTICIAS_VISIBLES = 3;
  function pintarNoticias(lista) {
    lista = (lista || []).filter(function (n) { return n && n.titulo; })
      .sort(function (a, b) { return String(b.fecha || "").localeCompare(String(a.fecha || "")); });
    if (!lista.length) return;
    var fmt;
    try { fmt = new Intl.DateTimeFormat(LOCALE === "pt" ? "pt-BR" : LOCALE, { day: "2-digit", month: "2-digit", year: "2-digit" }); } catch (e) {}
    $("noticias-lista").innerHTML = lista.map(function (n, i) {
      var tr = n[LOCALE] || {};
      var titulo = tr.titulo || n.titulo, texto = tr.texto || n.texto || "";
      var link = n.link || "", fuera = /^https?:/.test(link);
      if (link && !fuera && link.charAt(0) !== "#") link = BASE + link;
      var d = n.fecha ? new Date(n.fecha + "T12:00:00") : null;
      var fecha = d && !isNaN(d) ? (fmt ? fmt.format(d) : n.fecha) : "";
      var foto = n.foto ? '<img src="' + esc(/^https?:/.test(n.foto) ? n.foto : BASE + n.foto) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.parentNode.classList.add(\'sin-foto\');this.remove()">' : "";
      var meta = [n.fuente ? esc(n.fuente) : "", fecha ? '<time datetime="' + esc(n.fecha) + '">' + esc(fecha) + '</time>' : ""].filter(Boolean).join(" · ");
      var cuerpo = foto + '<span class="noticia-txt">' + (meta ? '<small>' + meta + '</small>' : "") +
        '<b>' + esc(titulo) + '</b>' + (texto ? '<span>' + esc(texto) + '</span>' : "") + '</span>';
      return '<li' + (i >= NOTICIAS_VISIBLES ? " hidden" : "") + (foto ? "" : ' class="sin-foto"') + '>' +
        (link ? '<a href="' + esc(link) + '"' + (fuera ? ' target="_blank" rel="noopener"' : "") + '>' + cuerpo + '</a>' : '<div>' + cuerpo + '</div>') + '</li>';
    }).join("");
    $("noticias").classList.toggle("una", lista.length === 1);
    $("noticias").hidden = false;
    var btn = $("noticias-todas");
    btn.textContent = t("Ver todas") + " (" + lista.length + ")";
    btn.hidden = lista.length <= NOTICIAS_VISIBLES;
    btn.onclick = function () {
      var abiertas = $("noticias").classList.toggle("todas");
      $("noticias-lista").querySelectorAll("li").forEach(function (li, i) { li.hidden = !abiertas && i >= NOTICIAS_VISIBLES; });
      btn.textContent = abiertas ? t("Ver menos") : t("Ver todas") + " (" + lista.length + ")";
    };
  }

  // Change DATOS_V whenever data/*.json changes, so browsers don't keep the cached copy.
  var DATOS_V = "2026-12-28-vajnilovic-iglesia-nombre";
  function leer(url) { return fetch(BASE + url + "?v=" + DATOS_V).then(function (r) { return r.json(); }); }
  var listo = Promise.all([leer("data/matrimonios.json"), TR.datos ? leer(TR.datos).catch(function () { return {}; }) : null])
    .then(function (r) { iniciar(r[1] ? traducir(r[0], r[1]) : r[0]); });
  listo.catch(function () {
    $("conteo").textContent = t("No se pudieron cargar los datos. Recargá la página.");
  });
  leer("data/noticias.json").then(pintarNoticias).catch(function () {});
  // The reseñas arrive after the cards; an open ficha is redrawn once they do.
  Promise.all([leer("data/resenas.json"), TR.resenas ? leer(TR.resenas).catch(function () { return {}; }) : null, listo,
               leer("data/galerias.json").catch(function () { return {}; })])
    .then(function (r) {
      galerias = r[3] || {};
      var en = r[1] || {};
      Object.keys(r[0]).forEach(function (id) {
        var x = r[0][id], y = en[id];
        if (LOCALE !== "es" && !(y && y.texto)) resenaES[id] = true;
        resenas[id] = y ? { texto: y.texto || x.texto, datos: x.datos, fuente: x.fuente } : x;
      });
      var mm = (location.hash || "").match(/^#m(\d+)$/);
      if (mm && !$("ficha").hidden) {
        var m = datos.find(function (x) { return x.id === +mm[1]; });
        var top = $("ficha").scrollTop;
        if (m) { $("ficha").innerHTML = fichaHTML(m); $("ficha").scrollTop = top; }
      }
    }).catch(function () {});
})();
