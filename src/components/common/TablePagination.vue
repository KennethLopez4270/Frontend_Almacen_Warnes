<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    paginaActual: number
    totalRegistros: number
    tamanioPagina?: number
    opcionesTamanio?: number[]
    mostrarSelectorTamanio?: boolean
  }>(),
  {
    tamanioPagina: 10,
    opcionesTamanio: () => [10, 15, 25, 50],
    mostrarSelectorTamanio: true,
  }
)

const emit = defineEmits<{
  (e: 'update:paginaActual', valor: number): void
  (e: 'update:tamanioPagina', valor: number): void
}>()

const totalPaginas = computed(() =>
  Math.max(1, Math.ceil(props.totalRegistros / Math.max(1, props.tamanioPagina)))
)

const esPrimera = computed(() => props.paginaActual <= 1)
const esUltima = computed(() => props.paginaActual >= totalPaginas.value)

const rangoInicio = computed(() => {
  if (props.totalRegistros === 0) return 0
  return (props.paginaActual - 1) * props.tamanioPagina + 1
})

const rangoFin = computed(() => {
  if (props.totalRegistros === 0) return 0
  return Math.min(props.paginaActual * props.tamanioPagina, props.totalRegistros)
})

const paginasVisibles = computed<(number | 'ellipsis-left' | 'ellipsis-right')[]>(() => {
  const total = totalPaginas.value
  const actual = props.paginaActual

  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const res: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1]

  if (actual > 3) {
    res.push('ellipsis-left')
  }

  const start = Math.max(2, actual - 1)
  const end = Math.min(total - 1, actual + 1)
  for (let i = start; i <= end; i++) {
    res.push(i)
  }

  if (actual < total - 2) {
    res.push('ellipsis-right')
  }

  res.push(total)
  return res
})

function irAPagina(pag: number) {
  if (pag < 1 || pag > totalPaginas.value || pag === props.paginaActual) return
  emit('update:paginaActual', pag)
}

function onCambiarTamanio(e: Event) {
  const nuevo = Number((e.target as HTMLSelectElement).value)
  if (!isNaN(nuevo) && nuevo > 0) {
    emit('update:tamanioPagina', nuevo)
    emit('update:paginaActual', 1)
  }
}
</script>

<template>
  <div v-if="totalRegistros > 0" class="erp-pagination-bar">
    <div class="erp-pagination-info">
      Mostrando
      <strong>{{ rangoInicio }}&ndash;{{ rangoFin }}</strong>
      de
      <strong>{{ totalRegistros }}</strong>
      {{ totalRegistros === 1 ? 'registro' : 'registros' }}
    </div>

    <div class="erp-pagination-controls">
      <label v-if="mostrarSelectorTamanio" class="erp-pagination-size">
        <span>Filas:</span>
        <select
          :value="tamanioPagina"
          class="erp-pagination-select"
          @change="onCambiarTamanio"
        >
          <option v-for="op in opcionesTamanio" :key="op" :value="op">
            {{ op }}
          </option>
        </select>
      </label>

      <div class="erp-pagination-nav">
        <button
          type="button"
          class="erp-page-arrow"
          :class="{ 'is-disabled': esPrimera, 'is-active-arrow': !esPrimera }"
          :disabled="esPrimera"
          title="Página anterior"
          aria-label="Página anterior"
          @click="irAPagina(paginaActual - 1)"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <template v-for="(item, idx) in paginasVisibles" :key="`${item}-${idx}`">
          <span
            v-if="item === 'ellipsis-left' || item === 'ellipsis-right'"
            class="erp-page-ellipsis"
          >
            &hellip;
          </span>
          <button
            v-else
            type="button"
            class="erp-page-num"
            :class="{ 'is-current': item === paginaActual }"
            @click="irAPagina(item)"
          >
            {{ item }}
          </button>
        </template>

        <button
          type="button"
          class="erp-page-arrow"
          :class="{ 'is-disabled': esUltima, 'is-active-arrow': !esUltima }"
          :disabled="esUltima"
          title="Página siguiente"
          aria-label="Página siguiente"
          @click="irAPagina(paginaActual + 1)"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.erp-pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  flex-wrap: wrap;
  padding: 0.75rem 1.15rem;
  border-top: 1px solid var(--erp-border-light, #e2e8f0);
  background-color: var(--erp-bg-subtle, #f8fafc);
}

.erp-pagination-info {
  font-size: 0.8rem;
  color: var(--erp-text-muted, #64748b);
}

.erp-pagination-info strong {
  color: var(--erp-text-main, #0f172a);
  font-weight: 600;
}

.erp-pagination-controls {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  flex-wrap: wrap;
}

.erp-pagination-size {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.78rem;
  color: var(--erp-text-muted, #64748b);
  font-weight: 500;
}

.erp-pagination-select {
  padding: 0.25rem 0.5rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--erp-text-main, #0f172a);
  background-color: #ffffff;
  border: 1px solid var(--erp-border-light, #e2e8f0);
  border-radius: 6px;
  cursor: pointer;
  outline: none;
}

.erp-pagination-nav {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.erp-page-arrow,
.erp-page-num {
  min-width: 32px;
  height: 32px;
  padding: 0 0.5rem;
  border-radius: 7px;
  border: 1px solid var(--erp-border-light, #e2e8f0);
  background-color: #ffffff;
  font-size: 0.8rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.erp-page-arrow svg {
  width: 16px;
  height: 16px;
}

/* Flecha habilitada: color azul activo */
.erp-page-arrow.is-active-arrow {
  color: var(--erp-primary, #2563eb);
  border-color: #bfdbfe;
  background-color: #eff6ff;
  cursor: pointer;
}

.erp-page-arrow.is-active-arrow:hover {
  background-color: var(--erp-primary, #2563eb);
  border-color: var(--erp-primary, #2563eb);
  color: #ffffff;
}

/* Flecha deshabilitada (página 1 o última página): color gris */
.erp-page-arrow.is-disabled {
  color: #94a3b8;
  background-color: #f1f5f9;
  border-color: #e2e8f0;
  cursor: not-allowed;
}

.erp-page-num {
  color: var(--erp-text-secondary, #475569);
  cursor: pointer;
}

.erp-page-num:hover:not(.is-current) {
  background-color: #f1f5f9;
  color: var(--erp-text-main, #0f172a);
}

.erp-page-num.is-current {
  background-color: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
}

.erp-page-ellipsis {
  padding: 0 0.25rem;
  color: #94a3b8;
  font-size: 0.85rem;
  user-select: none;
}

@media (max-width: 640px) {
  .erp-pagination-bar {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
