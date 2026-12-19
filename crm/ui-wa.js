/**
 * ui-wa.js — PrintCRM Web con aspecto de WhatsApp.
 * Se carga DESPUÉS de app.js y redefine las pantallas: lista de chats (número, pedidos y lo que debe),
 * cliente (cabecera tipo chat, deuda bien visible, pedidos con su imagen, archivos, pagos),
 * calculadora con envío del presupuesto a WhatsApp y "Registrar pago" (lo aplica la extensión).
 */
const NOMBRE_CARPETA_ACCIONES = 'PrintCRM web acciones';
const PRICING = window.PrintCRM && window.PrintCRM.Pricing;

// ---------- utilidades ----------
const COLORES_AVATAR = ['#00a884', '#e74c3c', '#8e44ad', '#e67e22', '#2980b9', '#d81b60', '#16a085', '#7f8c8d'];
function inicialDe(c) { const m = String(c.nombre || '').match(/\p{L}/u); return m ? m[0].toUpperCase() : '#'; }
function colorAvatar(c) { const s = inicialDe(c) + String(c.id); let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COLORES_AVATAR[h % COLORES_AVATAR.length]; }
function avatarHtml(c, tam) {
  const t = tam || 48;
  if (c.foto && /^(https?:|data:)/.test(c.foto)) return `<img class="wa-avatar" style="width:${t}px;height:${t}px" src="${escaparHtml(c.foto)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=&quot;wa-avatar&quot; style=&quot;width:${t}px;height:${t}px;background:${colorAvatar(c)}&quot;>${inicialDe(c)}</span>'" />`;
  return `<span class="wa-avatar" style="width:${t}px;height:${t}px;background:${colorAvatar(c)};font-size:${Math.round(t * 0.42)}px">${inicialDe(c)}</span>`;
}
function digitosWa(c) { return c && c.numeroConfirmado && c.numero && !/^fb:/.test(c.numero) ? String(c.numero).replace(/\D/g, '') : ''; }
function tituloCliente(c) { const n = formatearNumero(c); return c.nombre && c.nombre !== c.numero && !/^\+?[\d\s]+$/.test(c.nombre) ? c.nombre : (n || c.nombre); }
function vigente(a) { return !a.reemplazadaPor; }
function esImg(a) { return a.tipo === 'imagen' || a.tipo === 'logo'; }

// La miniatura de un pedido: su última versión vigente
function archivoDePedido(t) {
  const l = datos().archivos.filter((a) => a.trabajoId === t.id && esImagen(a) && esImg(a));
  return l.find(vigente) || l[0] || null;
}

// ---------- lista de chats ----------
function fechaCorta(iso) {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  const hoy = new Date(); const ayer = new Date(Date.now() - 864e5);
  if (d.toDateString() === hoy.toDateString()) return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === ayer.toDateString()) return 'Ayer';
  return formatearFecha(iso);
}
function etiquetaDia(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  const hoy = new Date(); const ayer = new Date(Date.now() - 864e5);
  if (d.toDateString() === hoy.toDateString()) return 'HOY';
  if (d.toDateString() === ayer.toDateString()) return 'AYER';
  return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();
}
function filaChat(f) {
  const c = f.cliente;
  const titulo = tituloCliente(c);
  const sub = formatearNumero(c) && titulo !== formatearNumero(c) ? formatearNumero(c) : '';
  const resumen = f.activos.length ? f.activos.slice(0, 2).map((t) => escaparHtml(t.nombre || t.descripcion || 'Pedido')).join(' · ') : 'Sin pedidos por entregar';
  const ult = [...pedidosDeCliente(c.id).map((t) => t.fecha), ...datos().pagos.filter((p) => p.clienteId === c.id).map((p) => p.fecha)].filter(Boolean).sort().pop();
  return `<div class="wa-fila ${c.id === state.clienteId ? 'wa-fila--sel' : ''}" data-cliente="${c.id}">
    ${avatarHtml(c, 52)}
    <div class="wa-fila__centro">
      <div class="wa-fila__titulo">${escaparHtml(titulo)}</div>
      ${sub ? `<div class="wa-fila__num">${escaparHtml(sub)}</div>` : ''}
      <div class="wa-fila__sub">${resumen}</div>
    </div>
    <div class="wa-fila__der">
      <div class="wa-hora ${f.activos.length ? 'wa-hora--v' : ''}">${fechaCorta(ult)}</div>
      <div class="wa-fila__der2">${f.deuda > 0 ? `<span class="wa-debe">${formatearMoneda(f.deuda)}</span>` : '<span class="wa-aldia">Al día ✔</span>'}${f.activos.length ? `<span class="wa-cuenta">${f.activos.length}</span>` : ''}</div>
    </div>
  </div>`;
}
function tarjetaCliente(f) { return filaChat(f); }

