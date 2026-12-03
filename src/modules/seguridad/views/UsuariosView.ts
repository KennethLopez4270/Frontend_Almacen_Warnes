import { ref, computed, reactive } from 'vue'
import {
  ROLES_USUARIO,
  MAPA_ROLES,
  ESTADOS_USUARIO,
  MAPA_ESTADOS_USUARIO,
  type RolUsuarioId,
} from '@/constants/mapeoEstados'
import {
  seguridadService,
  evaluarSeguridadPassword,
  type UsuarioListadoDTO,
  type UsuarioDTO,
  type UsuarioRegistroDTO,
  type UsuarioModificarDTO,
  type RecuperarContrasenaDTO,
} from '../services/seguridadService'
import { sucursalService, type SucursalDTO } from '@/modules/configuracion/services/sucursalService'
import { useAuthStore } from '@/stores/auth'
import { useNotificacionesStore } from '@/stores/notificaciones'
import { notificacionesService } from '@/services/notificacionesService'
import { mostrarToast, type ToastTipo } from '@/components/common/useToast'

export const authStore = useAuthStore()

// ====================================================================
// 1. ESTADO REACTIVO Y LISTADOS
// ====================================================================

export const cargando = ref(false)
export const usuarios = ref<UsuarioListadoDTO[]>([])
export const usuariosActivosDetalle = ref<UsuarioDTO[]>([])
export const listaSucursales = ref<SucursalDTO[]>([])

// Filtros
export const searchQuery = ref('')
export const selectedRol = ref<number | ''>('')
export const selectedSucursal = ref<number | ''>('')
export const selectedEstado = ref<number | ''>('')
export const mostrarBajas = ref(false)

// ====================================================================
// 2. SISTEMA DE TOASTS (DELEGADO AL COMPONENTE GLOBAL)
// ====================================================================

export function agregarToast(
  titulo: string,
  mensaje: string,
  tipo: ToastTipo = 'info'
) {
  mostrarToast(tipo, mensaje, titulo)
}

export function extraerError(err: any): string {
  return err.userMessage || err.message || 'Error al procesar la operación'
}

// ====================================================================
// 3. CARGA DE DATOS DESDE SPRING BOOT & POSTGRESQL
// ====================================================================

export async function cargarSucursalesDisponibles() {
  try {
    const data = await sucursalService.listar(false)
    listaSucursales.value = data
  } catch (err: any) {
    console.warn('No se pudieron cargar sucursales:', err)
  }
}

export function obtenerEtiquetaSucursal(sucursalId?: number | null): string {
  if (sucursalId === 0) return 'Todas (Global)'
  if (sucursalId === null || sucursalId === undefined) return 'Sin Asignar'
  const suc = listaSucursales.value.find((s) => s.sucursalId === sucursalId)
  if (suc) {
    return `${suc.codigoInterno} (${suc.ciudad})`
  }
  return `Sucursal #${sucursalId}`
}

export async function cargarUsuarios() {
  cargando.value = true
  try {
    const rolParam = selectedRol.value !== '' ? Number(selectedRol.value) : null
    const sucursalParam = selectedSucursal.value !== '' ? Number(selectedSucursal.value) : null
    const busquedaParam = searchQuery.value.trim() !== '' ? searchQuery.value.trim() : undefined

    const [listaTabla, listaActivos] = await Promise.all([
      seguridadService.listarUsuariosTabla(mostrarBajas.value, rolParam, sucursalParam, busquedaParam),
      seguridadService.listarUsuariosActivos().catch(() => [] as UsuarioDTO[]),
    ])

    usuarios.value = listaTabla
    usuariosActivosDetalle.value = listaActivos
  } catch (err: any) {
    agregarToast('Error al cargar usuarios', extraerError(err), 'danger')
  } finally {
    cargando.value = false
  }
}

// Mapa rápido para obtener estado de seguridad de cada usuario
export const mapaEstadosPorId = computed(() => {
  const map: Record<number, number> = {}
  usuariosActivosDetalle.value.forEach((u) => {
    map[u.usuarioId] = u.estado ?? 1
  })
  return map
})

