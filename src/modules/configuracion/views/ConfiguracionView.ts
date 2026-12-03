import { ref, reactive, computed } from 'vue'
import { sucursalService, type SucursalDTO, type CrearSucursalDTO, type ModificarSucursalDTO } from '../services/sucursalService'
import { notificacionesService, type ConfigVencimientoCategoriaDTO } from '@/services/notificacionesService'
import { useAuthStore } from '@/stores/auth'
import { useNotificacionesStore } from '@/stores/notificaciones'
import { mostrarToast as agregarToast } from '@/components/common/useToast'

export const authStore = useAuthStore()
export const esPropietario = computed(() => authStore.isPropietario)
export const esSoloLectura = computed(() => !authStore.isPropietario)

// Tab activo: 'sucursales' | 'vencimientos' | 'general'
export const tabActivo = ref<'sucursales' | 'vencimientos' | 'general'>('sucursales')

// Listado y Filtros
export const sucursales = ref<SucursalDTO[]>([])
export const cargando = ref(false)
export const searchQuery = ref('')
export const mostrarBajas = ref(false)

// Modales
export const modalCrearVisible = ref(false)
export const cargandoCrear = ref(false)
export const formCrear = reactive<CrearSucursalDTO>({
  codigoInterno: '',
  ciudad: '',
  direccion: '',
  telefono: '',
})

export const modalEditarVisible = ref(false)
export const cargandoEditar = ref(false)
export const sucursalAEditar = ref<SucursalDTO | null>(null)
export const formEditar = reactive<ModificarSucursalDTO>({
  codigoInterno: '',
  ciudad: '',
  direccion: '',
  telefono: '',
})

export const modalBajaVisible = ref(false)
export const cargandoBaja = ref(false)
export const sucursalABaja = ref<SucursalDTO | null>(null)

// Cómputos y Métricas
export const totalSucursales = computed(() => sucursales.value.length)
export const totalActivas = computed(() => sucursales.value.filter((s) => !s.marcaBaja).length)
export const totalUsuariosAsignados = computed(() =>
  sucursales.value.reduce((acc, s) => acc + (s.cantidadUsuarios || 0), 0)
)

export const sucursalesFiltradas = computed(() => {
  if (!searchQuery.value.trim()) return sucursales.value
  const q = searchQuery.value.toLowerCase().trim()
  return sucursales.value.filter(
    (s) =>
      s.codigoInterno.toLowerCase().includes(q) ||
      s.ciudad.toLowerCase().includes(q) ||
      s.direccion.toLowerCase().includes(q) ||
      (s.telefono && s.telefono.toLowerCase().includes(q))
  )
})

// Configuración de Alertas de Vencimiento (Grupo 11)
export const configVencimientos = ref<ConfigVencimientoCategoriaDTO[]>([])
export const cargandoVencimientos = ref(false)
export const diasGlobalInput = ref<number>(30)
export const guardandoVencimientoGlobal = ref(false)
export const guardandoCategoriaId = ref<number | null>(null)
export const diasDraftPorCategoria = reactive<Record<number, number>>({})

export const totalLotesEnAlertaVencimiento = computed(() =>
  configVencimientos.value.reduce((acc, c) => acc + (c.lotesAfectados || 0), 0)
)

// Acciones API
export async function cargarSucursales() {
  cargando.value = true
  try {
    const data = await sucursalService.listar(mostrarBajas.value, searchQuery.value)
    sucursales.value = data
  } catch (err: any) {
    agregarToast('error', err.userMessage || 'Error al cargar sucursales.')
  } finally {
    cargando.value = false
  }
}

export async function cargarConfigVencimientos() {
  cargandoVencimientos.value = true
  try {
    const data = await notificacionesService.listarConfiguracionVencimiento()
    configVencimientos.value = data
    data.forEach((c) => {
      diasDraftPorCategoria[c.categoriaId] = c.diasAnticipacion
    })
    if (data.length > 0 && data[0]) {
      diasGlobalInput.value = data[0].diasAnticipacion
    }
  } catch (err: any) {
    agregarToast('error', err.userMessage || 'Error al cargar umbrales de vencimiento.')
  } finally {
    cargandoVencimientos.value = false
  }
}

export async function recargarConfiguracion() {
  await Promise.all([cargarSucursales(), cargarConfigVencimientos()])
}

export async function aplicarVencimientoGlobal() {
  if (!esPropietario.value) {
    agregarToast('error', 'Solo el Propietario puede modificar los umbrales de vencimiento.')
    return
  }
  const dias = Number(diasGlobalInput.value)
  if (!Number.isFinite(dias) || dias < 1 || dias > 365) {
    agregarToast('error', 'El umbral debe estar entre 1 y 365 días.')
    return
  }

  guardandoVencimientoGlobal.value = true
  try {
    const res = await notificacionesService.actualizarVencimientoGlobal(dias, authStore.usuarioId)
    agregarToast('success', res.mensaje || `Umbral global actualizado a ${dias} días.`)
    await cargarConfigVencimientos()
    try {
      const notifStore = useNotificacionesStore()
      await notifStore.cargarNotificaciones(true)
    } catch (_) {}
  } catch (err: any) {
    agregarToast('error', err.userMessage || 'No se pudo actualizar el umbral global.')
  } finally {
    guardandoVencimientoGlobal.value = false
  }
}

