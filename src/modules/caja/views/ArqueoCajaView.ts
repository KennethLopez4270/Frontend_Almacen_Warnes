import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useNotificacionesStore } from '@/stores/notificaciones'
import { toast } from '@/components/common/useToast'
import {
  cajaService,
  type ArqueoResumenTurnoDTO,
  type PartidaArqueoDTO,
} from '../services/cajaService'

export interface PartidaArqueoFila extends PartidaArqueoDTO {
  esSistema?: boolean
  montoSistema?: number
}

export function useArqueoCaja() {
  const router = useRouter()
  const authStore = useAuthStore()

  const esCajero = computed(() => authStore.rolId === 1)
  const esSupervisor = computed(() => authStore.rolId === 2)
  const esPropietario = computed(() => authStore.rolId === 3)

  const cargando = ref(true)
  const guardando = ref(false)
  const error = ref<string | null>(null)
  const resumen = ref<ArqueoResumenTurnoDTO | null>(null)
  const sinTurnoActivo = ref(false)
  const montoFinalDeclarado = ref<number | null>(null)

  // Modales
  const modalConfirmarVisible = ref(false)
  const permanecerEnSistema = ref(!esCajero.value)

  // Partidas declaradas (las filas del sistema son de solo lectura para el cajero)
  const entradasDeclaradas = ref<PartidaArqueoFila[]>([])
  const salidasDeclaradas = ref<PartidaArqueoFila[]>([])

  // Nuevas filas borrador editables
  const nuevaEntrada = reactive<PartidaArqueoDTO>({ tipo: 1, monto: 0, descripcion: '' })
  const nuevaSalida = reactive<PartidaArqueoDTO>({ tipo: 1, monto: 0, descripcion: '' })

  const METODOS_CONCEPTO = [
    { id: 1, label: 'Efectivo' },
    { id: 2, label: 'QR' },
    { id: 3, label: 'Tarjeta' },
    { id: 5, label: 'Otro' },
  ]

  function obtenerNombreMetodo(tipo?: number | null): string {
    return METODOS_CONCEPTO.find((m) => m.id === tipo)?.label || 'Otro'
  }

  async function cargarResumenTurno() {
    cargando.value = true
    error.value = null
    sinTurnoActivo.value = false

    try {
      const data = await cajaService.obtenerResumenTurno()
      resumen.value = data

      // Filas automáticas de ventas recuperadas del sistema (no editables ni eliminables)
      entradasDeclaradas.value = [
        {
          tipo: 1,
          monto: Number(data.totalVentasEfectivo) || 0,
          descripcion: 'Ventas en Efectivo (Sistema)',
          esSistema: true,
          montoSistema: Number(data.totalVentasEfectivo) || 0,
        },
        {
          tipo: 2,
          monto: Number(data.totalVentasQr) || 0,
          descripcion: 'Ventas por QR (Digital)',
          esSistema: true,
          montoSistema: Number(data.totalVentasQr) || 0,
        },
        {
          tipo: 3,
          monto: Number(data.totalVentasTarjeta) || 0,
          descripcion: 'Ventas con Tarjeta (POS)',
          esSistema: true,
          montoSistema: Number(data.totalVentasTarjeta) || 0,
        },
      ]
      salidasDeclaradas.value = []
    } catch (err: any) {
      if (err.response?.status === 404 || err.message?.includes('No hay turno activo')) {
        sinTurnoActivo.value = true
        resumen.value = null
      } else {
        error.value = err.userMessage || 'No se pudo cargar el resumen de la jornada.'
      }
    } finally {
      cargando.value = false
    }
  }

  // Movimientos extra-venta registrados en el turno
  const movimientosEntradaList = computed(() =>
    (resumen.value?.movimientosDetalle || []).filter((m) => m.tipo_movimiento === 1)
  )
  const movimientosSalidaList = computed(() =>
    (resumen.value?.movimientosDetalle || []).filter((m) => m.tipo_movimiento === 2)
  )

  // Cálculos de Entradas
  const sumaEntradasDeclaradas = computed(() =>
    entradasDeclaradas.value.reduce((acc, p) => acc + (Number(p.monto) || 0), 0)
  )
  const movEntradasTurno = computed(() => Number(resumen.value?.totalMovimientosEntrada) || 0)
  const totalEntradasFinal = computed(() => sumaEntradasDeclaradas.value + movEntradasTurno.value)

  // Cálculos de Salidas
  const sumaSalidasDeclaradas = computed(() =>
    salidasDeclaradas.value.reduce((acc, p) => acc + (Number(p.monto) || 0), 0)
  )
  const movSalidasTurno = computed(() => Number(resumen.value?.totalMovimientosSalida) || 0)
  const totalSalidasFinal = computed(() => sumaSalidasDeclaradas.value + movSalidasTurno.value)

  // Balance físico de gaveta y Diferencia de Arqueo (precisión exacta al centavo):
  // Efectivo Esperado = Monto Inicial + Ventas Efectivo (incl. parte efectivo de Mixto)
  //                     + Entradas Efectivo (Movimientos + Arqueo)
  //                     - Salidas Efectivo (Movimientos + Arqueo)
  // QR, Tarjeta y Otro no alteran el efectivo físico esperado de gaveta.
  // Diferencia = Monto Final Declarado - Efectivo Esperado (sin tolerancias)
  const toCents = (val?: number | null) => Math.round((Number(val) || 0) * 100)

  const montoInicial = computed(() => Number(resumen.value?.montoInicial) || 0)
  const cajaHabilitada = computed(() => !esCajero.value || Boolean(resumen.value?.cajaHabilitada))
  const ventasEfectivo = computed(() => Number(resumen.value?.totalVentasEfectivo) || 0)
  const ventasDigitalQrTarjeta = computed(
    () => (Number(resumen.value?.totalVentasQr) || 0) + (Number(resumen.value?.totalVentasTarjeta) || 0)
  )
  const movEntradasEfectivo = computed(() => Number(resumen.value?.totalMovimientosEntradaEfectivo) || 0)
  const movSalidasEfectivo = computed(() => Number(resumen.value?.totalMovimientosSalidaEfectivo) || 0)
  const arqueoEntradasEfectivo = computed(() =>
    entradasDeclaradas.value
      .filter((p) => !p.esSistema && p.tipo === 1)
      .reduce((acc, p) => acc + (Number(p.monto) || 0), 0)
  )
  const arqueoSalidasEfectivo = computed(() =>
    salidasDeclaradas.value
      .filter((p) => p.tipo === 1)
      .reduce((acc, p) => acc + (Number(p.monto) || 0), 0)
  )
  const totalEntradasEfectivoNetas = computed(
    () => (toCents(movEntradasEfectivo.value) + toCents(arqueoEntradasEfectivo.value)) / 100
  )
  const totalSalidasEfectivoNetas = computed(
    () => (toCents(movSalidasEfectivo.value) + toCents(arqueoSalidasEfectivo.value)) / 100
  )
  const efectivoEsperadoCaja = computed(() => {
    const cents =
      toCents(montoInicial.value) +
      toCents(ventasEfectivo.value) +
      toCents(movEntradasEfectivo.value) +
      toCents(arqueoEntradasEfectivo.value) -
      toCents(movSalidasEfectivo.value) -
      toCents(arqueoSalidasEfectivo.value)
    return cents / 100
  })
  const montoFinalValido = computed(
    () =>
      montoFinalDeclarado.value !== null &&
      !Number.isNaN(Number(montoFinalDeclarado.value)) &&
      Number(montoFinalDeclarado.value) >= 0
  )

  const utilidadArqueo = computed(() => (toCents(totalEntradasFinal.value) - toCents(totalSalidasFinal.value)) / 100)
  const totalVentasEsperadas = computed(() => Number(resumen.value?.totalVentasGeneral) || 0)
  const diferenciaCents = computed(() =>
    montoFinalValido.value ? toCents(montoFinalDeclarado.value) - toCents(efectivoEsperadoCaja.value) : 0
  )
  const diferenciaVentas = computed(() => diferenciaCents.value / 100)

  function agregarEntrada() {
    if (!nuevaEntrada.monto || Number(nuevaEntrada.monto) <= 0) {
      toast.warning('Ingresa un monto mayor a 0 para declarar una entrada.', 'Monto inválido')
      return
    }
    entradasDeclaradas.value.push({
      tipo: nuevaEntrada.tipo,
      monto: Number(nuevaEntrada.monto),
      descripcion: (nuevaEntrada.descripcion || '').trim().slice(0, 40) || 'Ingreso adicional',
      esSistema: false,
    })
    nuevaEntrada.monto = 0
    nuevaEntrada.descripcion = ''
  }

  function eliminarEntrada(index: number) {
    if (entradasDeclaradas.value[index]?.esSistema) return
    entradasDeclaradas.value.splice(index, 1)
  }

  function agregarSalida() {
    if (!nuevaSalida.monto || Number(nuevaSalida.monto) <= 0) {
      toast.warning('Ingresa un monto mayor a 0 para declarar una salida.', 'Monto inválido')
      return
    }
    salidasDeclaradas.value.push({
      tipo: nuevaSalida.tipo,
      monto: Number(nuevaSalida.monto),
      descripcion: (nuevaSalida.descripcion || '').trim().slice(0, 40) || 'Egreso / Retiro declarado',
      esSistema: false,
    })
    nuevaSalida.monto = 0
    nuevaSalida.descripcion = ''
  }

  function eliminarSalida(index: number) {
    salidasDeclaradas.value.splice(index, 1)
  }

  function abrirConfirmacionArqueo() {
    if (esCajero.value && !cajaHabilitada.value) {
      toast.warning(
        'La caja aún no tiene un monto inicial asignado por un Supervisor o Propietario.',
        'Caja pendiente de apertura'
      )
      return
    }
    if (!montoFinalValido.value) {
      toast.warning(
        'Ingresa el Monto Final en efectivo físico contado en caja (puede ser Bs. 0.00).',
        'Monto Final requerido'
      )
      return
    }
    permanecerEnSistema.value = !esCajero.value
    modalConfirmarVisible.value = true
  }

  async function confirmarArqueoYCerrar() {
    if (!resumen.value || !montoFinalValido.value) return
    guardando.value = true
    error.value = null

    try {
      const montoFinalNum = Number(montoFinalDeclarado.value)
      const snapshot = {
        resumenVentas: {
          conteo: resumen.value.conteoVentas,
          efectivo: resumen.value.totalVentasEfectivo,
          qr: resumen.value.totalVentasQr,
          tarjeta: resumen.value.totalVentasTarjeta,
          total: resumen.value.totalVentasGeneral,
        },
        resumenMovimientos: {
          entradas: resumen.value.totalMovimientosEntrada,
          salidas: resumen.value.totalMovimientosSalida,
          entradasEfectivo: movEntradasEfectivo.value,
          salidasEfectivo: movSalidasEfectivo.value,
          cantidad: resumen.value.cantidadMovimientos,
        },
        totalesArqueo: {
          montoInicial: montoInicial.value,
          entradasArqueoEfectivo: arqueoEntradasEfectivo.value,
          salidasArqueoEfectivo: arqueoSalidasEfectivo.value,
          efectivoEsperado: efectivoEsperadoCaja.value,
          montoFinal: montoFinalNum,
          entradasDeclaradas: sumaEntradasDeclaradas.value,
          salidasDeclaradas: sumaSalidasDeclaradas.value,
          totalEntradasFinal: totalEntradasFinal.value,
          totalSalidasFinal: totalSalidasFinal.value,
          utilidad: utilidadArqueo.value,
          diferencia: diferenciaVentas.value,
        },
        topProductos: resumen.value.topProductos || [],
      }

      await cajaService.registrarArqueo({
        sesionId: resumen.value.sesionId,
        montoBase: montoInicial.value,
        montoFinal: montoFinalNum,
        datosSnapshot: snapshot,
        entradas: entradasDeclaradas.value
          .filter((e) => (Number(e.monto) || 0) > 0)
          .map((e) => ({
            tipo: e.tipo,
            monto: Number(e.monto) || 0,
            descripcion: e.descripcion,
            esSistema: Boolean(e.esSistema),
          })),
        salidas: salidasDeclaradas.value
          .filter((s) => (Number(s.monto) || 0) > 0)
          .map((s) => ({
            tipo: s.tipo,
            monto: Number(s.monto) || 0,
            descripcion: s.descripcion,
            esSistema: false,
          })),
        periodo: 'Turno',
      })

      modalConfirmarVisible.value = false
      toast.success('Arqueo de caja registrado y turno cerrado correctamente.', 'Arqueo Completado')

      if (permanecerEnSistema.value) {
        try {
          const notifStore = useNotificacionesStore()
          await notifStore.cargarNotificaciones(true)
        } catch (_) {}
        router.push('/caja/libro-mayor')
      } else {
        authStore.logout()
        router.push('/')
      }
    } catch (err: any) {
      modalConfirmarVisible.value = false
      const msgErr = err.userMessage || 'Error al registrar el arqueo de caja.'
      error.value = msgErr
      toast.error(msgErr)
    } finally {
      guardando.value = false
    }
  }

  function formatearFechaHora(fechaStr?: string | null): string {
    if (!fechaStr) return '-'
    const d = new Date(fechaStr)
    return d.toLocaleString('es-BO', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  function formatearMonto(val?: number | null): string {
    const num = Number(val) || 0
    return `Bs. ${num.toFixed(2)}`
  }

  onMounted(() => {
    cargarResumenTurno()
  })

  return {
    authStore,
    esCajero,
    esSupervisor,
    esPropietario,
    cargando,
    guardando,
    error,
    resumen,
    sinTurnoActivo,
    montoInicial,
    cajaHabilitada,
    ventasEfectivo,
    ventasDigitalQrTarjeta,
    movEntradasEfectivo,
    movSalidasEfectivo,
    arqueoEntradasEfectivo,
    arqueoSalidasEfectivo,
    totalEntradasEfectivoNetas,
    totalSalidasEfectivoNetas,
    efectivoEsperadoCaja,
    montoFinalDeclarado,
    montoFinalValido,
    modalConfirmarVisible,
    permanecerEnSistema,
    entradasDeclaradas,
    salidasDeclaradas,
    nuevaEntrada,
    nuevaSalida,
    METODOS_CONCEPTO,
    obtenerNombreMetodo,
    movimientosEntradaList,
    movimientosSalidaList,
    sumaEntradasDeclaradas,
    movEntradasTurno,
    totalEntradasFinal,
    sumaSalidasDeclaradas,
    movSalidasTurno,
    totalSalidasFinal,
    utilidadArqueo,
    totalVentasEsperadas,
    diferenciaCents,
    diferenciaVentas,
    agregarEntrada,
    eliminarEntrada,
    agregarSalida,
    eliminarSalida,
    abrirConfirmacionArqueo,
    confirmarArqueoYCerrar,
    formatearFechaHora,
    formatearMonto,
    cargarResumenTurno,
  }
}