export function obtenerEstadoUsuario(usuarioId: number): number {
  const row = usuarios.value.find((u) => u.usuarioId === usuarioId)
  if (row && row.estado !== undefined && row.estado !== null) {
    return row.estado
  }
  return mapaEstadosPorId.value[usuarioId] ?? 1
}

export const usuariosFiltrados = computed(() => {
  if (selectedEstado.value === '') {
    return usuarios.value
  }
  const estadoTarget = Number(selectedEstado.value)
  return usuarios.value.filter((u) => obtenerEstadoUsuario(u.usuarioId) === estadoTarget)
})

export function esUsuarioActual(usuarioId: number): boolean {
  return authStore.usuarioId !== null && authStore.usuarioId === usuarioId
}

// ====================================================================
// 4. METRICAS / KPIS
// ====================================================================

export const totalUsuarios = computed(() => usuarios.value.length)
export const totalCajeros = computed(() => usuarios.value.filter((u) => u.rolId === ROLES_USUARIO.CAJERO).length)
export const totalSupervisores = computed(
  () => usuarios.value.filter((u) => u.rolId === ROLES_USUARIO.SUPERVISOR).length
)
export const totalSolicitudesRecuperacion = computed(() => {
  return usuariosActivosDetalle.value.filter(
    (u) => u.estado === ESTADOS_USUARIO.SOLICITA_RECUPERACION
  ).length
})

// ====================================================================
// 5. MODAL: REGISTRAR NUEVO USUARIO
// ====================================================================

export const modalCrearVisible = ref(false)
export const formCrear = reactive<UsuarioRegistroDTO>({
  usuario: '',
  sucursalId: null,
  nombres: '',
  apellidos: '',
  rolId: ROLES_USUARIO.CAJERO,
  password: '',
  usuarioCreacion: authStore.usuarioId || 1,
})
export const cargandoCrear = ref(false)
export const mostrarPasswordCrear = ref(false)

export function onRolChangeCrear() {
  if (formCrear.rolId === ROLES_USUARIO.PROPIETARIO) {
    formCrear.sucursalId = 0
  } else if (formCrear.sucursalId === 0) {
    formCrear.sucursalId = listaSucursales.value[0]?.sucursalId ?? null
  }
}

export function onRolChangeModificar() {
  if (formModificar.rolId === ROLES_USUARIO.PROPIETARIO) {
    formModificar.sucursalId = 0
  } else if (formModificar.sucursalId === 0) {
    formModificar.sucursalId = listaSucursales.value[0]?.sucursalId ?? null
  }
}

export function abrirModalCrear() {
  if (!authStore.isPropietario && authStore.rolId !== null) {
    agregarToast('Permiso Denegado', 'Solo el Propietario tiene autorización para crear usuarios.', 'warning')
    return
  }
  formCrear.usuario = ''
  formCrear.rolId = ROLES_USUARIO.CAJERO
  formCrear.sucursalId = listaSucursales.value[0]?.sucursalId ?? null
  formCrear.nombres = ''
  formCrear.apellidos = ''
  formCrear.password = ''
  mostrarPasswordCrear.value = false
  formCrear.usuarioCreacion = authStore.usuarioId || 1
  modalCrearVisible.value = true
}

export const evalPasswordCrear = computed(() => evaluarSeguridadPassword(formCrear.password))

export async function guardarNuevoUsuario() {
  if (!formCrear.usuario.trim() || !formCrear.nombres.trim() || !formCrear.password.trim()) {
    agregarToast('Campos Incompletos', 'Complete los campos obligatorios.', 'warning')
    return
  }

  if (!evalPasswordCrear.value.esValida) {
    agregarToast('Contraseña Débil', evalPasswordCrear.value.mensajeError, 'warning')
    return
  }

  cargandoCrear.value = true
  try {
    const sucursalFinal =
      formCrear.sucursalId !== null && formCrear.sucursalId !== undefined && (formCrear.sucursalId as any) !== ''
        ? Number(formCrear.sucursalId)
        : null

    const res = await seguridadService.registrarUsuario({
      usuario: formCrear.usuario.trim(),
      sucursalId: sucursalFinal,
      nombres: formCrear.nombres.trim(),
      apellidos: formCrear.apellidos.trim(),
      rolId: Number(formCrear.rolId),
      password: formCrear.password,
      usuarioCreacion: authStore.usuarioId || 1,
    })

    agregarToast('Usuario Creado', res.mensaje || `Usuario #${res.usuarioId} creado exitosamente.`, 'success')
    modalCrearVisible.value = false
    await cargarUsuarios()
  } catch (err: any) {
    agregarToast('Error al Crear Usuario', extraerError(err), 'danger')
  } finally {
    cargandoCrear.value = false
  }
}

