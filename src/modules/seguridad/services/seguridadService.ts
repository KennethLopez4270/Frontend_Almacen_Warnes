import axios from 'axios'
import { API_URL, URL_BASE, instalarInterceptorSesion } from '@/config/api'

// ====================================================================
// CLIENTE AXIOS DEDICADO AL MODULO DE SEGURIDAD (SPRING BOOT)
// ====================================================================

const apiSeguridad = axios.create({
  baseURL: `${API_URL}/seguridad`,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 15000,
})

instalarInterceptorSesion(apiSeguridad)

// Interceptor para inyectar token JWT si existe en localStorage
apiSeguridad.interceptors.request.use((config) => {
  const token = localStorage.getItem('tw_jwt_token')
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Interceptor de respuesta para normalizar errores
apiSeguridad.interceptors.response.use(
  (response) => response,
  (error) => {
    let cleanMessage = 'Ocurrió un error inesperado en el módulo de seguridad.'

    if (error.response?.data) {
      const data = error.response.data
      if (typeof data === 'object') {
        cleanMessage = data.mensaje || data.error || data.message || cleanMessage
      } else if (typeof data === 'string' && data.trim()) {
        cleanMessage = data
      }
    } else if (error.code === 'ECONNABORTED') {
      cleanMessage = 'Tiempo de espera agotado al comunicarse con el servidor.'
    } else if (error.request) {
      cleanMessage = `No se pudo conectar con el servidor (backend inalcanzable en ${URL_BASE}).`
    } else if (error.message) {
      cleanMessage = error.message
    }

    ;(error as any).userMessage = cleanMessage
    ;(error as any).httpStatus = error.response?.status
    if (error.response?.data && typeof error.response.data === 'object') {
      if (error.response.data.codigo) {
        ;(error as any).errorCode = error.response.data.codigo
      }
      if (typeof error.response.data.intentosRestantes === 'number') {
        ;(error as any).intentosRestantes = error.response.data.intentosRestantes
      }
    }
    return Promise.reject(error)
  }
)

// ====================================================================
// INTERFACES TIPADAS (MAPEO EXACTO A DTOS DE SPRING BOOT)
// ====================================================================

export interface LoginRequestDTO {
  usuario: string
  password: string
}

export interface LoginResponseDTO {
  token: string
  usuarioId: number
  sucursalId?: number | null
  usuario: string
  nombres: string
  apellidos: string
  rolId: number
  estado?: number
  sesionId?: number | null
  horaSesionAbierta?: string | null
  mensaje: string
}

export interface SupervisorAuthResponseDTO {
  token: string
  usuarioId: number
  usuario: string
  nombreCompleto: string
  rolId: number
  sucursalId: number
}

export interface SolicitarRecuperacionDTO {
  usuario: string
}

export interface RecuperarContrasenaDTO {
  usuario: string
  nuevaPassword: string
  usuarioModificacion: number
}

export interface CambiarContrasenaDTO {
  usuarioId: number
  passwordActual: string
  nuevaPassword: string
}

export interface UsuarioListadoDTO {
  usuarioId: number
  sucursalId?: number | null
  usuario: string
  nombres: string
  apellidos: string
  rolId: number
  descripcionRol: string
  fechaCreacion: string
  estado?: number
}

export interface UsuarioDTO {
  usuarioId: number
  sucursalId?: number | null
  usuario: string
  nombres: string
  apellidos: string
  rolId: number
  estado?: number
  marcaBaja: boolean
  fechaCreacion: string
  usuarioCreacion: number
  fechaModificacion?: string
  usuarioModificacion?: number
}

export interface UsuarioRegistroDTO {
  usuario: string
  sucursalId?: number | null
  nombres: string
  apellidos: string
  rolId: number
  password: string
  usuarioCreacion: number
}

export interface UsuarioModificarDTO {
  sucursalId?: number | null
  nombres: string
  apellidos: string
  rolId: number
  usuarioModificacion: number
}

export interface EstadoInicialDTO {
  requiereConfiguracionInicial: boolean
  requiereClaveInstalacion: boolean
}

export interface PrimerAdminRegistroDTO {
  usuario: string
  nombres: string
  apellidos: string
  password: string
  claveSecreta: string
}

export interface EvaluacionPassword {
  tieneLongitudMinima: boolean
  tieneMayuscula: boolean
  tieneNumero: boolean
  esValida: boolean
  mensajeError: string
}

export function evaluarSeguridadPassword(password: string): EvaluacionPassword {
  const pwd = password || ''
  const tieneLongitudMinima = pwd.length >= 8
  const tieneMayuscula = /[A-ZÁÉÍÓÚÑ]/.test(pwd)
  const tieneNumero = /[0-9]/.test(pwd)
  const esValida = tieneLongitudMinima && tieneMayuscula && tieneNumero

  let mensajeError = ''
  if (!esValida) {
    const faltantes: string[] = []
    if (!tieneLongitudMinima) faltantes.push('mínimo 8 caracteres')
    if (!tieneMayuscula) faltantes.push('al menos una mayúscula')
    if (!tieneNumero) faltantes.push('al menos un número')
    mensajeError = `La contraseña debe incluir: ${faltantes.join(', ')}.`
  }

  return {
    tieneLongitudMinima,
    tieneMayuscula,
    tieneNumero,
    esValida,
    mensajeError,
  }
}

function assertPasswordSegura(password: string): void {
  const evalPwd = evaluarSeguridadPassword(password)
  if (!evalPwd.esValida) {
    const err = new Error(evalPwd.mensajeError) as any
    err.userMessage = evalPwd.mensajeError
    throw err
  }
}

// ====================================================================
// SERVICIO DE SEGURIDAD Y USUARIOS
// ====================================================================

export const seguridadService = {
  // --- AUTH / LOGIN ---
  async login(credenciales: LoginRequestDTO): Promise<LoginResponseDTO> {
    const response = await apiSeguridad.post<LoginResponseDTO>('/auth/login', credenciales)
    return response.data
  },

  async verificarSupervisor(credenciales: LoginRequestDTO): Promise<SupervisorAuthResponseDTO> {
    const response = await apiSeguridad.post<SupervisorAuthResponseDTO>(
      '/auth/verificar-supervisor',
      credenciales
    )
    return response.data
  },

  async solicitarRecuperacion(usuario: string): Promise<{ mensaje: string }> {
    const response = await apiSeguridad.post<{ mensaje: string }>('/auth/solicitar-recuperacion', {
      usuario,
    })
    return response.data
  },

  async recuperarContrasena(datos: RecuperarContrasenaDTO): Promise<{ mensaje: string }> {
    assertPasswordSegura(datos.nuevaPassword)
    const response = await apiSeguridad.post<{ mensaje: string }>('/auth/recuperar-contrasena', datos)
    return response.data
  },

  async cambiarContrasena(datos: CambiarContrasenaDTO): Promise<{ mensaje: string }> {
    assertPasswordSegura(datos.nuevaPassword)
    const response = await apiSeguridad.post<{ mensaje: string }>('/auth/cambiar-contrasena', datos)
    return response.data
  },

  async obtenerEstadoInicial(): Promise<EstadoInicialDTO> {
    const response = await apiSeguridad.get<EstadoInicialDTO>('/auth/estado-inicial')
    return response.data
  },

  async registrarPrimerAdmin(
    datos: PrimerAdminRegistroDTO
  ): Promise<{ mensaje: string; usuarioId: number }> {
    assertPasswordSegura(datos.password)
    const response = await apiSeguridad.post<{ mensaje: string; usuarioId: number }>(
      '/auth/registrar-primer-admin',
      datos
    )
    return response.data
  },

  // --- CRUD USUARIOS ---
  async listarUsuariosTabla(
    mostrarBajas = false,
    rolId?: number | null,
    sucursalId?: number | null,
    textoBusqueda?: string
  ): Promise<UsuarioListadoDTO[]> {
    const params: Record<string, any> = {
      mostrarBajas,
    }
    if (rolId !== null && rolId !== undefined && rolId !== 0) {
      params.rolId = rolId
    }
    if (sucursalId !== null && sucursalId !== undefined && sucursalId !== 0) {
      params.sucursalId = sucursalId
    }
    if (textoBusqueda && textoBusqueda.trim() !== '') {
      params.textoBusqueda = textoBusqueda.trim()
    }

    const response = await apiSeguridad.get<UsuarioListadoDTO[]>('/usuarios/listar-tabla', { params })
    return response.data
  },

  async listarUsuariosActivos(): Promise<UsuarioDTO[]> {
    const response = await apiSeguridad.get<UsuarioDTO[]>('/usuarios')
    return response.data
  },

  async obtenerUsuarioPorId(id: number): Promise<UsuarioDTO> {
    const response = await apiSeguridad.get<UsuarioDTO>(`/usuarios/${id}`)
    return response.data
  },

  async registrarUsuario(
    datos: UsuarioRegistroDTO
  ): Promise<{ mensaje: string; usuarioId: number }> {
    assertPasswordSegura(datos.password)
    const response = await apiSeguridad.post<{ mensaje: string; usuarioId: number }>(
      '/usuarios',
      datos
    )
    return response.data
  },

  async modificarUsuario(
    id: number,
    datos: UsuarioModificarDTO
  ): Promise<{ mensaje: string }> {
    const response = await apiSeguridad.put<{ mensaje: string }>(`/usuarios/${id}`, datos)
    return response.data
  },

  async cambiarEstadoUsuario(
    id: number,
    estado: 1 | 3,
    usuarioModificacion: number
  ): Promise<{ mensaje: string; estado: number }> {
    const response = await apiSeguridad.patch<{ mensaje: string; estado: number }>(
      `/usuarios/${id}/estado`,
      { estado, usuarioModificacion }
    )
    return response.data
  },

  async darBajaUsuario(
    id: number,
    usuarioModificacion: number
  ): Promise<{ mensaje: string }> {
    const response = await apiSeguridad.delete<{ mensaje: string }>(`/usuarios/${id}`, {
      params: { usuarioModificacion },
    })
    return response.data
  },
}

export default seguridadService

