<script setup lang="ts">
import { useSesionesAuditoria } from './SesionesAuditoriaView'
import TablePagination from '@/components/common/TablePagination.vue'
import { usePagination } from '@/components/common/usePagination'

const {
  authStore,
  cargando,
  cargandoDetalle,
  error,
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
} = useSesionesAuditoria()

const {
  paginaActual,
  tamanioPagina,
  totalRegistros,
  itemsPaginados: sesionesPaginadas,
} = usePagination(sesionesVisibles, 10)
</script>

<template>
  <div class="user-wrapper">
    <!-- TOPBAR -->
    <header class="topbar">
      <div class="topbar-left">
        <div class="page-title-box">
          <div class="page-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          </div>
          <div>
            <h1 class="page-title">Control de Turnos</h1>
            <p class="page-subtitle">
              {{ authStore.isSupervisor
                ? 'Supervisión de jornadas laborales, montos iniciales y cierres en su sucursal asignada'
                : 'Supervisión de jornadas laborales, montos iniciales, inactividad y alertas de cierre' }}
            </p>
          </div>
        </div>
      </div>
    </header>

    <!-- ERROR -->
    <div v-if="error" class="alert alert-danger mb-2">
      <span>{{ error }}</span>
    </div>

    <!-- BARRA DE FILTROS GLOBALES -->
    <div class="filter-card">
      <div class="filter-left" style="display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap;">
        <!-- Selector de Sucursal si es Propietario -->
        <div v-if="authStore.isPropietario" style="min-width: 180px;">
          <select v-model="filtroSucursal" class="filter-select" @change="cargarSesiones">
            <option value="">Todas las sucursales</option>
            <option v-for="s in sucursales" :key="s.sucursalId" :value="s.sucursalId">
              {{ s.codigoInterno }} ({{ s.ciudad }})
            </option>
          </select>
        </div>

        <!-- Filtro Alcance por Rol (Por defecto: Cajeros y en curso) -->
        <div style="min-width: 225px;">
          <select v-model="filtroAlcanceRol" class="filter-select" title="Filtrar roles mostrados">
            <option value="CAJEROS_Y_ACTIVAS">Cajeros y sesiones en curso</option>
            <option value="CAJEROS">Solo Cajeros</option>
            <option value="TODOS">
              {{ authStore.isSupervisor ? 'Todos en mi sucursal (Caj. / Sup.)' : 'Todos los roles (Sup. / Prop.)' }}
            </option>
          </select>
        </div>

        <!-- Filtro Estado de Sesión -->
        <div style="min-width: 170px;">
          <select v-model="filtroSoloActivas" class="filter-select" @change="cargarSesiones">
            <option value="">Todas las sesiones</option>
            <option value="true">Turnos en Curso (Activas)</option>
            <option value="false">Turnos Cerrados</option>
          </select>
        </div>

        <!-- Filtro Fecha Desde -->
        <div>
          <input
            v-model="filtroFechaDesde"
            type="date"
            class="filter-select"
            title="Fecha Desde"
            @change="cargarSesiones"
          />
        </div>

        <!-- Filtro Fecha Hasta -->
        <div>
          <input
            v-model="filtroFechaHasta"
            type="date"
            class="filter-select"
            title="Fecha Hasta"
            @change="cargarSesiones"
          />
        </div>

        <!-- Búsqueda rápida por usuario -->
        <div class="search-box" style="min-width: 220px; max-width: 260px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="search-icon">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            v-model="filtroTexto"
            type="text"
            class="search-input"
            placeholder="Buscar por usuario..."
            @keydown.enter="cargarSesiones"
          />
        </div>
      </div>

      <div class="filter-right" style="display: flex; gap: 0.5rem; align-items: center;">
        <button type="button" class="btn-secondary" @click="limpiarFiltros">
          Limpiar
        </button>
        <button type="button" class="btn-primary" @click="cargarSesiones">
          Buscar
        </button>
      </div>
    </div>

    <!-- TABLA DE SESIONES -->
    <div class="table-container">
      <div v-if="cargando" class="empty-state" style="padding: 3rem 1rem;">
        <div class="spinner-small" style="width: 32px; height: 32px; margin: 0 auto 0.75rem; border: 3px solid #e2e8f0; border-top-color: var(--erp-primary); border-radius: 50%; animation: spin 0.8s linear infinite;"></div>
        <p class="cell-sub">Cargando control de turnos...</p>
      </div>

      <div v-else-if="sesionesVisibles.length === 0" class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="empty-icon">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
        <h3>No se encontraron sesiones registradas</h3>
        <p class="cell-sub">
          No hay jornadas laborales que coincidan con los filtros seleccionados.
          <template v-if="totalOcultasOtrosRoles > 0">
            Hay {{ totalOcultasOtrosRoles }} sesión(es) cerrada(s) de Supervisor/Propietario oculta(s).
          </template>
        </p>
        <button
          v-if="totalOcultasOtrosRoles > 0 && filtroAlcanceRol !== 'TODOS'"
          type="button"
          class="btn-secondary mt-2"
          style="margin-top: 0.75rem;"
          @click="filtroAlcanceRol = 'TODOS'"
        >
          Ver también Supervisor y Propietario ({{ totalOcultasOtrosRoles }})
        </button>
      </div>

      <div v-else class="table-responsive">
        <div
          v-if="totalOcultasOtrosRoles > 0"
          style="display: flex; justify-content: space-between; align-items: center; padding: 0.55rem 1rem; background: var(--erp-bg-subtle, #f8fafc); border-bottom: 1px solid var(--erp-border-light); font-size: var(--erp-font-xs); color: var(--erp-text-muted);"
        >
          <span>
            Mostrando únicamente sesiones de <strong>Cajeros</strong> y <strong>turnos en curso</strong> ({{ totalOcultasOtrosRoles }} sesión(es) cerrada(s) de Supervisor/Propietario ocultas).
          </span>
          <button
            type="button"
            class="btn-secondary btn-sm"
            @click="filtroAlcanceRol = 'TODOS'"
          >
            Mostrar todos los roles
          </button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 75px;">ID</th>
              <th>Usuario</th>
              <th style="width: 120px;">Rol</th>
              <th style="width: 110px;">Sucursal</th>
              <th style="width: 165px;">Apertura</th>
              <th style="width: 165px;">Cierre</th>
              <th style="width: 110px;">Duración</th>
              <th style="width: 155px;">Monto Inicial / Caja</th>
              <th style="width: 170px;">Habilitado por</th>
              <th style="width: 220px;">Estado de Arqueo</th>
              <th style="width: 165px; text-align: center;">Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="s in sesionesPaginadas"
              :key="s.sesionId"
              :class="{ 'row-alert': s.alertaSinArqueo }"
            >
              <td class="cell-id font-mono">#{{ s.sesionId }}</td>
              <td>
                <div class="cell-bold">{{ s.nombreCompleto || s.usuario }}</div>
                <span class="cell-sub font-mono">@{{ s.usuario }}</span>
              </td>
              <td>
                <span class="kpi-badge info">{{ s.descripcionRol || 'Usuario' }}</span>
              </td>
              <td>
                <span class="sucursal-badge">{{ s.codigoSucursal || '-' }}</span>
              </td>
              <td class="cell-sub">{{ formatearFecha(s.horaSesionAbierta) }}</td>
              <td>
                <span v-if="s.estaActiva" class="status-badge activa">
                  Turno en Curso
                </span>
                <span v-else class="cell-sub">
                  {{ formatearFecha(s.horaSesionCerrada) }}
                </span>
              </td>
              <td class="cell-sub font-mono">{{ formatearDuracion(s.duracionSesion) }}</td>
              <td>
                <template v-if="esCajero(s)">
                  <div v-if="s.cajaHabilitada && s.montoInicial !== null && s.montoInicial !== undefined">
                    <span class="kpi-badge success font-mono">{{ formatearMonto(s.montoInicial) }}</span>
                    <div class="cell-sub" style="margin-top: 2px;">
                      {{ s.conteoVentas || 0 }} venta(s)
                    </div>
                  </div>
                  <span v-else-if="s.estaActiva" class="kpi-badge warning">
                    Pendiente apertura
                  </span>
                  <span v-else class="cell-sub">&mdash;</span>
                </template>
                <span v-else class="cell-sub">No aplica</span>
              </td>
              <td>
                <span v-if="esCajero(s) && s.habilitadoPorNombre" class="cell-sub">
                  {{ s.habilitadoPorNombre }}
                </span>
                <span v-else class="cell-sub">&mdash;</span>
              </td>
              <td>
                <!-- Alerta destacada en rojo si cerró con ventas sin arqueo -->
                <span v-if="s.alertaSinArqueo" class="status-badge baja">
                  Alerta: Cerrada sin arqueo (con actividad)
                </span>
                <span v-else-if="s.reporteId" class="status-badge activa">
                  Cerrada con arqueo (R-{{ s.reporteId }})
                </span>
                <span v-else-if="s.estaActiva" class="kpi-badge neutral">
                  Turno en curso
                </span>
                <span v-else class="kpi-badge neutral">
                  Cerrada sin actividad
                </span>
              </td>
              <td style="text-align: center;">
                <div style="display: flex; gap: 0.4rem; justify-content: center; flex-wrap: wrap;">
                  <button
                    v-if="puedeGestionarMontoInicial(s) && (s.conteoVentas || 0) === 0"
                    type="button"
                    class="btn-primary btn-sm"
                    :title="s.cajaHabilitada ? 'Modificar monto inicial antes de la primera venta' : 'Asignar monto inicial para habilitar POS'"
                    @click="abrirModalMontoInicial(s)"
                  >
                    {{ s.cajaHabilitada ? 'Editar Monto' : 'Asignar Fondo' }}
                  </button>
                  <span
                    v-else-if="puedeGestionarMontoInicial(s) && (s.conteoVentas || 0) > 0"
                    class="kpi-badge neutral"
                    title="El cajero ya registró ventas; cualquier ajuste posterior debe registrarse en Movimientos de Caja"
                  >
                    Bloqueado (con ventas)
                  </span>

                  <button
                    v-if="s.reporteId"
                    type="button"
                    class="btn-secondary btn-sm"
                    title="Ver Reporte de Arqueo generado"
                    @click="verReporte(s.reporteId)"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                    Ver Arqueo
                  </button>
                  <span
                    v-if="!s.reporteId && !puedeGestionarMontoInicial(s)"
                    class="cell-sub"
                  >&mdash;</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <TablePagination
          v-if="!cargando && sesionesVisibles.length > 0"
          v-model:paginaActual="paginaActual"
          v-model:tamanioPagina="tamanioPagina"
          :totalRegistros="totalRegistros"
        />
      </div>
    </div>

    <!-- MODAL DETALLE DE REPORTE VINCULADO -->
    <div v-if="modalReporteVisible" class="modal-backdrop" @click.self="modalReporteVisible = false">
      <div class="modal-card modal-card-lg" style="max-width: 820px;">
        <div class="modal-header">
          <h3 class="modal-title">
            Detalle de Arqueo &bull; Reporte #{{ reporteDetalle?.reporteId }}
          </h3>
          <button type="button" class="btn-close-modal" @click="modalReporteVisible = false">&times;</button>
        </div>

        <div class="modal-body">
          <div v-if="cargandoDetalle" class="empty-state" style="padding: 2rem 1rem;">
            <div class="spinner-small" style="width: 28px; height: 28px; margin: 0 auto 0.5rem; border: 3px solid #e2e8f0; border-top-color: var(--erp-primary); border-radius: 50%; animation: spin 0.8s linear infinite;"></div>
            <p class="cell-sub">Cargando reporte de arqueo...</p>
          </div>

          <div v-else-if="reporteDetalle" style="display: flex; flex-direction: column; gap: 1rem;">
            <!-- Resumen superior -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.75rem; background: var(--erp-bg-subtle, #f8fafc); border: 1px solid var(--erp-border-light); border-radius: var(--erp-radius-lg); padding: 0.85rem 1rem;">
              <div>
                <span class="cell-sub">Cajero / Usuario:</span>
                <div class="cell-bold">{{ reporteDetalle.nombreUsuario }}</div>
              </div>
              <div>
                <span class="cell-sub">Sucursal:</span>
                <div class="cell-bold">{{ reporteDetalle.codigoSucursal }}</div>
              </div>
              <div>
                <span class="cell-sub">Monto Inicial:</span>
                <strong class="font-mono" style="display: block;">{{ formatearMonto(reporteDetalle.montoBase) }}</strong>
              </div>
              <div>
                <span class="cell-sub">Monto Final Efectivo:</span>
                <strong class="font-mono" style="display: block; color: var(--erp-primary);">
                  {{ reporteDetalle.montoFinal !== null && reporteDetalle.montoFinal !== undefined ? formatearMonto(reporteDetalle.montoFinal) : 'N/A' }}
                </strong>
              </div>
              <div>
                <span class="cell-sub">Diferencia de Arqueo:</span>
                <strong
                  class="font-mono"
                  style="display: block;"
                  :class="Math.round(Number(reporteDetalle.diferenciaArqueo ?? 0) * 100) === 0 ? 'text-success' : 'text-danger'"
                >
                  {{ reporteDetalle.diferenciaArqueo !== null && reporteDetalle.diferenciaArqueo !== undefined ? `${Math.round(Number(reporteDetalle.diferenciaArqueo) * 100) > 0 ? '+' : ''}${formatearMonto(reporteDetalle.diferenciaArqueo)}` : 'N/A' }}
                </strong>
              </div>
              <div>
                <span class="cell-sub">Total Entradas:</span>
                <strong class="text-success font-mono" style="display: block;">{{ formatearMonto(reporteDetalle.montoEntradas) }}</strong>
              </div>
              <div>
                <span class="cell-sub">Total Salidas:</span>
                <strong class="text-danger font-mono" style="display: block;">{{ formatearMonto(reporteDetalle.montoSalidas) }}</strong>
              </div>
              <div>
                <span class="cell-sub">Utilidad / Saldo:</span>
                <strong class="text-primary font-mono" style="display: block;">{{ formatearMonto(reporteDetalle.utilidad) }}</strong>
              </div>
            </div>

            <!-- Tablas de partidas -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
              <div>
                <h4 style="font-size: 0.85rem; font-weight: 700; color: var(--erp-text-secondary); margin-bottom: 0.45rem;">Entradas Registradas</h4>
                <div class="table-container">
                  <div class="table-responsive">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Concepto</th>
                          <th style="text-align: right;">Monto</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-if="!reporteDetalle.entradas || !Array.isArray(reporteDetalle.entradas) || reporteDetalle.entradas.length === 0">
                          <td colspan="2" class="cell-sub text-center">Sin entradas</td>
                        </tr>
                        <tr v-for="(e, i) in reporteDetalle.entradas" :key="i">
                          <td>
                            <div class="cell-bold">{{ e.descripcion }}</div>
                            <span class="cell-sub">{{ e.descripcion_tipo }}</span>
                          </td>
                          <td style="text-align: right; font-weight: 700; font-family: var(--erp-font-mono);" class="text-success">
                            +{{ formatearMonto(e.monto) }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div>
                <h4 style="font-size: 0.85rem; font-weight: 700; color: var(--erp-text-secondary); margin-bottom: 0.45rem;">Salidas Registradas</h4>
                <div class="table-container">
                  <div class="table-responsive">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Concepto</th>
                          <th style="text-align: right;">Monto</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-if="!reporteDetalle.salidas || !Array.isArray(reporteDetalle.salidas) || reporteDetalle.salidas.length === 0">
                          <td colspan="2" class="cell-sub text-center">Sin salidas</td>
                        </tr>
                        <tr v-for="(s, i) in reporteDetalle.salidas" :key="i">
                          <td>
                            <div class="cell-bold">{{ s.descripcion }}</div>
                            <span class="cell-sub">{{ s.descripcion_tipo }}</span>
                          </td>
                          <td style="text-align: right; font-weight: 700; font-family: var(--erp-font-mono);" class="text-danger">
                            -{{ formatearMonto(s.monto) }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" @click="modalReporteVisible = false">Cerrar</button>
        </div>
      </div>
    </div>

    <!-- MODAL ASIGNAR / EDITAR MONTO INICIAL DE CAJA (OPCIÓN A) -->
    <div v-if="modalMontoInicialVisible && sesionParaMonto" class="modal-backdrop" @click.self="cerrarModalMontoInicial">
      <div class="modal-card modal-card-sm" style="max-width: 440px;">
        <div class="modal-header">
          <h3 class="modal-title">
            {{ sesionParaMonto.cajaHabilitada ? 'Editar Monto Inicial de Caja' : 'Asignar Monto Inicial de Caja' }}
          </h3>
          <button type="button" class="btn-close-modal" @click="cerrarModalMontoInicial">&times;</button>
        </div>

        <form @submit.prevent="guardarMontoInicial">
          <div class="modal-body" style="display: flex; flex-direction: column; gap: 0.85rem;">
            <p class="cell-sub" style="margin: 0; line-height: 1.45;">
              Cajero: <strong>{{ sesionParaMonto.nombreCompleto || sesionParaMonto.usuario }}</strong> (@{{ sesionParaMonto.usuario }}) &bull; Sucursal <strong>{{ sesionParaMonto.codigoSucursal || '-' }}</strong>
            </p>

            <div v-if="errorMontoInicial" class="alert alert-danger" style="margin: 0;">
              <span>{{ errorMontoInicial }}</span>
            </div>

            <div class="form-group mb-0">
              <label class="form-label">Monto Inicial en Efectivo (Bs.)</label>
              <input
                v-model.number="montoInicialInput"
                type="number"
                class="form-control"
                min="0"
                step="0.01"
                placeholder="0.00"
                required
              />
              <span class="cell-sub" style="display: block; margin-top: 0.25rem;">
                Se admite iniciar en Bs. 0.00. Podrá editarse mientras el cajero tenga 0 ventas en este turno.
              </span>
            </div>
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary"
              :disabled="guardandoMontoInicial"
              @click="cerrarModalMontoInicial"
            >
              Cancelar
            </button>
            <button
              type="submit"
              class="btn-primary"
              :disabled="guardandoMontoInicial"
            >
              {{ guardandoMontoInicial ? 'Guardando...' : 'Guardar Monto Inicial' }}
            </button>
          </div>
        </form>
      </div>
    </div>

  </div>
</template>