function sinResultados(q, dq) {
  if (q && dq.length >= 7) {
    const num = dq.length === 9 ? '51' + dq : dq; // número peruano de 9 dígitos: se le pone 51
    return `<div class="wa-nuevo"><p>No hay ningún cliente con ese número.</p><a class="wa-btn-pago" href="https://wa.me/${num}" target="_blank" rel="noopener">💬 Ir a WhatsApp: +${num}</a></div>`;
  }
  return q ? '<p class="vacio">Sin resultados.</p>' : '<p class="vacio">Nada por aquí 🎉</p>';
}

function renderizarPrincipal(cont) {
  const filas = datos().clientes.map(resumenCliente);
  const porEntregar = filas.filter((f) => f.activos.length);
  const conDeuda = filas.filter((f) => f.deuda > 0);
  const totalDeuda = conDeuda.reduce((a, f) => a + f.deuda, 0);
  const q = state.texto.trim().toLowerCase();
  const dq = q.replace(/\D/g, '');
  // Con texto en el buscador se busca en TODOS los clientes (sin importar el filtro elegido)
  let lista = q
    ? filas.filter((f) => f.cliente.nombre.toLowerCase().includes(q) || (dq && String(f.cliente.numero || '').replace(/\D/g, '').includes(dq)))
    : state.vista === 'deuda' ? conDeuda : state.vista === 'todos' ? filas : porEntregar;
  lista = lista.slice().sort((a, b) => b.deuda - a.deuda || a.cliente.nombre.localeCompare(b.cliente.nombre));
  cont.innerHTML = `
    <main class="wa-lista-pagina">
      <div class="wa-top">
        <input type="search" id="buscador" class="wa-buscador" placeholder="Buscar por nombre o número" value="${escaparHtml(state.texto)}" />
        <div class="wa-chips">
          <button type="button" class="wa-chip ${!state.texto.trim() && state.vista === 'entregar' ? 'wa-chip--on' : ''}" data-vista="entregar">Por entregar</button>
          <button type="button" class="wa-chip ${!state.texto.trim() && state.vista === 'deuda' ? 'wa-chip--on' : ''}" data-vista="deuda">Con deuda</button>
          <button type="button" class="wa-chip ${!state.texto.trim() && state.vista === 'todos' ? 'wa-chip--on' : ''}" data-vista="todos">Todos</button>
        </div>
      </div>
      <div id="lista" class="wa-scroll">${lista.length ? lista.map(filaChat).join('') : sinResultados(q, dq)}</div>
      <div class="wa-resumen"><div><b>${porEntregar.reduce((a, f) => a + f.activos.length, 0)}</b><span>por entregar</span></div><div><b>${conDeuda.length}</b><span>con deuda</span></div><div class="wa-resumen__debe"><b>${formatearMoneda(totalDeuda)}</b><span>por cobrar</span></div></div>
    </main>`;
  cont.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => { state.vista = b.dataset.vista; renderizar(); }));
  const buscador = cont.querySelector('#buscador');
  buscador.addEventListener('input', () => {
    state.texto = buscador.value;
    const pos = buscador.selectionStart;
    renderizar();
    const n = document.getElementById('buscador');
    n.focus(); n.setSelectionRange(pos, pos);
  });
  cont.querySelectorAll('[data-cliente]').forEach((el) => el.addEventListener('click', () => {
    state.clienteId = Number(el.dataset.cliente); state.tab = 'pedidos'; window.scrollTo(0, 0); renderizar();
  }));
}

