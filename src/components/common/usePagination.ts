import { ref, computed, watch, type Ref } from 'vue'

export function usePagination<T>(
  items: Ref<readonly T[]>,
  tamanioInicial = 10
) {
  const paginaActual = ref(1)
  const tamanioPagina = ref(tamanioInicial)

  const totalRegistros = computed(() => items.value.length)

  const totalPaginas = computed(() =>
    Math.max(1, Math.ceil(totalRegistros.value / Math.max(1, tamanioPagina.value)))
  )

  watch([totalPaginas, tamanioPagina], () => {
    if (paginaActual.value > totalPaginas.value) {
      paginaActual.value = totalPaginas.value
    }
    if (paginaActual.value < 1) {
      paginaActual.value = 1
    }
  })

  watch(tamanioPagina, () => {
    paginaActual.value = 1
  })

  const itemsPaginados = computed<T[]>(() => {
    const size = Math.max(1, tamanioPagina.value)
    const inicio = (paginaActual.value - 1) * size
    return items.value.slice(inicio, inicio + size) as T[]
  })

  function resetPagina() {
    paginaActual.value = 1
  }

  return {
    paginaActual,
    tamanioPagina,
    totalRegistros,
    totalPaginas,
    itemsPaginados,
    resetPagina,
  }
}
