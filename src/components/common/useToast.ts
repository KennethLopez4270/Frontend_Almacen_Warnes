import { ref } from 'vue'

export type ToastTipo = 'success' | 'error' | 'danger' | 'warning' | 'info'
export type ToastTipoNormalizado = 'success' | 'error' | 'warning' | 'info'

export interface ToastItem {
  id: number
  tipo: ToastTipoNormalizado
  titulo: string
  mensaje: string
}

const TITULOS_POR_DEFECTO: Record<ToastTipoNormalizado, string> = {
  success: 'Éxito',
  error: 'Error',
  warning: 'Advertencia',
  info: 'Información',
}

const DURACION_POR_DEFECTO_MS = 4500
const MAX_TOASTS_VISIBLES = 5

// Estado singleton compartido entre toda la aplicación
const toasts = ref<ToastItem[]>([])
let seq = 0

function normalizarTipo(tipo: ToastTipo): ToastTipoNormalizado {
  return tipo === 'danger' ? 'error' : tipo
}

export function removerToast(id: number): void {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

export function limpiarToasts(): void {
  toasts.value = []
}

export function mostrarToast(
  tipo: ToastTipo,
  mensaje: string,
  titulo?: string,
  duracionMs: number = DURACION_POR_DEFECTO_MS
): number {
  const tipoNorm = normalizarTipo(tipo)
  const tituloFinal = titulo?.trim() || TITULOS_POR_DEFECTO[tipoNorm]

  const existente = toasts.value.find(
    (t) => t.tipo === tipoNorm && t.titulo === tituloFinal && t.mensaje === mensaje
  )
  if (existente) {
    return existente.id
  }

  const id = ++seq
  const item: ToastItem = {
    id,
    tipo: tipoNorm,
    titulo: tituloFinal,
    mensaje,
  }

  toasts.value.push(item)
  if (toasts.value.length > MAX_TOASTS_VISIBLES) {
    toasts.value.shift()
  }

  if (duracionMs > 0) {
    setTimeout(() => {
      removerToast(id)
    }, duracionMs)
  }

  return id
}

export const toast = {
  success: (mensaje: string, titulo?: string, duracionMs?: number) =>
    mostrarToast('success', mensaje, titulo, duracionMs),
  error: (mensaje: string, titulo?: string, duracionMs?: number) =>
    mostrarToast('error', mensaje, titulo, duracionMs),
  warning: (mensaje: string, titulo?: string, duracionMs?: number) =>
    mostrarToast('warning', mensaje, titulo, duracionMs),
  info: (mensaje: string, titulo?: string, duracionMs?: number) =>
    mostrarToast('info', mensaje, titulo, duracionMs),
  remove: removerToast,
  clear: limpiarToasts,
}

export function useToast() {
  return {
    toasts,
    mostrarToast,
    removerToast,
    limpiarToasts,
    toast,
  }
}