// ====================================================================
// 6. MODAL: MODIFICAR USUARIO
// ====================================================================

export const modalModificarVisible = ref(false)
export const usuarioAEditar = ref<UsuarioListadoDTO | null>(null)
export const formModificar = reactive<UsuarioModificarDTO>({
  sucursalId: null,
  nombres: '',
  apellidos: '',
  rolId: ROLES_USUARIO.CAJERO,
  usuarioModificacion: authStore.usuarioId || 1,
})
export const cargandoModificar = ref(false)

export function abrirModalModificar(u: UsuarioListadoDTO) {
  if (!authStore.isPropietario && authStore.rolId !== null) {
    agregarToast('Permiso Denegado', 'Solo el Propietario puede modificar cuentas de usuario.', 'warning')
    return
  }
  usuarioAEditar.value = u
  formModificar.sucursalId = u.sucursalId ?? null
  formModificar.nombres = u.nombres
  formModificar.apellidos = u.apellidos
  formModificar.rolId = u.rolId
  formModificar.usuarioModificacion = authStore.usuarioId || 1
  modalModificarVisible.value = true
}

export async function guardarModificacion() {
  if (!usuarioAEditar.value) return

  cargandoModificar.value = true
  try {
    const sucursalFinal =
      formModificar.sucursalId !== null && formModificar.sucursalId !== undefined && (formModificar.sucursalId as any) !== ''
        ? Number(formModificar.sucursalId)
        : null

    const res = await seguridadService.modificarUsuario(usuarioAEditar.value.usuarioId, {
      sucursalId: sucursalFinal,
      nombres: formModificar.nombres.trim(),
      apellidos: formModificar.apellidos.trim(),
      rolId: Number(formModificar.rolId),
      usuarioModificacion: authStore.usuarioId || 1,
    })

    agregarToast('Usuario Modificado', res.mensaje || 'Datos actualizados con éxito.', 'success')
    modalModificarVisible.value = false
    await cargarUsuarios()
  } catch (err: any) {
    agregarToast('Error al Modificar', extraerError(err), 'danger')
  } finally {
    cargandoModificar.value = false
  }
}

// ====================================================================
// 7. MODAL: RESTABLECER CONTRASEÑA (PROPIETARIO)
// ====================================================================

export const modalPasswordVisible = ref(false)
export const usuarioAPassword = ref<UsuarioListadoDTO | null>(null)
export const formPassword = reactive({
  nuevaPassword: '',
  confirmarPassword: '',
})
export const cargandoPassword = ref(false)
export const mostrarNuevaPassword = ref(false)
export const mostrarConfirmarPassword = ref(false)

export function abrirModalPassword(u: UsuarioListadoDTO) {
  if (!authStore.isPropietario && authStore.rolId !== null) {
    agregarToast('Acción Restringida', 'Solo el Propietario puede restablecer contraseñas de otros usuarios.', 'warning')
    return
  }
  usuarioAPassword.value = u
  formPassword.nuevaPassword = ''
  formPassword.confirmarPassword = ''
  mostrarNuevaPassword.value = false
  mostrarConfirmarPassword.value = false
  modalPasswordVisible.value = true
}

export const evalPasswordReset = computed(() =>
  evaluarSeguridadPassword(formPassword.nuevaPassword)
)

