import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import {
  cajaService,
  type SesionListadoDTO,
  type FiltrosSesiones,
  type ReporteDetalleDTO,
} from '@/modules/caja/services/cajaService'
import { sucursalService, type SucursalDTO } from '@/modules/configuracion/services/sucursalService'
import { toast } from '@/components/common/useToast'

export function useSesionesAuditoria() {
  const router = useRouter()
  const authStore = useAuthStore()

  const cargando = ref(false)
  const cargandoDetalle = ref(false)
  const error = ref<string | null>(null)

  const sesiones = ref<SesionListadoDTO[]>([])
  const sucursales = ref<SucursalDTO[]>([])

  // Filtros
  const filtroSucursal = ref<number | ''>('')
  const filtroAlcanceRol = ref<'CAJEROS_Y_ACTIVAS' | 'CAJEROS' | 'TODOS'>('CAJEROS_Y_ACTIVAS')
  const filtroSoloActivas = ref<string>('')
  const filtroFechaDesde = ref<string>('')
  const filtroFechaHasta = ref<string>('')
  const filtroTexto = ref<string>('')

  function esCajero(s: SesionListadoDTO): boolean {
    return (s.descripcionRol || '').trim().toLowerCase().includes('cajero')
  }

  const sesionesVisibles = computed(() => {
    if (filtroAlcanceRol.value === 'TODOS') {
      return sesiones.value
    }
    if (filtroAlcanceRol.value === 'CAJEROS') {
      return sesiones.value.filter((s) => esCajero(s))
    }
    // Por defecto: Cajeros (activas o cerradas) + cualquier sesión actualmente en curso
    return sesiones.value.filter((s) => esCajero(s) || Boolean(s.estaActiva))
  })

  const totalOcultasOtrosRoles = computed(() => {
    return Math.max(0, sesiones.value.length - sesionesVisibles.value.length)
  })

  // Modal para ver reporte vinculado
  const modalReporteVisible = ref(false)
  const reporteDetalle = ref<ReporteDetalleDTO | null>(null)

  // Modal para asignar / editar monto inicial de caja (Opción A)
  const modalMontoInicialVisible = ref(false)
  const sesionParaMonto = ref<SesionListadoDTO | null>(null)
  const montoInicialInput = ref<number>(0)
  const guardandoMontoInicial = ref(false)
  const errorMontoInicial = ref<string | null>(null)

  function puedeGestionarMontoInicial(s: SesionListadoDTO): boolean {
    if (!s.estaActiva || !esCajero(s)) return false
    if (!(authStore.isSupervisor || authStore.isPropietario)) return false
    if (authStore.isSupervisor && authStore.sucursalId && s.sucursalId !== authStore.sucursalId) {
      return false
    }
    return true
  }

  function abrirModalMontoInicial(s: SesionListadoDTO) {
    sesionParaMonto.value = s
    errorMontoInicial.value = null
    montoInicialInput.value =
      s.montoInicial !== null && s.montoInicial !== undefined ? Number(s.montoInicial) : 0
    modalMontoInicialVisible.value = true
  }

  function cerrarModalMontoInicial() {
    modalMontoInicialVisible.value = false
    sesionParaMonto.value = null
    errorMontoInicial.value = null
  }

  async function guardarMontoInicial() {
    if (!sesionParaMonto.value) return
    const monto = Number(montoInicialInput.value)
    if (Number.isNaN(monto) || monto < 0) {
      errorMontoInicial.value = 'El monto inicial debe ser mayor o igual a Bs. 0.00.'
      return
    }

    guardandoMontoInicial.value = true
    errorMontoInicial.value = null
    try {
      await cajaService.asignarMontoInicial(sesionParaMonto.value.sesionId, monto)
      toast.success(
        `Monto inicial asignado (Bs. ${monto.toFixed(2)}) para @${sesionParaMonto.value.usuario}.`,
        'Caja Habilitada'
      )
      cerrarModalMontoInicial()
      await cargarSesiones()
    } catch (err: any) {
      errorMontoInicial.value = err.userMessage || 'No se pudo asignar el monto inicial.'
    } finally {
      guardandoMontoInicial.value = false
    }
  }

  async function cargarSucursales() {
    if (authStore.isPropietario) {
      try {
        sucursales.value = await sucursalService.listar(false)
      } catch (err) {
        console.warn('No se pudieron cargar sucursales:', err)
      }
    }
  }

  async function cargarSesiones() {
    cargando.value = true
    error.value = null
    try {
      const filtros: FiltrosSesiones = {
        sucursalId: filtroSucursal.value !== '' ? Number(filtroSucursal.value) : undefined,
        soloActivas:
          filtroSoloActivas.value === 'true'
            ? true
            : filtroSoloActivas.value === 'false'
              ? false
              : undefined,
        fechaDesde: filtroFechaDesde.value || undefined,
        fechaHasta: filtroFechaHasta.value || undefined,
        textoBusqueda: filtroTexto.value.trim() || undefined,
      }
      sesiones.value = await cajaService.listarSesiones(filtros)
    } catch (err: any) {
      const msgErr = err.userMessage || 'Error al cargar control de turnos.'
      error.value = msgErr
      toast.error(msgErr)
    } finally {
      cargando.value = false
    }
  }

  function limpiarFiltros() {
    filtroSucursal.value = ''
    filtroAlcanceRol.value = 'CAJEROS_Y_ACTIVAS'
    filtroSoloActivas.value = ''
    filtroFechaDesde.value = ''
    filtroFechaHasta.value = ''
    filtroTexto.value = ''
    cargarSesiones()
  }

  async function verReporte(reporteId: number) {
    modalReporteVisible.value = true
    cargandoDetalle.value = true
    reporteDetalle.value = null
    try {
      reporteDetalle.value = await cajaService.obtenerDetalleReporte(reporteId)
    } catch (err: any) {
      const msgErr = err.userMessage || 'No se pudo cargar el reporte de arqueo.'
      error.value = msgErr
      toast.error(msgErr)
    } finally {
      cargandoDetalle.value = false
    }
  }

  function formatearFecha(fechaStr?: string | null): string {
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

  function formatearDuracion(minutos?: number | null): string {
    if (minutos === null || minutos === undefined) return '-'
    const h = Math.floor(minutos / 60)
    const m = minutos % 60
    if (h === 0) return `${m} min`
    return `${h}h ${m}m`
  }

  function formatearMonto(val?: number | null): string {
    const num = Number(val) || 0
    return `Bs. ${num.toFixed(2)}`
  }

  onMounted(() => {
    cargarSucursales()
    cargarSesiones()
  })

  return {
    authStore,
    cargando,
    cargandoDetalle,
    error,
    sesiones,
    sesionesVisibles,
    totalOcultasOtrosRoles,
    sucursales,
    filtroSucursal,
    filtroAlcanceRol,
    filtroSoloActivas,
    filtroFechaDesde,
    filtroFechaHasta,
    filtroTexto,
    modalReporteVisible,
    reporteDetalle,
    modalMontoInicialVisible,
    sesionParaMonto,
    montoInicialInput,
    guardandoMontoInicial,
    errorMontoInicial,
    esCajero,
    puedeGestionarMontoInicial,
    abrirModalMontoInicial,
    cerrarModalMontoInicial,
    guardarMontoInicial,
    cargarSesiones,
    limpiarFiltros,
    verReporte,
    formatearFecha,
    formatearDuracion,
    formatearMonto,
  }
}
