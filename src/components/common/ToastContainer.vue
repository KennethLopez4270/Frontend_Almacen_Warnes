<script setup lang="ts">
import { useToast } from './useToast'

const { toasts, removerToast } = useToast()
</script>

<template>
  <div class="toast-container" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast-slide">
      <div
        v-for="item in toasts"
        :key="item.id"
        class="toast-item"
        :class="`toast-${item.tipo}`"
        role="status"
      >
        <div class="global-toast-icon" :class="`icon-${item.tipo}`">
          <!-- Éxito -->
          <svg
            v-if="item.tipo === 'success'"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <!-- Error -->
          <svg
            v-else-if="item.tipo === 'error'"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
          <!-- Advertencia -->
          <svg
            v-else-if="item.tipo === 'warning'"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <!-- Información -->
          <svg
            v-else
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        </div>

        <div class="toast-content">
          <span class="toast-title">{{ item.titulo }}</span>
          <span class="toast-message">{{ item.mensaje }}</span>
        </div>

        <button
          type="button"
          class="toast-close"
          aria-label="Cerrar notificación"
          @click="removerToast(item.id)"
        >
          &times;
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.global-toast-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  margin-top: 1px;
}

.global-toast-icon svg {
  width: 100%;
  height: 100%;
}

.icon-success {
  color: #16a34a;
}

.icon-error {
  color: #dc2626;
}

.icon-warning {
  color: #d97706;
}

.icon-info {
  color: #2563eb;
}

.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.toast-slide-enter-from {
  opacity: 0;
  transform: translateX(20px);
}

.toast-slide-leave-to {
  opacity: 0;
  transform: translateX(20px);
}
</style>