export async function guardarNuevaPassword() {
  if (!usuarioAPassword.value) return

  if (!formPassword.nuevaPassword.trim()) {
    agregarToast('Campo Requerido', 'Ingrese la nueva contraseña.', 'warning')
    return
  }
  if (!evalPasswordReset.value.esValida) {
    agregarToast('Contraseña Débil', evalPasswordReset.value.mensajeError, 'warning')
    return
  }
  if (formPassword.nuevaPassword !== formPassword.confirmarPassword) {
    agregarToast('No Coinciden', 'Las contraseñas ingresadas no son iguales.', 'warning')
    return
  }

  cargandoPassword.value = true
  try {
    const res = await seguridadService.recuperarContrasena({
      usuario: usuarioAPassword.value.usuario,
      nuevaPassword: formPassword.nuevaPassword,
      usuarioModificacion: authStore.usuarioId || 1,
    })

    agregarToast(
      'Contraseña Restablecida',
      res.mensaje || `Contraseña actualizada para @${usuarioAPassword.value.usuario}. Estado restaurado a Activo.`,
      'success'
    )
    modalPasswordVisible.value = false
    await cargarUsuarios()
    try {
      const notifStore = useNotificacionesStore()
      await notifStore.cargarNotificaciones(true)
    } catch (_) {}
  } catch (err: any) {
    agregarToast('Error al Restablecer', extraerError(err), 'danger')
  } finally {
    cargandoPassword.value = false
  }
}

// ====================================================================
// 8. MODAL: DAR DE BAJA LOGICA (ELIMINAR)
// ====================================================================

export const modalBajaVisible = ref(false)
export const usuarioABaja = ref<UsuarioListadoDTO | null>(null)
export const cargandoBaja = ref(false)

export function abrirModalBaja(u: UsuarioListadoDTO) {
  if (!authStore.isPropietario && authStore.rolId !== null) {
    agregarToast('Permiso Denegado', 'Solo el Propietario tiene privilegios para dar de baja cuentas.', 'warning')
    return
  }
  if (esUsuarioActual(u.usuarioId)) {
    agregarToast('Acción Restringida', 'No puedes dar de baja tu propia cuenta en sesión.', 'warning')
    return
  }
  usuarioABaja.value = u
  modalBajaVisible.value = true
}

// ====================================================================
// 8B. MODAL: BLOQUEAR / DESBLOQUEAR CUENTA
// ====================================================================

export const modalEstadoVisible = ref(false)
export const usuarioAEstado = ref<UsuarioListadoDTO | null>(null)
export const nuevoEstadoObjetivo = ref<1 | 3>(3)
export const cargandoEstado = ref(false)

// ====================================================================
// 8C. MODAL: GESTIONAR ACCESO AL DASHBOARD (SUPERVISORES)
// ====================================================================

export const modalDashboardVisible = ref(false)
export const supervisorDashboard = ref<UsuarioListadoDTO | null>(null)
export const estadoDashboardSupervisor = ref<string>('NINGUNO')
export const cargandoEstadoDashboard = ref(false)
export const resolviendoDashboard = ref(false)

export async function abrirModalDashboard(u: UsuarioListadoDTO) {
  if (!authStore.isPropietario && authStore.rolId !== null) {
    agregarToast('Permiso Denegado', 'Solo el Propietario puede administrar accesos al Dashboard.', 'warning')
    return
  }
  supervisorDashboard.value = u
  estadoDashboardSupervisor.value = 'NINGUNO'
  modalDashboardVisible.value = true
  cargandoEstadoDashboard.value = true
  try {
    const res = await notificacionesService.consultarEstadoDashboard(u.usuarioId, authStore.usuarioId)
    estadoDashboardSupervisor.value = res.estado || 'NINGUNO'
  } catch (err: any) {
    agregarToast('Error al Consultar Permiso', extraerError(err), 'danger')
  } finally {
    cargandoEstadoDashboard.value = false
  }
}

