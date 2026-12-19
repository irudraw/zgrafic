/**
 * utils/pricing.js
 * Lógica de cálculo de presupuestos, portada 1:1 desde las calculadoras
 * HTML originales del usuario (banner.html, vinil.html, arclad.html,
 * canvas.html). Los precios base y recargos NO están fijos aquí: se leen
 * desde la configuración editable (PrintCRM.ConfigStorage), para que el
 * usuario pueda actualizarlos desde la pestaña Configuración sin tocar código.
 * Namespace: window.PrintCRM.Pricing
 */
(function (global) {
  'use strict';

  const PrintCRM = (global.PrintCRM = global.PrintCRM || {});

  const ROLES = ['cliente', 'disenador', 'vendedor', 'casero', 'campana'];
  const ETIQUETAS_ROL = {
    cliente: 'Cliente',
    disenador: 'Diseñador',
    vendedor: 'Vendedor',
    casero: 'Casero',
    campana: 'Campaña',
  };

  const MATERIALES = ['banner', 'vinil', 'arclad', 'canvas'];
  const ETIQUETAS_MATERIAL = {
    banner: 'Banner',
    vinil: 'Vinil',
    arclad: 'Arclad',
    canvas: 'Canvas',
  };

  /**
   * Valores por defecto = exactamente los que tenían las calculadoras
   * originales, más "campana" (rol nuevo). "campana" usa la MISMA fórmula
   * que "casero" (escala por volumen, ver calcularPresupuesto más abajo),
   * pero con su propio precio configurable por separado desde la pestaña
   * Configuración -- arranca con los mismos números que "casero" solo como
   * punto de partida razonable, no para que quede pegado a él.
   */
  const MATERIALES_DEFECTO = {
    banner: {
      tieneVariantes: true, // Grueso / Delgado
      dimensiones: 2, // alto x ancho
      anchoRollo: null,
      baseGrueso: 10,
      baseDelgado: 8,
      recargos: { disenador: 0, vendedor: 1, cliente: 2, casero: 2, campana: 2 },
      adicional: { cliente: 1, casero: 0.3, campana: 0.3 },
    },
    vinil: {
      tieneVariantes: false,
      dimensiones: 1,
      anchoRollo: 1.5,
      base: 20,
      recargos: { disenador: 0, vendedor: 2, cliente: 5, casero: 5, campana: 5 },
      adicional: { cliente: 1, casero: 0.35, campana: 0.35 },
    },
    arclad: {
      tieneVariantes: false,
      dimensiones: 1,
      anchoRollo: 1.5,
      base: 28,
      recargos: { disenador: 0, vendedor: 2, cliente: 5, casero: 5, campana: 5 },
      adicional: { cliente: 1, casero: 0.35, campana: 0.35 },
    },
    canvas: {
      tieneVariantes: false,
      dimensiones: 1,
      anchoRollo: 1.5,
      base: 52,
      recargos: { disenador: 0, vendedor: 2, cliente: 5, casero: 5, campana: 5 },
      adicional: { cliente: 1, casero: 0.35, campana: 0.35 },
    },
  };

  // Escala de descuento/recargo por volumen. A menor cantidad, mayor el
  // "factor" que multiplica al recargo "adicional" (pedidos chicos cuestan
  // más por metro). Se recorre de mayor a menor buscando el primer escalón
  // que cumpla xmult >= desde.
  const ESCALA_ESTANDAR = [
    { desde: 10, factor: 0 },
    { desde: 8, factor: 0.5 },
    { desde: 6, factor: 1 },
    { desde: 4, factor: 2 },
    { desde: 2, factor: 3 },
    { desde: 1, factor: 4 },
    { desde: 0.9, factor: 5 },
    { desde: 0.8, factor: 6 },
    { desde: 0.7, factor: 7 },
    { desde: 0.6, factor: 8 },
    { desde: 0.5, factor: 9 },
    { desde: 0.4, factor: 10 },
    { desde: 0.3, factor: 11 },
    { desde: 0.2, factor: 12 },
    { desde: 0.1, factor: 13 },
    { desde: 0, factor: 14 },
  ];

  // Banner usa una escala levemente distinta entre 0.7 y 2 metros cuadrados
  // (así estaba en el archivo original banner.html).
  const ESCALA_BANNER = [
    { desde: 10, factor: 0 },
    { desde: 8, factor: 0.5 },
    { desde: 6, factor: 1 },
    { desde: 4, factor: 2 },
    { desde: 2, factor: 2.5 },
    { desde: 1, factor: 3 },
    { desde: 0.9, factor: 4 },
    { desde: 0.8, factor: 5.5 },
    { desde: 0.7, factor: 7 },
    { desde: 0.6, factor: 8 },
    { desde: 0.5, factor: 9 },
    { desde: 0.4, factor: 10 },
    { desde: 0.3, factor: 11 },
    { desde: 0.2, factor: 12 },
    { desde: 0.1, factor: 13 },
    { desde: 0, factor: 14 },
  ];

  /** Quita el ruido de coma flotante (a 6 decimales) antes de comparar o redondear. */
  function redondear(n) {
    return Math.round(n * 1e6) / 1e6;
  }

  function buscarFactor(xmult, escala) {
    for (const escalon of escala) {
      if (xmult >= escalon.desde) return escalon.factor;
    }
    return escala[escala.length - 1].factor;
  }

  /**
   * Combina metros + centímetros en un solo número decimal, igual que
   * hacían las calculadoras originales (ej: 2mt + 30cm = 2.30).
   */
  function combinarMedida(metros, centimetros) {
    return (Number(metros) || 0) + (Number(centimetros) || 0) / 100;
  }

  /**
   * Calcula el presupuesto de un material para un rol de precio dado.
   * @param {Object} datos
   * @param {string} datos.material - 'banner' | 'vinil' | 'arclad' | 'canvas'
   * @param {string} datos.rol - 'cliente' | 'disenador' | 'vendedor' | 'casero' | 'campana'
   * @param {Object} datos.config - configuración de materiales (PrintCRM.ConfigStorage)
   * @param {number} datos.alto - metros (combinados con cm) - alto para banner, o la única medida para el resto
   * @param {number} datos.ancho - metros (combinados con cm) - solo aplica a banner
   * @param {boolean} [datos.esGrueso] - solo aplica a banner
   * @returns {{precioUnitario:number, cantidad:number, total:number, detalleTexto:string}}
   */
  function calcularPresupuesto({ material, rol, config, alto, ancho, esGrueso }) {
    const cfgMat = config.materiales[material];
    if (!cfgMat) throw new Error(`Material desconocido: ${material}`);
    if (!ROLES.includes(rol)) throw new Error(`Rol de precio desconocido: ${rol}`);

    // Se redondea para que el ruido de decimales (0.1 + 0.2, 1.1 x 0.9...) no cambie de escalón ni sume S/1 de más al redondear hacia arriba.
    const cantidad = redondear(cfgMat.dimensiones === 2 ? alto * ancho : alto);

    const base = cfgMat.tieneVariantes
      ? esGrueso
        ? cfgMat.baseGrueso
        : cfgMat.baseDelgado
      : cfgMat.base;
    const recargo = (cfgMat.recargos && cfgMat.recargos[rol]) || 0;
    const precioBase = base + recargo;

    let total;
    if (rol === 'disenador') {
      total = Math.ceil(redondear(cantidad * precioBase));
    } else if (rol === 'vendedor') {
      total = Math.max(Math.ceil(redondear(cantidad * precioBase)), 4);
    } else {
      // cliente / casero / campana: aplica la escala por volumen
      const adicional = (cfgMat.adicional && cfgMat.adicional[rol]) || 0;
      const escala = material === 'banner' ? ESCALA_BANNER : ESCALA_ESTANDAR;
      const factor = buscarFactor(cantidad, escala);
      let valor = cantidad * (precioBase + adicional * factor);
      // Garantía "más grande nunca cuesta menos": al cruzar un escalón la tarifa
      // por metro baja, y justo ANTES del escalón el total podía quedar por encima
      // del que tiene el tamaño redondo siguiente (ej: vinil 0.99 m = S/30 pero
      // 1.00 m = S/29). Se limita cada tramo a lo que cuesta el escalón que viene:
      // los precios de los tamaños redondos (1.00 m, 0.50 m...) NO cambian; solo
      // bajan los tamaños intermedios que se pasaban.
      for (let i = 0; i < escala.length - 1; i++) {
        const borde = escala[i].desde;
        if (borde > 0 && cantidad < borde) {
          valor = Math.min(valor, borde * (precioBase + adicional * escala[i].factor));
        }
      }
      total = Math.ceil(redondear(valor));
    }

    const precioUnitario = cantidad > 0 ? total / cantidad : 0;

    let detalleTexto;
    if (cfgMat.dimensiones === 2) {
      detalleTexto = `${ETIQUETAS_MATERIAL[material]} ${esGrueso ? '**' : '*'} ${alto.toFixed(2)}mt x ${ancho.toFixed(2)}mt`;
    } else {
      const ancho1_5 = cfgMat.anchoRollo ? `${cfgMat.anchoRollo.toFixed(2)} x ` : '';
      detalleTexto = `${ETIQUETAS_MATERIAL[material]} ${ancho1_5}${alto.toFixed(2)}mt`;
    }

    return { precioUnitario, cantidad, total, detalleTexto };
  }

  /**
   * Código de una sola letra para el grosor del banner en los mensajes:
   * "Banner ** 1.00mt x 2.00mt" (** = Grueso, * = Delgado). Se lee igual al
   * escribir en SUNAT, donde se expande a la palabra completa.
   */
  const CODIGO_GROSOR = { grueso: '**', delgado: '*' };
  function expandirCodigos(texto) {
    // Los pedidos viejos "(Grueso)/(Delgado)" se pasan al código; el código nuevo se deja tal cual.
    return String(texto || '').replace(/\s*\(Grueso\)/gi, ' **').replace(/\s*\(Delgado\)/gi, ' *');
  }

  PrintCRM.Pricing = {
    CODIGO_GROSOR,
    expandirCodigos,
    ROLES,
    ETIQUETAS_ROL,
    MATERIALES,
    ETIQUETAS_MATERIAL,
    MATERIALES_DEFECTO,
    combinarMedida,
    calcularPresupuesto,
  };
})(window);