// ---------- cliente ----------
function renderizarCliente(cont) {
  const c = datos().clientes.find((x) => x.id === state.clienteId);
  const f = resumenCliente(c);
  const num = formatearNumero(c);
  const dig = digitosWa(c);
  const enviados = (state.pagosEnviados || []).filter((p) => p.clienteId === c.id);
  cont.innerHTML = `
    <div class="wa-cab">
      <button type="button" class="wa-cab__atras" id="btnVolver" aria-label="Volver">←</button>
      ${avatarHtml(c, 40)}
      <div class="wa-cab__txt"><div class="wa-cab__nombre">${escaparHtml(tituloCliente(c))}</div><div class="wa-cab__num">${escaparHtml(num && tituloCliente(c) !== num ? num : (f.activos.length ? f.activos.length + ' pedido(s) por entregar' : ''))}</div></div>
      <button type="button" class="wa-cab__btn" id="btnCalc" title="Calculadora">🧮</button>
      ${dig ? `<a class="wa-cab__btn" href="https://wa.me/${dig}" target="_blank" rel="noopener" title="Abrir su chat de WhatsApp">💬</a>` : ''}
    </div>
    <main class="wa-cliente">
      <div class="wa-deuda ${f.deuda > 0 ? 'wa-deuda--debe' : 'wa-deuda--ok'}">
        <div><div class="wa-deuda__et">${f.deuda > 0 ? 'Debe' : 'Todo pagado'}</div><div class="wa-deuda__monto">${f.deuda > 0 ? formatearMoneda(f.deuda) : '✔ Al día'}</div></div>
        ${f.deuda > 0 ? '<button type="button" class="wa-btn-pago" id="btnPago">💰 Registrar pago</button>' : ''}
      </div>
      ${enviados.map((p) => `<div class="wa-aviso">⏳ Pago de ${formatearMoneda(p.monto)} enviado: la extensión lo aplicará en unos segundos (se actualiza solo).</div>`).join('')}
      <div class="wa-tabs">
        <button type="button" class="wa-tab ${state.tab === 'pedidos' ? 'wa-tab--on' : ''}" data-tab="pedidos">🛠️ Pedidos</button>
        <button type="button" class="wa-tab ${state.tab === 'archivos' ? 'wa-tab--on' : ''}" data-tab="archivos">🖼️ Archivos</button>
        <button type="button" class="wa-tab ${state.tab === 'pagos' ? 'wa-tab--on' : ''}" data-tab="pagos">💳 Pagos</button>
      </div>
      <div id="panelContenido"></div>
      <button type="button" class="wa-captura" id="btnCaptura">📸 Captura rápida para compartir</button>
    </main>`;
  cont.querySelector('#btnVolver').addEventListener('click', () => { state.clienteId = null; renderizar(); });
  cont.querySelector('#btnCaptura').addEventListener('click', () => abrirCaptura(c));
  cont.querySelector('#btnCalc').addEventListener('click', () => abrirCalculadora(c));
  const bp = cont.querySelector('#btnPago');
  if (bp) bp.addEventListener('click', () => abrirRegistrarPago(c, f.deuda));
  cont.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { state.tab = b.dataset.tab; renderizar(); }));
  const panel = cont.querySelector('#panelContenido');
  if (state.tab === 'archivos') renderizarArchivos(panel, c);
  else if (state.tab === 'pagos') renderizarPagosCliente(panel, c);
  else renderizarPedidos(panel, c, f);
}

function renderizarPedidos(panel, c, f) {
  const todos = pedidosDeCliente(c.id).sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  const activos = todos.filter((t) => esPedidoConfirmado(t) && t.estado !== 'entregado');
  const cotiz = todos.filter((t) => t.estado === 'cotizacion');
  const hechos = todos.filter((t) => t.estado === 'entregado' || t.estado === 'cancelado');
  const hora = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }); };
  const ticks = (t) => t.estado === 'entregado' ? '<span class="wa-ticks wa-ticks--azul">✓✓</span>' : t.estado === 'terminado' ? '<span class="wa-ticks">✓✓</span>' : '<span class="wa-ticks">✓</span>';
  const burbuja = (t) => {
    const a = archivoDePedido(t);
    const pend = f.pendientes.has(t.id) ? f.pendientes.get(t.id) : null;
    return `<div class="wa-burbuja">
      ${a ? `<div class="wa-burbuja__img" data-img-archivo="${a.id}">…</div>` : ''}
      <div class="wa-burbuja__nombre">${escaparHtml(t.nombre || t.descripcion || 'Pedido')}${Number(t.cantidad) > 1 ? ` ×${t.cantidad}` : ''}</div>
      <div class="wa-burbuja__fila">${badgeEstado(t.estado)}<span class="wa-burbuja__precio">${formatearMoneda(t.precio)}</span></div>
      <div class="wa-burbuja__pie"><span>${t.fechaEntrega ? `Entrega ${escaparHtml(String(t.fechaEntrega).slice(0, 10))}` : ''}</span>${pend === null ? '' : pend > 0 ? `<b class="wa-falta">Falta ${formatearMoneda(pend)}</b>` : '<b class="wa-pagado">Pagado ✔</b>'}<span class="wa-hora-b">${hora(t.fecha)} ${ticks(t)}</span></div>
    </div>`;
  };
  const conDias = (lista) => { let dia = ''; return lista.map((t) => { const d = etiquetaDia(t.fecha); const pill = d && d !== dia ? `<div class="wa-dia"><span>${escaparHtml(d)}</span></div>` : ''; dia = d || dia; return pill + burbuja(t); }).join(''); };
  const seccion = (titulo, lista, abierto) => lista.length ? `<details class="wa-sec" ${abierto ? 'open' : ''}><summary>${titulo} <span>${lista.length}</span></summary><div class="wa-fondo">${conDias(lista)}</div></details>` : '';
  panel.innerHTML = (activos.length || cotiz.length || hechos.length)
    ? seccion('🛠️ Por entregar', activos, true) + seccion('📝 Cotizaciones', cotiz, false) + seccion('✅ Entregados / cancelados', hechos, false)
    : '<p class="vacio">Sin pedidos.</p>';
  cargarImagenesDiferidas(panel);
}