export async function cambiarAccesoDashboardSupervisor(autorizar: boolean) {
  if (!supervisorDashboard.value) return
  resolviendoDashboard.value = true
  try {
    const res = await notificacionesService.resolverAccesoDashboard(
      { supervisorId: supervisorDashboard.value.usuarioId, autorizar },
      authStore.usuarioId
    )
    estadoDashboardSupervisor.value = res.estado || (autorizar ? 'APROBADO' : 'RECHAZADO')
    agregarToast(
      autorizar ? 'Acceso Autorizado' : 'Acceso Revocado',
      res.mensaje ||
        (autorizar
          ? `Se concedió acceso al Dashboard a @${supervisorDashboard.value.usuario}.`
          : `Se revocó el acceso al Dashboard de @${supervisorDashboard.value.usuario}.`),
      autorizar ? 'success' : 'warning'
    )
    modalDashboardVisible.value = false
    try {
      const notifStore = useNotificacionesStore()
      await notifStore.cargarNotificaciones(true)
    } catch (_) {}
  } catch (err: any) {
    agregarToast('Error al Actualizar Acceso', extraerError(err), 'danger')
  } finally {
    resolviendoDashboard.value = false
  }
}

export function abrirModalEstado(u: UsuarioListadoDTO, estadoObjetivo: 1 | 3) {
  if (!authStore.isPropietario && authStore.rolId !== null) {
    agregarToast('Permiso Denegado', 'Solo el Propietario puede bloquear o desbloquear usuarios.', 'warning')
    return
  }
  if (esUsuarioActual(u.usuarioId)) {
    agregarToast('Acción Restringida', 'No puedes bloquear ni cambiar el estado de tu propia cuenta en sesión.', 'warning')
    return
  }
  usuarioAEstado.value = u
  nuevoEstadoObjetivo.value = estadoObjetivo
  modalEstadoVisible.value = true
}

export async function confirmarCambioEstado() {
  if (!usuarioAEstado.value) return
  if (esUsuarioActual(usuarioAEstado.value.usuarioId)) {
    agregarToast('Acción Restringida', 'No puedes bloquear tu propia cuenta en sesión.', 'warning')
    modalEstadoVisible.value = false
    return
  }

  cargandoEstado.value = true
  try {
    const res = await seguridadService.cambiarEstadoUsuario(
      usuarioAEstado.value.usuarioId,
      nuevoEstadoObjetivo.value,
      authStore.usuarioId || 1
    )

    const esBloqueo = nuevoEstadoObjetivo.value === ESTADOS_USUARIO.BLOQUEADO
    agregarToast(
      esBloqueo ? 'Usuario Bloqueado' : 'Usuario Desbloqueado',
      res.mensaje ||
        (esBloqueo
          ? `La cuenta @${usuarioAEstado.value.usuario} ha sido bloqueada.`
          : `La cuenta @${usuarioAEstado.value.usuario} ha sido activada nuevamente.`),
      esBloqueo ? 'warning' : 'success'
    )
    modalEstadoVisible.value = false
    await cargarUsuarios()

    if (esBloqueo) {
      try {
        const notifStore = useNotificacionesStore()
        await notifStore.cargarNotificaciones(true)
      } catch (_) {}
    }
  } catch (err: any) {
    agregarToast('Error al Cambiar Estado', extraerError(err), 'danger')
  } finally {
    cargandoEstado.value = false
  }
}

export async function confirmarBaja() {
  if (!usuarioABaja.value) return

  cargandoBaja.value = true
  try {
    const res = await seguridadService.darBajaUsuario(
      usuarioABaja.value.usuarioId,
      authStore.usuarioId || 1
    )

    agregarToast('Baja Lógica Exitosa', res.mensaje || `Usuario @${usuarioABaja.value.usuario} dado de baja.`, 'info')
    modalBajaVisible.value = false
    await cargarUsuarios()
    try {
      const notifStore = useNotificacionesStore()
      await notifStore.cargarNotificaciones(true)
    } catch (_) {}
  } catch (err: any) {
    agregarToast('Error al Dar de Baja', extraerError(err), 'danger')
  } finally {
    cargandoBaja.value = false
  }
}

// ====================================================================
// 9. FORMATEO DE FECHAS
// ====================================================================

export function formatearFecha(fechaStr?: string | null): string {
  if (!fechaStr) return '-'
  try {
    const d = new Date(fechaStr)
    return d.toLocaleDateString('es-BO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return fechaStr
  }
}

export async function inicializarUsuarios() {
  await Promise.all([cargarUsuarios(), cargarSucursalesDisponibles()])
}
export { ROLES_USUARIO, MAPA_ROLES, ESTADOS_USUARIO, MAPA_ESTADOS_USUARIO }