export async function guardarVencimientoCategoria(cat: ConfigVencimientoCategoriaDTO) {
  if (!esPropietario.value) {
    agregarToast('error', 'Solo el Propietario puede modificar los umbrales de vencimiento.')
    return
  }
  const dias = Number(diasDraftPorCategoria[cat.categoriaId])
  if (!Number.isFinite(dias) || dias < 1 || dias > 365) {
    agregarToast('error', 'Los días de anticipación deben estar entre 1 y 365.')
    return
  }

  guardandoCategoriaId.value = cat.categoriaId
  try {
    const res = await notificacionesService.actualizarVencimientoIndividual(
      { categoriaId: cat.categoriaId, diasAnticipacion: dias },
      authStore.usuarioId
    )
    agregarToast('success', res.mensaje || `Umbral para ${cat.nombreCategoria} actualizado a ${dias} días.`)
    await cargarConfigVencimientos()
    try {
      const notifStore = useNotificacionesStore()
      await notifStore.cargarNotificaciones(true)
    } catch (_) {}
  } catch (err: any) {
    agregarToast('error', err.userMessage || 'No se pudo actualizar la categoría.')
  } finally {
    guardandoCategoriaId.value = null
  }
}

// Abrir Modal Crear
export function abrirModalCrear() {
  formCrear.codigoInterno = ''
  formCrear.ciudad = ''
  formCrear.direccion = ''
  formCrear.telefono = ''
  modalCrearVisible.value = true
}

export async function guardarNuevaSucursal() {
  if (!formCrear.codigoInterno.trim()) {
    agregarToast('error', 'El código interno es obligatorio.')
    return
  }
  if (!formCrear.ciudad.trim()) {
    agregarToast('error', 'La ciudad es obligatoria.')
    return
  }
  if (!formCrear.direccion.trim()) {
    agregarToast('error', 'La dirección es obligatoria.')
    return
  }

  cargandoCrear.value = true
  try {
    const res = await sucursalService.crear({
      codigoInterno: formCrear.codigoInterno.trim().toUpperCase(),
      ciudad: formCrear.ciudad.trim(),
      direccion: formCrear.direccion.trim(),
      telefono: formCrear.telefono?.trim() || undefined,
    })
    agregarToast('success', res.mensaje || 'Sucursal registrada exitosamente.')
    modalCrearVisible.value = false
    await cargarSucursales()
  } catch (err: any) {
    agregarToast('error', err.userMessage || 'No se pudo registrar la sucursal.')
  } finally {
    cargandoCrear.value = false
  }
}

// Abrir Modal Editar
export function abrirModalEditar(suc: SucursalDTO) {
  sucursalAEditar.value = suc
  formEditar.codigoInterno = suc.codigoInterno
  formEditar.ciudad = suc.ciudad
  formEditar.direccion = suc.direccion
  formEditar.telefono = suc.telefono || ''
  modalEditarVisible.value = true
}

export async function guardarModificacion() {
  if (!sucursalAEditar.value) return

  if (!formEditar.codigoInterno?.trim()) {
    agregarToast('error', 'El código interno es obligatorio.')
    return
  }
  if (!formEditar.ciudad?.trim()) {
    agregarToast('error', 'La ciudad es obligatoria.')
    return
  }
  if (!formEditar.direccion?.trim()) {
    agregarToast('error', 'La dirección es obligatoria.')
    return
  }

  cargandoEditar.value = true
  try {
    const res = await sucursalService.modificar(sucursalAEditar.value.sucursalId, {
      codigoInterno: formEditar.codigoInterno.trim().toUpperCase(),
      ciudad: formEditar.ciudad.trim(),
      direccion: formEditar.direccion.trim(),
      telefono: formEditar.telefono?.trim() || undefined,
    })
    agregarToast('success', res.mensaje || 'Sucursal actualizada exitosamente.')
    modalEditarVisible.value = false
    await cargarSucursales()
  } catch (err: any) {
    agregarToast('error', err.userMessage || 'No se pudo actualizar la sucursal.')
  } finally {
    cargandoEditar.value = false
  }
}

// Abrir Modal Baja
export function abrirModalBaja(suc: SucursalDTO) {
  sucursalABaja.value = suc
  modalBajaVisible.value = true
}

export async function confirmarBaja() {
  if (!sucursalABaja.value) return

  cargandoBaja.value = true
  try {
    const res = await sucursalService.eliminar(sucursalABaja.value.sucursalId)
    agregarToast('success', res.mensaje || 'Sucursal dada de baja exitosamente.')
    modalBajaVisible.value = false
    await cargarSucursales()
  } catch (err: any) {
    agregarToast('error', err.userMessage || 'No se pudo procesar la baja de sucursal.')
  } finally {
    cargandoBaja.value = false
  }
}

// Formateador de fecha
export function formatearFecha(fechaStr?: string): string {
  if (!fechaStr) return 'N/D'
  try {
    const d = new Date(fechaStr)
    return d.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return fechaStr
  }
}