// ---------- archivos: pagos aparte, diseños por pedido, miniaturas chicas ----------
function renderizarArchivos(panel, c) {
  const todos = archivosDeCliente(c.id);
  const pagos = todos.filter((a) => a.tipo === 'captura_pago');
  const imagenes = todos.filter((a) => esImg(a) && vigente(a));
  const otros = todos.filter((a) => a.tipo !== 'captura_pago' && !esImg(a));
  const sub = state.subArch || 'archivos';
  const abiertos = state.gruposAbiertos || (state.gruposAbiertos = new Set());
  const tile = (a) => esImagen(a) ? `<div class="wa-tile" data-img-archivo="${a.id}" title="${escaparHtml(a.notas || a.nombre || '')}">…</div>` : `<div class="wa-tile wa-tile--doc" title="${escaparHtml(a.nombre)}">📄</div>`;
  const grupo = (id, cab, lista) => `<div class="wa-grupo"><div class="wa-grupo__cab">${cab}</div><div class="wa-grid${abiertos.has(id) || lista.length <= 6 ? '' : ' wa-grid--corto'}">${lista.map(tile).join('')}</div>${lista.length > 6 ? `<button type="button" class="wa-mas" data-mas="${id}">${abiertos.has(id) ? 'Ver menos' : `Ver todas (${lista.length})`}</button>` : ''}</div>`;
  let html = `<div class="wa-subtabs"><button type="button" class="wa-chip ${sub === 'archivos' ? 'wa-chip--on' : ''}" data-sub="archivos">🖼️ Archivos</button><button type="button" class="wa-chip ${sub === 'pagos' ? 'wa-chip--on' : ''}" data-sub="pagos">💳 Pagos (${pagos.length})</button></div>`;
  if (sub === 'pagos') {
    html += pagos.length ? grupo('pagos', '<span class="wa-grupo__sub">Capturas de pago</span>', pagos) : '<p class="vacio">Sin capturas de pago.</p>';
  } else {
    const trabajos = pedidosDeCliente(c.id).filter((t) => t.estado !== 'cancelado').sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    const ids = new Set(trabajos.map((t) => t.id));
    trabajos.forEach((t) => { const l = imagenes.filter((a) => a.trabajoId === t.id); if (l.length) html += grupo('t' + t.id, `<b>${escaparHtml(t.nombre || 'Pedido')}</b> ${badgeEstado(t.estado)}`, l); });
    const sueltas = imagenes.filter((a) => !a.trabajoId || !ids.has(a.trabajoId));
    if (sueltas.length) html += grupo('suelto', '<b>Sin pedido</b>', sueltas);
    if (otros.length) html += grupo('otros', '<b>📎 Otros archivos</b>', otros);
    if (!imagenes.length && !otros.length) html += '<p class="vacio">Sin archivos.</p>';
  }
  panel.innerHTML = html;
  panel.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => { state.subArch = b.dataset.sub; renderizar(); }));
  panel.querySelectorAll('[data-mas]').forEach((b) => b.addEventListener('click', () => { const g = b.dataset.mas; abiertos.has(g) ? abiertos.delete(g) : abiertos.add(g); renderizar(); }));
  cargarImagenesDiferidas(panel);
}

