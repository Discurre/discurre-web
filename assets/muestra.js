/* Panel de la auditoría: lo pinta todo a partir de window.MUESTRA (lo escribe generar_muestra.py).
   Sin librerías ni peticiones. Uno o dos periodos; los textos propios de cada empresa vienen en M.textos. */
(function () {
  'use strict';
  var M = window.MUESTRA;
  if (!M) return;

  var PER = ['partida', 'tres_meses'].filter(function (p) { return M.periodos[p]; });
  var T = M.textos || {};
  // Texto de la empresa; los que van por periodo son [partida, tres_meses].
  function tx(clave) { var v = T[clave]; return Array.isArray(v) ? (v[idx()] || '') : (v || ''); }
  var estado = { periodo: 'partida', sede: -1, kpi: 'visitas', agrupar: 'semana', tab: { canales: 0, paginas: 0, hallazgos: 0, ia: 0 }, foco: null };
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- utilidades ----------
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(n) {
    if (n === null || n === undefined) return '';
    var s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '−' : '') + s;
  }
  function fecha(iso) { var p = iso.split('-'); return (+p[2]) + ' ' + MESES[+p[1] - 1]; }
  function nombrePer(p) { return M.periodos[p].nombre; }
  function idx() { return PER.indexOf(estado.periodo); }
  function tres() { return estado.periodo === 'tres_meses'; }
  function kpiPor(id) { for (var i = 0; i < M.kpis.length; i++) if (M.kpis[i].id === id) return M.kpis[i]; }

  // Misma regla que el informe mensual (etiqueta() de informe_mensual.py).
  function etiqueta(a, b) {
    if (a === null || b === null || a === undefined || b === undefined) return 'sin base de comparación';
    if (a + b < 20) return 'sin base';
    if (Math.abs(b - a) <= 2 * Math.sqrt(a + b)) return 'sin cambio apreciable';
    return b > a ? 'sube' : 'baja';
  }

  // Valor y serie de un indicador para el periodo y la sede elegidos.
  function datoKpi(k, per) {
    var b = k[per];
    if (estado.sede < 0) return { total: b.total, serie: b.serie, nota: b.nota, sede: true };
    if (!b.por_sede) return { total: null, serie: null, nota: null, sede: false };
    return { total: b.por_sede[estado.sede], serie: b.series_sede[estado.sede], nota: null, sede: true };
  }

  function lecturaKpi(k) {
    if (estado.sede < 0) return k.lectura;
    var a = datoKpi(k, 'partida').total, b = datoKpi(k, 'tres_meses').total;
    if (k.lectura.etq === 'no comparable') return k.lectura;
    if (a === null) return { etq: 'sin base de comparación' };
    var e = etiqueta(a, b);
    return { etq: e, dif: (e === 'sube' || e === 'baja') ? b - a : null, pct: (e === 'sube' || e === 'baja') && a >= 100 && b >= 100 ? Math.round((b - a) / a * 100) : null };
  }

  function chipLectura(l) {
    if (!l) return '';
    var cls = { 'sube': 'sube', 'baja': 'baja' }[l.etq] || 'neutra';
    var txt = l.etq;
    if (l.etq === 'sube' || l.etq === 'baja') txt = (l.etq === 'sube' ? 'Sube ' : 'Baja ') + (l.pct !== null && l.pct !== undefined ? (l.pct > 0 ? '+' : '') + l.pct + ' %' : (l.dif > 0 ? '+' : '') + num(l.dif));
    else txt = txt.charAt(0).toUpperCase() + txt.slice(1);
    return '<span class="m-lectura ' + cls + '"' + (l.nota ? ' title="' + esc(l.nota) + '"' : '') + '>' + esc(txt) + '</span>';
  }

  function pestanas(cont, nombres, clave) {
    cont.innerHTML = nombres.map(function (n, i) {
      return '<button type="button" class="m-pestana" data-i="' + i + '" aria-pressed="' + (estado.tab[clave] === i) + '">' + esc(n) + '</button>';
    }).join('');
    $$('button', cont).forEach(function (b) {
      b.addEventListener('click', function () { estado.tab[clave] = +b.dataset.i; pintar(); });
    });
  }

  function listaBarras(filas, unidad) {
    var i = idx(), max = 0;
    filas.forEach(function (f) { if (f[i + 1] > max) max = f[i + 1]; });
    var html = '<div class="m-lista-cab"><span></span><span>' + esc(unidad || 'Visitas') + '</span></div><ul class="m-lista">';
    filas.filter(function (f) { return f[i + 1] !== null; }).forEach(function (f) {
      var v = f[i + 1], nueva = tres() && f[1] === null;
      html += '<li><span class="m-lista-barra" style="--p:' + (max ? v / max * 100 : 0).toFixed(1) + '%"></span><span class="m-lista-et">' + esc(f[0]) +
        (nueva ? ' <span class="m-nueva">nueva</span>' : '') + '</span><span class="m-lista-num">' + num(v) + '</span></li>';
    });
    return html + '</ul>';
  }

  // ---------- gráficos ----------
  function agrupar(serie, fechas) {
    if (estado.agrupar === 'dia') return serie.map(function (v, i) { return { v: v, desde: fechas[i], hasta: fechas[i], dias: 1 }; });
    var out = [];
    for (var i = 0; i < serie.length; i += 7) {
      var trozo = serie.slice(i, i + 7);
      out.push({ v: trozo.reduce(function (a, b) { return a + b; }, 0), desde: fechas[i], hasta: fechas[Math.min(i + 6, fechas.length - 1)], dias: trozo.length });
    }
    // Un resto de 1 a 3 días (la partida tiene 92) se suma a la semana anterior: suelto, parecería una caída.
    var ult = out[out.length - 1];
    if (out.length > 1 && ult.dias < 4) { var pen = out[out.length - 2]; pen.v += ult.v; pen.hasta = ult.hasta; pen.dias += ult.dias; out.pop(); }
    return out;
  }

  function techo(v) {
    if (v <= 4) return 4;
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < m.length; i++) if (m[i] * p >= v) return m[i] * p;
    return 10 * p;
  }

  function rangoTxt(p) {
    return p.dias === 1 ? fecha(p.desde) : fecha(p.desde) + ' a ' + fecha(p.hasta) + (p.dias < 7 ? ' (semana incompleta)' : p.dias > 7 ? ' (' + p.dias + ' días)' : '');
  }

  // Alternativa al gráfico (WCAG 1.1.1): las mismas cifras en una tabla plegada. Conserva si estaba abierta.
  function tablaDatos(id, cabeceras, filas) {
    var previa = document.getElementById(id), abierta = previa && previa.open;
    return '<details class="m-datos" id="' + id + '"' + (abierta ? ' open' : '') + '><summary>Ver datos</summary><table class="m-tabla"><thead><tr>' +
      cabeceras.map(function (c, j) { return '<th' + (j ? '' : ' scope="col" class="m-izq"') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      filas.map(function (f) { return '<tr>' + f.map(function (v, j) { return j ? '<td>' + (v === null ? '' : num(v)) + '</td>' : '<th scope="row" class="m-izq">' + esc(v) + '</th>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></details>';
  }

  var puntos = [];
  function graficoPrincipal() {
    var k = kpiPor(estado.kpi), per = estado.periodo, caja = $('#m-grafico');
    var d = datoKpi(k, per), fechas = M.periodos[per].fechas;
    var titulo = k.nombre + (estado.sede >= 0 ? ' · ' + M.sedes[estado.sede] : '');
    $('#m-grafico-titulo').textContent = titulo;
    if (d.serie === null) {
      var motivo = !d.sede ? 'Esta cifra no se separa por sede' + (k[per].por_sede === null && k.tres_meses && k.tres_meses.por_sede ? ' en este periodo' : '') + '.' : (k[per].nota ? 'Sin medir: ' + k[per].nota + '.' : 'Sin medir en este periodo.');
      caja.innerHTML = '<p class="m-sin-grafico">' + esc(motivo) + '</p>';
      $('#m-leyenda').innerHTML = '';
      puntos = [];
      return;
    }
    var g = agrupar(d.serie, fechas);
    var antes = null;
    if (tres()) {
      var dp = datoKpi(k, 'partida');
      if (dp.serie && k.lectura.etq !== 'no comparable') antes = agrupar(dp.serie, M.periodos.partida.fechas);
    }
    var sec = null;
    var kf = kpiPor('formularios');
    if (k.id === 'visitas' && estado.sede < 0 && kf && kf[per].serie) sec = agrupar(kf[per].serie, fechas);

    var cs = window.getComputedStyle(caja), ancho = (caja.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) || 1000, movil = ancho < 560;
    var W = Math.max(ancho, 320), H = movil ? 220 : 280, ml = 44, mr = sec ? 40 : 16, mt = 14, mb = 30;
    var iw = W - ml - mr, ih = H - mt - mb, n = g.length;
    var vmax = techo(Math.max.apply(null, g.map(function (x) { return x.v; }).concat(antes ? antes.map(function (x) { return x.v; }) : [0])) || 1);
    var x = function (i) { return ml + iw * (i + 0.5) / n; };
    var y = function (v) { return mt + ih * (1 - v / vmax); };
    var s = '<svg class="m-grafico" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(titulo + ', ' + (estado.agrupar === 'semana' ? 'por semanas' : 'por días')) + '">';
    for (var t = 0; t <= 4; t++) {
      var v = vmax * t / 4, yy = y(v).toFixed(1);
      s += '<line class="m-rejilla" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + yy + '" y2="' + yy + '"/><text class="m-eje" x="' + (ml - 8) + '" y="' + (+yy + 4) + '" text-anchor="end">' + num(v) + '</text>';
    }
    if (sec) {
      var smax = techo(Math.max.apply(null, sec.map(function (x) { return x.v; })) || 1), bw = iw / n * (estado.agrupar === 'dia' ? 0.55 : 0.3);
      var ys = function (v) { return mt + ih * (1 - v / smax); };
      sec.forEach(function (p, i) {
        if (p.v) s += '<rect class="m-barra-sec" x="' + (x(i) - bw / 2).toFixed(1) + '" y="' + ys(p.v).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (mt + ih - ys(p.v)).toFixed(1) + '" rx="2"/>';
      });
      for (var t2 = 0; t2 <= 4; t2 += 2) s += '<text class="m-eje" x="' + (W - mr + 8) + '" y="' + (ys(smax * t2 / 4) + 4).toFixed(1) + '">' + num(smax * t2 / 4) + '</text>';
    }
    function linea(serie, clase) {
      var pts = serie.slice(0, n).map(function (p, i) { return x(i).toFixed(1) + ',' + y(p.v).toFixed(1); }).join(' ');
      return '<polyline class="' + clase + '" points="' + pts + '"/>';
    }
    if (antes) s += linea(antes, 'm-linea-antes');
    var pts = g.map(function (p, i) { return x(i).toFixed(1) + ',' + y(p.v).toFixed(1); }).join(' ');
    s += '<polygon class="m-area" points="' + x(0).toFixed(1) + ',' + (mt + ih) + ' ' + pts + ' ' + x(n - 1).toFixed(1) + ',' + (mt + ih) + '"/>';
    s += '<polyline class="m-linea" points="' + pts + '"/>';
    var cada = estado.agrupar === 'semana' ? (movil ? 3 : 2) : (movil ? 21 : 14);
    g.forEach(function (p, i) { if (i % cada === 0) s += '<text class="m-eje" x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + fecha(p.desde) + '</text>'; });
    s += '<line class="m-guia" id="m-guia" x1="0" x2="0" y1="' + mt + '" y2="' + (mt + ih) + '" visibility="hidden"/><circle class="m-punto" id="m-punto" r="4" visibility="hidden"/>';
    s += '<rect class="m-captura" x="' + ml + '" y="' + mt + '" width="' + iw + '" height="' + ih + '"/></svg>';
    var cab = [estado.agrupar === 'semana' ? 'Semana' : 'Día', tres() ? nombrePer('tres_meses') : k.nombre];
    if (antes) cab.push(nombrePer('partida'));
    if (sec) cab.push('Formularios');
    s += tablaDatos('m-datos-principal', cab, g.map(function (p, i) {
      var f = [rangoTxt(p), p.v];
      if (antes) f.push(antes[i] ? antes[i].v : null);
      if (sec) f.push(sec[i].v);
      return f;
    }));
    caja.innerHTML = s;
    if (!reducir) { caja.classList.remove('entra'); void caja.offsetWidth; caja.classList.add('entra'); }

    puntos = g.map(function (p, i) { return { x: x(i), y: y(p.v), p: p, antes: antes && antes[i] ? antes[i].v : null, sec: sec ? sec[i].v : null }; });
    var ley = '<span class="m-ley linea">' + esc(tres() ? nombrePer('tres_meses') : k.nombre) + '</span>';
    if (antes) ley += '<span class="m-ley antes">' + esc(nombrePer('partida')) + '</span>';
    if (sec) ley += '<span class="m-ley barra">Formularios</span>';
    $('#m-leyenda').innerHTML = ley;
    conectarTooltip(caja.querySelector('svg'), W);
  }

  function conectarTooltip(svg, W) {
    var tip = $('#m-tooltip'), guia = svg.querySelector('#m-guia'), punto = svg.querySelector('#m-punto');
    function mostrar(i) {
      if (i === null || !puntos[i]) { tip.hidden = true; guia.setAttribute('visibility', 'hidden'); punto.setAttribute('visibility', 'hidden'); return; }
      var q = puntos[i], esc_ = svg.getBoundingClientRect().width / W;
      guia.setAttribute('x1', q.x); guia.setAttribute('x2', q.x); guia.setAttribute('visibility', 'visible');
      punto.setAttribute('cx', q.x); punto.setAttribute('cy', q.y); punto.setAttribute('visibility', 'visible');
      var rango = rangoTxt(q.p);
      var html = '<strong>' + esc(rango) + '</strong><span>' + esc(kpiPor(estado.kpi).nombre) + ': ' + num(q.p.v) + '</span>';
      if (q.antes !== null) html += '<span class="m-tip-antes">' + esc(nombrePer('partida')) + ': ' + num(q.antes) + '</span>';
      if (q.sec !== null) html += '<span>Formularios: ' + num(q.sec) + '</span>';
      tip.innerHTML = html;
      tip.hidden = false;
      var caja = svg.parentNode, izq = caja.offsetLeft + q.x * esc_, arriba = caja.offsetTop + q.y * esc_;
      var tw = tip.offsetWidth;
      tip.style.left = Math.max(8, Math.min(izq - tw / 2, caja.offsetLeft + caja.offsetWidth - tw - 8)) + 'px';
      tip.style.top = (arriba - tip.offsetHeight - 12) + 'px';
    }
    function cercano(ev) {
      var r = svg.getBoundingClientRect(), xx = (ev.clientX - r.left) * W / r.width, mejor = 0;
      puntos.forEach(function (q, i) { if (Math.abs(q.x - xx) < Math.abs(puntos[mejor].x - xx)) mejor = i; });
      return mejor;
    }
    svg.addEventListener('pointermove', function (ev) { estado.foco = cercano(ev); mostrar(estado.foco); });
    svg.addEventListener('pointerleave', function () { estado.foco = null; mostrar(null); });
    svg.setAttribute('tabindex', '0');
    svg.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      var i = estado.foco === null ? 0 : estado.foco + (ev.key === 'ArrowRight' ? 1 : -1);
      estado.foco = Math.max(0, Math.min(puntos.length - 1, i));
      mostrar(estado.foco);
    });
    svg.addEventListener('blur', function () { estado.foco = null; mostrar(null); });
  }

  function graficoIA() {
    var k = kpiPor('ia'), per = estado.periodo;
    var semanas = [];
    for (var i = 0; i < k[per].serie.length; i += 7) semanas.push({ v: k[per].serie.slice(i, i + 7).reduce(function (a, b) { return a + b; }, 0), desde: M.periodos[per].fechas[i] });
    if (semanas.length > 1 && k[per].serie.length % 7 && k[per].serie.length % 7 < 4) semanas[semanas.length - 2].v += semanas.pop().v;  // como en agrupar()
    var W = 560, H = 170, ml = 28, mt = 10, mb = 24, iw = W - ml - 10, ih = H - mt - mb, n = semanas.length;
    var vmax = Math.max.apply(null, semanas.map(function (s) { return s.v; })) || 1;
    vmax = vmax <= 10 ? vmax + (vmax % 2) : techo(vmax);
    var x = function (j) { return ml + iw * j / (n - 1); }, y = function (v) { return mt + ih * (1 - v / vmax); };
    var s = '<svg class="m-grafico" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Visitas semanales desde asistentes de IA">';
    [0, vmax / 2, vmax].forEach(function (v) { s += '<line class="m-rejilla" x1="' + ml + '" x2="' + (W - 10) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="m-eje" x="' + (ml - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + num(v) + '</text>'; });
    s += '<polyline class="m-linea" points="' + semanas.map(function (p, j) { return x(j).toFixed(1) + ',' + y(p.v).toFixed(1); }).join(' ') + '"/>';
    semanas.forEach(function (p, j) { if (j % 4 === 0) s += '<text class="m-eje" x="' + x(j).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (j === 0 ? 'start' : j >= n - 1 ? 'end' : 'middle') + '">' + fecha(p.desde) + '</text>'; });
    return s + '</svg>' + tablaDatos('m-datos-ia', ['Semana desde', 'Visitas desde IA'], semanas.map(function (p) { return [fecha(p.desde), p.v]; }));
  }

  // ---------- piezas del panel ----------
  function pintarControles() {
    var sel = $('#m-sede');
    if (!M.sedes.length) sel.closest('.m-control').hidden = true;
    else if (!sel.options.length) {
      sel.innerHTML = '<option value="-1">' + esc(M.web) + ' · ' + esc(T.todas_las_sedes || 'Todas las sedes') + '</option>' + M.sedes.map(function (s, i) { return '<option value="' + i + '">' + esc((T.sede || '{}').replace('{}', s)) + '</option>'; }).join('');
      sel.value = String(estado.sede);
      sel.addEventListener('change', function () { estado.sede = +sel.value; pintar(); });
    }
    var p = M.periodos[estado.periodo];
    $('#m-fechas').textContent = fecha(p.desde) + ' a ' + fecha(p.hasta) + ' ' + p.hasta.slice(0, 4);
    if (PER.length < 2) $('.m-segmentado').hidden = true;
    $$('[data-periodo]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.periodo === estado.periodo)); });
    $$('[data-agrupar]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.agrupar === estado.agrupar)); });
    if ($('#m-aviso')) $('#m-aviso').hidden = !tres();
    if (tx('subtitulo')) $('#m-subtitulo').textContent = '· ' + tx('subtitulo');
  }

  function pintarKpis() {
    var html = '', previa = null;
    M.kpis.forEach(function (k) {
      var d = datoKpi(k, estado.periodo);
      var cab = k.etapa !== previa ? '<span class="m-etapa">' + esc(k.etapa) + '</span>' : '<span class="m-etapa vacia" aria-hidden="true">.</span>';
      previa = k.etapa;
      var valor, cls = '', nota = d.nota || '';
      if (!d.sede) { valor = 'Sin dato'; cls = ' sin-medir'; nota = k.tres_meses && k.tres_meses.por_sede && !tres() ? 'por sede, solo desde el arreglo' : 'no se separa por sede'; }
      else if (d.total === null) { valor = 'Sin medir'; cls = ' sin-medir'; }
      else valor = num(d.total);
      var lk = lecturaKpi(k), lec = tres() && d.sede && d.total !== null ? chipLectura(lk) + (lk.nota ? '<span class="m-kpi-nota">' + esc(lk.nota) + '</span>' : '') : '';
      html += '<button type="button" class="m-kpi' + cls + '" data-kpi="' + k.id + '" aria-pressed="' + (estado.kpi === k.id) + '">' + cab +
        '<span class="m-kpi-nombre">' + esc(k.nombre) + '</span><span class="m-kpi-valor">' + esc(valor) + '</span>' +
        (lec || (nota ? '<span class="m-kpi-nota">' + esc(nota) + '</span>' : '<span class="m-kpi-nota">&nbsp;</span>')) + '</button>';
    });
    var cont = $('#m-kpis');
    cont.innerHTML = html;
    $$('.m-kpi', cont).forEach(function (b) { b.addEventListener('click', function () { estado.kpi = b.dataset.kpi; pintar(); }); });
  }

  function tarjeta(nombre) { return $('[data-tarjeta="' + nombre + '"]'); }

  function pintarCanales() {
    var t = tarjeta('canales');
    pestanas($('.m-pestanas', t), ['Canal', 'Fuente', 'Campaña'], 'canales');
    var filas = [M.canales, M.fuentes, M.campanas][estado.tab.canales];
    var nota = estado.sede >= 0 ? '<p class="m-pie">Canales y páginas, siempre de toda la web: no se separan por sede.</p>' : '';
    if (estado.tab.canales === 2 && tx('nota_campanas')) nota += '<p class="m-pie">' + esc(tx('nota_campanas')) + '</p>';
    $('.m-cuerpo', t).innerHTML = listaBarras(filas) + nota;
  }

  function pintarPaginas() {
    var t = tarjeta('paginas');
    pestanas($('.m-pestanas', t), ['Más vistas', 'De entrada'], 'paginas');
    var filas = [M.paginas_vistas, M.paginas_entrada][estado.tab.paginas];
    $('.m-cuerpo', t).innerHTML = listaBarras(filas, estado.tab.paginas ? 'Entradas' : 'Vistas');
  }

  function pintarSedes() {
    if (!M.sedes.length || !kpiPor('fichas') || !kpiPor('fichas')[estado.periodo].por_sede) { tarjeta('sedes').hidden = true; return; }
    var i = idx(), fichas = kpiPor('fichas')[estado.periodo].por_sede, res = kpiPor('resenas')[estado.periodo].por_sede, max = Math.max.apply(null, fichas);
    var html = '<table class="m-tabla"><thead><tr><th>Sede</th><th>Visitas desde la ficha</th><th>Llamadas</th><th>Reseñas</th><th>Nota</th></tr></thead><tbody>';
    M.sedes.forEach(function (s, j) {
      var marca = estado.sede === j ? ' class="elegida"' : '';
      var delta = '';
      html += '<tr' + marca + '><td><span class="m-lista-barra" style="--p:' + (fichas[j] / max * 100).toFixed(0) + '%"></span><span class="m-lista-et">' + esc(s) + '</span></td><td>' + num(fichas[j]) + delta + '</td><td>' + num(M.llamadas_ficha[i][j]) + '</td><td>' + num(res[j]) + '</td><td>' + esc(M.notas_ficha[i][j]) + '</td></tr>';
    });
    html += '</tbody></table><p class="m-pie">Visitas a la web desde la ficha de Google de cada sede. Llamadas: clics en el botón de llamar de la ficha, no los clics en el teléfono de la web. Reseñas y nota, también de la ficha.' + (tx('nota_sedes') ? ' ' + esc(tx('nota_sedes')) : '') + '</p>';
    $('.m-cuerpo', tarjeta('sedes')).innerHTML = html;
  }

  function pintarEmbudo() {
    if (T.titulo_embudo) $('h2', tarjeta('embudo')).textContent = T.titulo_embudo;
    var i = idx(), html = '<ol class="m-embudo">', anchos = [100, 46, 24, 14];
    M.embudo.forEach(function (f, j) {
      var v = f[i + 1], previo = j ? M.embudo[j - 1][i + 1] : null;
      var tasa = j && j < 3 && v !== null && previo ? '<span class="m-embudo-tasa">' + (v / previo * 100).toFixed(1).replace('.', ',') + ' %</span>' : '';
      var sin = v === null;
      html += '<li' + (sin ? ' class="m-sinmedir"' : '') + '><div class="m-embudo-fila"><span>' + esc(f[0]) + '</span><strong>' + (sin ? 'Sin medir' : num(v)) + '</strong>' + tasa + '</div><span class="m-embudo-barra' + (sin ? ' vacia' : '') + '" style="--p:' + anchos[j] + '%"></span></li>';
    });
    html += '</ol><p class="m-pie">Barras a escala visual, no proporcional.' + (estado.sede >= 0 ? ' De toda la web: el embudo no se separa por sede.' : '') + (tx('nota_embudo') ? ' ' + esc(tx('nota_embudo')) : '') + '</p>';
    $('.m-cuerpo', tarjeta('embudo')).innerHTML = html;
  }

  var ESTADOS = { pendiente: 'Pendiente', en_curso: 'En curso', resuelto: 'Resuelto' };
  function pintarHallazgos() {
    var t = tarjeta('hallazgos'), i = idx(), cuenta = { alta: 0, media: 0, baja: 0 };
    M.hallazgos.forEach(function (h) { cuenta[h.gravedad]++; });
    pestanas($('.m-pestanas', t), ['Todos ' + M.hallazgos.length, 'Alta ' + cuenta.alta, 'Media ' + cuenta.media, 'Baja ' + cuenta.baja], 'hallazgos');
    var filtro = [null, 'alta', 'media', 'baja'][estado.tab.hallazgos];
    var abiertos = $$('details[open]', t).map(function (d) { return d.dataset.id; });
    var resueltos = M.hallazgos.filter(function (h) { return h.estado[i] === 'resuelto'; }).length;
    var html = tres() ? '<p class="m-resumen">' + resueltos + ' de ' + M.hallazgos.length + ' resueltos ' + esc(nombrePer('tres_meses').toLowerCase()) + '.</p>' : '';
    html += '<div class="m-hall-cab"><span>Id</span><span>Hallazgo</span><span>Etapa</span><span>Gravedad</span><span>Estado</span></div>';
    M.hallazgos.filter(function (h) { return !filtro || h.gravedad === filtro; }).forEach(function (h) {
      var e = h.estado[i], nota = tres() && h.nota_tres_meses ? '<p><strong>' + esc(nombrePer('tres_meses')) + '.</strong> ' + esc(h.nota_tres_meses) + '.</p>' : '';
      html += '<details class="m-hallazgo" data-id="' + h.id + '"' + (abiertos.indexOf(h.id) >= 0 ? ' open' : '') + '><summary><span class="m-id">' + h.id + '</span><span class="m-hall-tit">' + esc(h.titulo) + '</span><span class="m-chip">' + esc(h.etapa) + '</span><span class="m-grav ' + h.gravedad + '">' + esc(h.gravedad.charAt(0).toUpperCase() + h.gravedad.slice(1)) + '</span><span class="m-estado ' + e + '">' + ESTADOS[e] + '</span></summary>' +
        '<div class="m-hall-det"><p><strong>Qué pasa.</strong> ' + esc(h.que_pasa) + '</p><p><strong>Qué proponemos.</strong> ' + esc(h.propuesta) + '</p>' + nota + '</div></details>';
    });
    $('.m-cuerpo', t).innerHTML = html;
  }

  function pintarMedicion() {
    var i = idx();
    $('.m-cuerpo', tarjeta('medicion')).innerHTML = '<ul class="m-medicion">' + M.medicion.map(function (m) {
      var e = m[i + 1];
      return '<li><span class="m-semaforo ' + e[0] + '" role="img" aria-label="' + ({ ok: 'bien', aviso: 'mejorable', mal: 'mal' })[e[0]] + '"></span><span class="m-med-nom">' + esc(m[0]) + '</span><span class="m-med-det">' + esc(e[1]) + '</span></li>';
    }).join('') + '</ul>';
  }

  function pintarIA() {
    var t = tarjeta('ia'), i = idx(), k = kpiPor('ia');
    pestanas($('.m-pestanas', t), ['Visitas desde IA ' + num(k[estado.periodo].total), 'Cómo te leen', 'Consulta a mano'], 'ia');
    var html = '';
    if (estado.tab.ia === 0) {
      var kv = kpiPor('visitas'), cuota = kv && kv[estado.periodo].total ? k[estado.periodo].total / kv[estado.periodo].total * 100 : null;
      var parte = cuota === null ? '' : cuota < 1 ? ' Son pocas visitas (menos del 1 % del total).' : ' Son el ' + cuota.toFixed(1).replace('.', ',') + ' % de las visitas.';
      html = graficoIA() + listaBarras(M.ia_asistentes) + '<p class="m-pie">Según Google Analytics.' + parte + ' Analytics no ve a quien lee la respuesta y no hace clic.' + (tx('nota_ia') ? ' ' + esc(tx('nota_ia')) : '') + '</p>';
    } else if (estado.tab.ia === 1) {
      html = '<ul class="m-medicion">' + M.como_te_leen.map(function (c) {
        return '<li class="m-sin-semaforo"><span class="m-med-nom">' + esc(c[0]) + '</span><span class="m-med-det">' + esc(c[i + 1]) + '</span></li>';
      }).join('') + '</ul><p class="m-pie">Sobre llms.txt. ' + esc(M.nota_llms) + '</p>';
    } else {
      var sc = 0, sg = 0;
      M.consulta.forEach(function (c) { if (c[1][i]) sc++; if (c[2][i]) sg++; });
      var nc = M.consulta.length;
      html = '<p class="m-resumen">Sale en <strong>' + sc + ' de ' + nc + '</strong> respuestas de ChatGPT y en <strong>' + sg + ' de ' + nc + '</strong> de Gemini.</p>';
      html += '<table class="m-tabla m-consulta"><thead><tr><th>Pregunta</th><th>ChatGPT</th><th>Gemini</th></tr></thead><tbody>' + M.consulta.map(function (c) {
        function si(v) { return '<span class="m-si ' + (v ? 'si' : 'no') + '">' + (v ? 'Sale' : 'No sale') + '</span>'; }
        return '<tr><td>' + esc(c[0]) + (c[1][i] && c[2][i] ? '' : '<span class="m-en-su-lugar">' + (tres() ? 'En su lugar, en la ' + esc(nombrePer('partida').toLowerCase()) + ': ' : 'En su lugar: ') + esc(c[3]) + '</span>') + '</td><td>' + si(c[1][i]) + '</td><td>' + si(c[2][i]) + '</td></tr>';
      }).join('') + '</tbody></table><p class="m-pie">' + esc(T.pie_consulta || 'Consulta puntual hecha a mano: una foto, no un seguimiento.') + (tx('nota_consulta') ? ' ' + esc(tx('nota_consulta')) : '') + '</p>';
    }
    $('.m-cuerpo', t).innerHTML = html;
  }

  // Repintar sustituye los botones con innerHTML: se guarda qué control tenía el foco y se devuelve al equivalente.
  function claveFoco(el) {
    if (!el || !el.closest || !el.closest('.muestra')) return null;
    if (el.dataset && el.dataset.kpi) return '.m-kpi[data-kpi="' + el.dataset.kpi + '"]';
    var t = el.closest('[data-tarjeta]');
    if (el.classList.contains('m-pestana') && t) return '[data-tarjeta="' + t.dataset.tarjeta + '"] .m-pestana[data-i="' + el.dataset.i + '"]';
    if (el.closest('#m-grafico') && el.tagName.toLowerCase() === 'svg') return '#m-grafico svg';
    return null;
  }

  function pintar() {
    var clave = claveFoco(document.activeElement);
    pintarControles();
    pintarKpis();
    graficoPrincipal();
    pintarCanales();
    pintarPaginas();
    pintarSedes();
    pintarEmbudo();
    pintarHallazgos();
    pintarMedicion();
    pintarIA();
    if (clave && (!document.activeElement || document.activeElement === document.body)) {
      var nuevo = $(clave);
      if (nuevo) nuevo.focus({ preventScroll: true });
    }
  }

  // ---------- arranque ----------
  $$('[data-periodo]').forEach(function (b) { b.addEventListener('click', function () { estado.periodo = b.dataset.periodo; pintar(); }); });
  $$('[data-agrupar]').forEach(function (b) { b.addEventListener('click', function () { estado.agrupar = b.dataset.agrupar; pintar(); }); });
  // Estado inicial desde la URL (?periodo=tres_meses&sede=3&kpi=llamadas&ia=2), para enlazar una vista concreta.
  try {
    var q = new URLSearchParams(location.search);
    if (PER.indexOf(q.get('periodo')) >= 0) estado.periodo = q.get('periodo');
    if (q.get('sede') !== null && +q.get('sede') >= 0 && +q.get('sede') < M.sedes.length) { estado.sede = +q.get('sede'); }
    if (q.get('kpi') && kpiPor(q.get('kpi'))) estado.kpi = q.get('kpi');
    if (q.get('agrupar') === 'dia') estado.agrupar = 'dia';
    ['canales', 'paginas', 'hallazgos', 'ia'].forEach(function (c) { var v = +q.get(c); if (v >= 0 && v <= 3) estado.tab[c] = v; });
  } catch (e) { /* navegador sin URLSearchParams: estado por defecto */ }
  ['#m-controles', '#m-principal', '#m-tarjetas'].forEach(function (s) { $(s).hidden = false; });
  if ($('#m-estatico')) $('#m-estatico').hidden = true;
  var espera;
  window.addEventListener('resize', function () {
    clearTimeout(espera);
    espera = setTimeout(function () {
      var clave = claveFoco(document.activeElement);
      graficoPrincipal();
      if (clave && document.activeElement === document.body && $(clave)) $(clave).focus({ preventScroll: true });
    }, 150);
  });
  pintar();
})();