function renderizarPagosCliente(panel, c) {
  const lista = datos().pagos.filter((p) => p.clienteId === c.id).sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  const total = lista.reduce((a, p) => a + (Number(p.monto) || 0), 0);
  panel.innerHTML = lista.length
    ? `<div class="wa-pagos-total">Total pagado: <b>${formatearMoneda(total)}</b></div>` + lista.map((p) => `<div class="wa-pago"><div><b>${formatearMoneda(p.monto)}</b><div class="wa-pago__meta">${escaparHtml(p.metodo || '')}${p.observaciones ? ' · ' + escaparHtml(p.observaciones) : ''}</div></div><div class="wa-pago__fecha">${formatearFechaHora(p.fecha)}</div></div>`).join('')
    : '<p class="vacio">Sin pagos registrados.</p>';
}

// ---------- calculadora + presupuesto a WhatsApp ----------
function configPrecios() {
  const cfg = state.paquete && state.paquete.config;
  return cfg && cfg.materiales ? cfg : { materiales: PRICING.MATERIALES_DEFECTO };
}
function abrirCalculadora(cli) {
  if (!PRICING) return toast('No se cargó la calculadora', 'error');
  const cfg = configPrecios();
  const items = [];
  const rolInicial = (cli && cli.rolPrecio) || 'cliente';
  const mats = PRICING.MATERIALES;
  const clientes = state.paquete ? datos().clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)) : [];
  let clienteSel = cli || null;
  const modal = abrirModal({
    titulo: '🧮 Calculadora',
    contenidoHtml: `
      <div class="calc">
        ${!cli && clientes.length ? `<label>Cliente (para enviar por WhatsApp)<select id="cCliente"><option value="">— Sin cliente —</option>${clientes.map((c) => `<option value="${c.id}">${escaparHtml(tituloCliente(c))}</option>`).join('')}</select></label>` : ''}
        <div class="calc__fila">
          <label>Material<select id="cMat">${mats.map((m) => `<option value="${m}">${PRICING.ETIQUETAS_MATERIAL[m]}</option>`).join('')}</select></label>
          <label>Tarifa<select id="cRol">${PRICING.ROLES.map((r) => `<option value="${r}" ${r === rolInicial ? 'selected' : ''}>${PRICING.ETIQUETAS_ROL[r]}</option>`).join('')}</select></label>
        </div>
        <div class="calc__fila">
          <label id="cGrosorW">Grosor<select id="cGrosor"><option value="1">Grueso **</option><option value="0">Delgado *</option></select></label>
          <label><span id="cAltoEt">Alto (m)</span><input id="cAlto" type="number" inputmode="decimal" step="0.01" min="0" placeholder="1.00" /></label>
          <label id="cAnchoW">Ancho (m)<input id="cAncho" type="number" inputmode="decimal" step="0.01" min="0" placeholder="2.00" /></label>
          <label>Cant.<input id="cCant" type="number" inputmode="numeric" min="1" value="1" /></label>
        </div>
        <div class="calc__res" id="cRes">Escribe las medidas</div>
        <button type="button" class="boton boton--primario boton--full" id="cAgregar">➕ Agregar al presupuesto</button>
        <div class="captura-seccion">Presupuesto</div>
        <div id="cLista"><p class="vacio" style="padding:8px">Aún no hay nada agregado.</p></div>
      </div>`,
    botones: [
      { texto: 'Cerrar', tipo: 'secundario', onClick: cerrarModal },
      { texto: '📋 Copiar', tipo: 'secundario', onClick: async () => { if (!items.length) return toast('Agrega algo primero', 'info'); try { await navigator.clipboard.writeText(textoPresupuesto()); toast('Presupuesto copiado', 'exito'); } catch (e) { toast('No se pudo copiar', 'error'); } } },
      { texto: '📲 Enviar por WhatsApp', tipo: 'primario', onClick: () => {
        if (!items.length) return toast('Agrega algo al presupuesto primero', 'info');
        const dig = digitosWa(clienteSel);
        window.open(`https://wa.me/${dig}?text=${encodeURIComponent(textoPresupuesto())}`, '_blank', 'noopener');
      } },
    ],
  });
  modal.classList.add('modal--ancho');
  const $ = (id) => modal.querySelector(id);
  const matSel = () => $('#cMat').value;
  const dims = () => cfg.materiales[matSel()].dimensiones;
  function ajustarCampos() {
    const cm = cfg.materiales[matSel()];
    $('#cGrosorW').style.display = cm.tieneVariantes ? '' : 'none';
    $('#cAnchoW').style.display = cm.dimensiones === 2 ? '' : 'none';
    $('#cAltoEt').textContent = cm.dimensiones === 2 ? 'Alto (m)' : 'Largo (m)';
  }
  function calcular() {
    const alto = Number($('#cAlto').value), ancho = Number($('#cAncho').value);
    if (!(alto > 0) || (dims() === 2 && !(ancho > 0))) return null;
    try {
      return PRICING.calcularPresupuesto({ material: matSel(), rol: $('#cRol').value, config: cfg, alto, ancho, esGrueso: $('#cGrosor').value === '1' });
    } catch (e) { return null; }
  }
  function previa() {
    const r = calcular();
    const cant = Math.max(1, Number($('#cCant').value) || 1);
    $('#cRes').innerHTML = r ? `<b>${escaparHtml(r.detalleTexto)}</b><br>${formatearMoneda(r.total)}${cant > 1 ? ` × ${cant} = <b>${formatearMoneda(r.total * cant)}</b>` : ''}` : 'Escribe las medidas';
  }
  const lineaTexto = (it) => `${it.detalle}${it.cant > 1 ? ` (x${it.cant})` : ''} = ${formatearMoneda(it.total * it.cant)}`;
  function textoPresupuesto() {
    const total = items.reduce((a, it) => a + it.total * it.cant, 0);
    return ['Presupuesto:', ...items.map(lineaTexto), `Total: ${formatearMoneda(total)}`].join('\n');
  }
  function pintarLista() {
    const total = items.reduce((a, it) => a + it.total * it.cant, 0);
    $('#cLista').innerHTML = items.length
      ? items.map((it, i) => `<div class="calc__item"><span>${escaparHtml(lineaTexto(it))}</span><button type="button" data-quitar="${i}" aria-label="Quitar">✕</button></div>`).join('') + `<div class="calc__total">Total: ${formatearMoneda(total)}</div>`
      : '<p class="vacio" style="padding:8px">Aún no hay nada agregado.</p>';
    $('#cLista').querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { items.splice(Number(b.dataset.quitar), 1); pintarLista(); }));
  }
  ['#cMat', '#cRol', '#cGrosor', '#cAlto', '#cAncho', '#cCant'].forEach((s) => $(s).addEventListener('input', () => { if (s === '#cMat') ajustarCampos(); previa(); }));
  $('#cAgregar').addEventListener('click', () => {
    const r = calcular();
    if (!r) return toast('Completa las medidas', 'info');
    items.push({ detalle: PRICING.expandirCodigos(r.detalleTexto), total: r.total, cant: Math.max(1, Number($('#cCant').value) || 1) });
    $('#cAlto').value = ''; $('#cAncho').value = ''; $('#cCant').value = '1';
    previa(); pintarLista(); $('#cAlto').focus();
  });
  const sc = $('#cCliente');
  if (sc) sc.addEventListener('change', () => {
    clienteSel = datos().clientes.find((c) => c.id === Number(sc.value)) || null;
    if (clienteSel && clienteSel.rolPrecio) { $('#cRol').value = clienteSel.rolPrecio; previa(); }
  });
  ajustarCampos();
}

// ---------- registrar pago (lo aplica la extensión) ----------
async function carpetaAcciones() {
  const auth = { headers: { Authorization: `Bearer ${state.accessToken}` } };
  const q = encodeURIComponent(`name='${NOMBRE_CARPETA_ACCIONES}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const r = await fetch(`${DRIVE_FILES_API}?q=${q}&fields=files(id)`, auth);
  if (!r.ok) throw new Error('No se pudo buscar la carpeta en Drive (' + r.status + ')');
  const f = ((await r.json()).files || [])[0];
  if (f) return f.id;
  const c = await fetch(`${DRIVE_FILES_API}?fields=id`, { method: 'POST', headers: { Authorization: `Bearer ${state.accessToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: NOMBRE_CARPETA_ACCIONES, mimeType: 'application/vnd.google-apps.folder' }) });
  if (!c.ok) throw new Error('No se pudo crear la carpeta en Drive (' + c.status + ')');
  return (await c.json()).id;
}
async function enviarAccionWeb(accion) {
  const carpeta = await carpetaAcciones();
  const nombre = `webpago-${accion.id}.json`;
  const limite = '-------printcrm' + Date.now();
  const cuerpo = `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nombre, parents: [carpeta], mimeType: 'application/json' })}\r\n--${limite}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(accion)}\r\n--${limite}--`;
  const r = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id`, { method: 'POST', headers: { Authorization: `Bearer ${state.accessToken}`, 'Content-Type': `multipart/related; boundary=${limite}` }, body: cuerpo });
  if (!r.ok) throw new Error('No se pudo enviar el pago a Drive (' + r.status + ')');
}
function abrirRegistrarPago(c, deuda) {
  const ids = [];
  const dig = digitosWa(c);
  if (dig) ids.push('wa:' + dig);
  const fb = c.fbId || (/^fb:/.test(c.numero || '') ? String(c.numero).slice(3) : '');
  if (fb) ids.push('fb:' + fb);
  if (!ids.length) return toast('Este cliente no tiene número confirmado: registra el pago desde la extensión.', 'error');
  const modal = abrirModal({
    titulo: '💰 Registrar pago',
    contenidoHtml: `<div class="calc"><p style="margin:0 0 8px">${escaparHtml(tituloCliente(c))} debe <b>${formatearMoneda(deuda)}</b>.</p>
      <label>Monto recibido<input id="pMonto" type="number" inputmode="decimal" step="0.01" min="0" value="${deuda.toFixed(2)}" /></label>
      <label>Método<select id="pMetodo"><option>Efectivo</option><option>Yape</option><option>Plin</option><option>Transferencia</option><option>Otro</option></select></label>
      <label>Nota (opcional)<input id="pNota" type="text" /></label>
      <p class="calc__aviso">Al guardar, la extensión lo registra sola (si está cerrada, lo hace al abrirla) y se reparte entre los pedidos pendientes.</p></div>`,
    botones: [
      { texto: 'Cancelar', tipo: 'secundario', onClick: cerrarModal },
      { texto: 'Guardar pago', tipo: 'primario', onClick: async (m) => {
        const monto = Number(m.querySelector('#pMonto').value);
        if (!(monto > 0)) return toast('Escribe un monto válido', 'error');
        const accion = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), tipo: 'pago', ids, clienteNombre: c.nombre, monto, metodo: m.querySelector('#pMetodo').value, observaciones: ('Desde la web ' + m.querySelector('#pNota').value).trim(), ts: Date.now() };
        try {
          await enviarAccionWeb(accion);
          (state.pagosEnviados = state.pagosEnviados || []).push({ clienteId: c.id, monto, id: accion.id, hasta: Date.now() + 10 * 60000 });
          cerrarModal();
          toast('Pago enviado: la extensión lo aplicará en segundos', 'exito');
          renderizar();
        } catch (e) { toast(e.message || 'No se pudo enviar el pago', 'error'); }
      } },
    ],
  });
}

// ---------- botón calculadora en la cabecera + recarga automática ----------
(function () {
  const h = document.querySelector('header.app-header');
  if (h && !document.getElementById('btnCalcGlobal')) {
    const b = document.createElement('button');
    b.id = 'btnCalcGlobal'; b.className = 'btn'; b.textContent = '🧮 Calculadora';
    b.addEventListener('click', () => abrirCalculadora(null));
    h.insertBefore(b, document.getElementById('btnConectar'));
  }
  let ultima = null;
  setInterval(async () => {
    try {
      if (!state.accessToken || document.hidden || modalActual) return;
      const a = await buscarArchivoBackup();
      if (!a) return;
      if (ultima && a.modifiedTime !== ultima) {
        await cargarDesdeGoogleDrive();
        state.pagosEnviados = (state.pagosEnviados || []).filter((p) => p.hasta > Date.now() && !datos().pagos.some((x) => x.clienteId === p.clienteId && String(x.observaciones || '').includes('Desde la web') && Math.abs(Number(x.monto) - p.monto) < 0.005));
        renderizar();
      }
      ultima = a.modifiedTime;
    } catch (e) { /* se reintenta */ }
  }, 15000);
})();


// ---------- estructura tipo WhatsApp: PC = lista + chat; celular = una pantalla a la vez ----------
function renderizar() {
  const root = document.getElementById('appRoot');
  if (!state.paquete) return;
  if (state.clienteId !== null && !datos().clientes.some((c) => c.id === state.clienteId)) state.clienteId = null;
  const enChat = state.clienteId !== null;
  const antes = root.querySelector('#lista');
  const scrollLista = antes ? antes.scrollTop : 0;
  const hdr = document.querySelector('header.app-header');
  if (hdr) document.documentElement.style.setProperty('--hdr', hdr.offsetHeight + 'px');
  const filasR = datos().clientes.map(resumenCliente);
  const nEntregar = filasR.filter((f) => f.activos.length).length;
  const nDeuda = filasR.filter((f) => f.deuda > 0).length;
  const item = (id, ico, et, badge, on) => `<button type="button" class="wa-rail__btn ${on ? 'wa-rail__btn--on' : ''}" data-rail="${id}" title="${et}" aria-label="${et}"><span class="wa-rail__ico">${ico}${badge ? `<span class="wa-rail__badge">${badge}</span>` : ''}</span><span class="wa-rail__et">${et}</span></button>`;
  root.innerHTML = `<div class="wa-app ${enChat ? 'wa-app--chat' : ''}">
    <nav class="wa-rail">
      <div class="wa-rail__arriba">
        ${item('chats', '💬', 'Chats', nEntregar, state.vista !== 'deuda')}
        ${item('deudas', '💰', 'Deudas', nDeuda, state.vista === 'deuda')}
        ${item('calc', '🧮', 'Calculadora', 0, false)}
      </div>
      <div class="wa-rail__abajo">
        ${item('recargar', '🔄', 'Recargar', 0, false)}
        <span class="wa-rail__logo" title="PrintCRM Web">🖨️</span>
      </div>
    </nav>
    <aside class="wa-side" id="waSide"></aside><section class="wa-main" id="waMain"></section></div>`;
  root.querySelectorAll('[data-rail]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.rail;
    if (k === 'chats') { state.vista = 'entregar'; state.texto = ''; renderizar(); }
    else if (k === 'deudas') { state.vista = 'deuda'; state.texto = ''; renderizar(); }
    else if (k === 'calc') abrirCalculadora(state.clienteId !== null ? datos().clientes.find((c) => c.id === state.clienteId) : null);
    else if (k === 'recargar') document.getElementById('btnRecargar').click();
  }));
  const side = root.querySelector('#waSide'), main = root.querySelector('#waMain');
  renderizarPrincipal(side);
  if (enChat) renderizarCliente(main);
  else main.innerHTML = '<div class="wa-vacio"><div class="wa-vacio__ico">🖨️</div><h2>PrintCRM Web</h2><p>Elige un cliente para ver sus pedidos, sus imágenes y cuánto debe.</p></div>';
  const nl = side.querySelector('#lista'); if (nl) nl.scrollTop = scrollLista;
}

// ---------- íconos SVG en lugar de emojis (se aplican solos a todo lo que aparece en pantalla) ----------
const SVG_ICONOS = {
  printer: '<path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5A8.5 8.5 0 1 1 21 11.5z"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  camera: '<path d="M14.5 4h-5L8 6H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 21h16"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  clip: '<path d="m21 11-9 9a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
};
const EMOJI_A_ICONO = { '🖨': 'printer', '🧮': 'calc', '💬': 'chat', '💰': 'cash', '🛠': 'wrench', '🖼': 'image', '💳': 'card', '📝': 'note', '✅': 'ok', '📸': 'camera', '➕': 'plus', '📋': 'copy', '📲': 'send', '📤': 'share', '⬇': 'download', '🔗': 'link', '🔄': 'refresh', '⏳': 'clock', '📎': 'clip', '📄': 'file', '📂': 'folder', '💡': 'bulb', '🎉': 'ok' };
const RE_EMOJI = new RegExp('(' + Object.keys(EMOJI_A_ICONO).join('|') + '|🟢|🟡|🔴)\\uFE0F?', 'g');
function iconoSvg(nombre) {
  return `<svg viewBox="0 0 24 24" width="1.15em" height="1.15em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_ICONOS[nombre] || ''}</svg>`;
}
function iconizar(raiz) {
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (RE_EMOJI.test(n.nodeValue) && !n.parentElement.closest('option,textarea,script,style,title,.ico') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  RE_EMOJI.lastIndex = 0;
  const nodos = [];
  while (w.nextNode()) nodos.push(w.currentNode);
  nodos.forEach((n) => {
    RE_EMOJI.lastIndex = 0;
    const html = escaparHtml(n.nodeValue).replace(RE_EMOJI, (m, e) => {
      if (e === '🟢') return '<span class="pt pt--v"></span>';
      if (e === '🟡') return '<span class="pt pt--a"></span>';
      if (e === '🔴') return '<span class="pt pt--r"></span>';
      return `<span class="ico">${iconoSvg(EMOJI_A_ICONO[e])}</span>`;
    });
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    n.replaceWith(tpl.content);
  });
}
(function () {
  let pendiente = false;
  new MutationObserver(() => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; iconizar(document.body); });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  iconizar(document.body);
})();
