import { $, state } from './state.js';
import { syncLaneWidthControl } from './lane_width.js';
import { normalizeMaxPeakAsymmetry, normalizeShoulderSensitivity, shoulderSensitivityLabel,
  syncAsymmetryVisibility, syncShoulderControl } from './shoulder.js';
import { saveUndoSnapshot } from './storage.js';

export function setStatus(message, kind = 'info') {
  state.status = { message, kind };
  const area = $('status-area'); if (!area) return;
  area.textContent = message; area.dataset.kind = kind;
}

export function setupTabs({ onProfile, onTable, onImage }) {
  document.querySelectorAll('.tab-btn').forEach(button => button.addEventListener('click', () => {
    const tab = button.dataset.tab; state.activeTab = tab;
    document.querySelectorAll('.tab-btn').forEach(item => item.classList.toggle('active', item === button));
    document.querySelectorAll('.tab-content').forEach(item => item.classList.toggle('hidden', item.id !== `tab-${tab}`));
    document.querySelectorAll('.toolbar-content').forEach(item => item.classList.toggle('hidden', item.id !== `toolbar-${tab}`));
    if (tab === 'profile') onProfile?.(); else if (tab === 'table') onTable?.(); else onImage?.();
  }));
}

export function setupToolSelection() {
  document.querySelectorAll('.tool-item[data-tool]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.tool-item[data-tool]').forEach(item => item.classList.toggle('active', item === button)); state.activeTool = button.dataset.tool;
  }));
}

export function setupProfileMenus({ onClear, onResetIntegration, onExportLane, onExportAll }) {
  $('btn-edit-peaks')?.addEventListener('click', () => { $('menu-view')?.classList.add('hidden'); $('menu-edit')?.classList.toggle('hidden'); });
  $('btn-reset-view')?.addEventListener('click', () => { $('menu-edit')?.classList.add('hidden'); $('menu-view')?.classList.toggle('hidden'); });
  document.querySelectorAll('.sub-item[data-pmode]').forEach(button => button.addEventListener('click', event => {
    const mode = button.dataset.pmode;
    if (mode === 'nav-1to1') { state.chartView = { zoom: 1, offset: 0 }; }
    else state.transient.profileTool = mode;
    document.querySelectorAll('.sub-item[data-pmode]').forEach(item => item.classList.toggle('active', item.dataset.pmode === state.transient.profileTool));
    button.parentElement.classList.add('hidden'); event.stopPropagation();
  }));
  $('btn-clear-peaks')?.addEventListener('click', onClear);
  $('btn-reset-integ')?.addEventListener('click', onResetIntegration);
  $('btn-export-lane')?.addEventListener('click', onExportLane);
  $('btn-full-report')?.addEventListener('click', onExportAll);
}

export function setupAnalysisControls(onChanged) {
  document.querySelectorAll('.mode-btn').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(item => item.classList.toggle('active', item === button)); state.polarityMode = button.dataset.mode; onChanged(true);
  }));
  const controls = [
    ['peak-sens', 'peakProminence'], ['peak-res', 'peakDistance'], ['peak-width', 'peakThreshold'],
  ];
  controls.forEach(([id, property]) => {
    const input = $(id);
    if (!input) return;
    bindBoundedNumberInput(input, value => {
      if (state[property] === value) return;
      state[property] = value;
      onChanged(true);
    });
  });
  $('btn-restore-defaults')?.addEventListener('click', () => {
    saveUndoSnapshot();
    state.peakProminence = 40; state.peakDistance = 8; state.peakThreshold = 50;
    state.shoulderSensitivity = 0; state.defaultAsymmetry = true; state.maxPeakAsymmetry = 1; state.fitOverrides = {};
    syncControls(); onChanged(true);
  });
  document.querySelectorAll('.mode-item').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.mode-item').forEach(item => item.classList.toggle('active', item === button)); state.integrationMethod = button.dataset.imode; onChanged(false, 'table');
  }));
}

/** Keep a numeric draft untouched until it is complete; commit bounds on blur. */
export function bindBoundedNumberInput(input, onCommit) {
  const minimum = Number(input.min);
  const maximum = Number(input.max);
  input.addEventListener('input', () => {
    const draft = input.value.trim();
    if (!draft) return;
    const value = Number(draft);
    if (Number.isFinite(value) && value >= minimum && value <= maximum) onCommit(value);
  });
  input.addEventListener('blur', () => {
    const draft = input.value.trim();
    const parsed = draft ? Number(draft) : minimum;
    const value = Number.isFinite(parsed) ? Math.max(minimum, Math.min(maximum, parsed)) : minimum;
    input.value = String(value);
    onCommit(value);
  });
}

export function setupSettings(onChanged, onLaneWidthInput, onLaneWidthCommit, onShoulderCommit, onAsymmetryCommit) {
  $('btn-settings')?.addEventListener('click', () => $('settings-sheet')?.classList.remove('hidden'));
  $('btn-close-settings')?.addEventListener('click', () => $('settings-sheet')?.classList.add('hidden'));
  $('lane-width')?.addEventListener('input', event => onLaneWidthInput?.(event.target.value));
  $('lane-width')?.addEventListener('change', event => onLaneWidthCommit?.(event.target.value));
  $('shoulder-sensitivity')?.addEventListener('input', event => {
    const label = $('shoulder-sensitivity-val');
    if (label) label.textContent = shoulderSensitivityLabel(event.target.value);
    syncAsymmetryVisibility(event.target.value, $('default-asymmetry')?.checked !== false);
  });
  $('shoulder-sensitivity')?.addEventListener('change', event => onShoulderCommit?.(normalizeShoulderSensitivity(event.target.value)));
  $('default-asymmetry')?.addEventListener('change', event => onAsymmetryCommit?.('default', event.target.checked));
  $('max-peak-asymmetry')?.addEventListener('input', event => {
    const label = $('max-peak-asymmetry-val');
    if (label) label.textContent = normalizeMaxPeakAsymmetry(event.target.value).toFixed(1);
  });
  $('max-peak-asymmetry')?.addEventListener('change', event => onAsymmetryCommit?.('maximum', normalizeMaxPeakAsymmetry(event.target.value)));
  $('btn-invert-colors')?.addEventListener('click', () => { state.invertColors = !state.invertColors; syncControls(); onChanged(false, 'render'); onChanged(true); });
  document.querySelectorAll('.wl-preset-btn').forEach(button => button.addEventListener('click', () => {
    const value = button.dataset.wl; state.wavelengthPreset = value; state.targetWavelength = value === 'full' ? null : Number(value); syncControls(); onChanged(false, 'render'); onChanged(true);
  }));
  $('wl-custom')?.addEventListener('blur', event => {
    const draft = event.target.value.trim();
    const parsed = draft ? Number(draft) : 380;
    const value = Math.floor(Math.max(380, Math.min(750, Number.isFinite(parsed) ? parsed : 380)) + 0.5);
    event.target.value = String(value);
    if (state.wavelengthPreset === 'custom' && state.targetWavelength === value) return;
    state.wavelengthPreset = 'custom'; state.targetWavelength = value; syncControls(); onChanged(false, 'render'); onChanged(true);
  });
  const changeWindow = (event, fromNumber = false) => {
    const draft = String(event.target.value).trim();
    const parsed = draft ? Number(draft) : 0;
    const value = Math.floor(Math.max(0, Math.min(50, Number.isFinite(parsed) ? parsed : 0)) + 0.5);
    if (fromNumber) event.target.value = String(value);
    if (state.wavelengthBandwidth === value) return;
    state.wavelengthBandwidth = value;
    syncControls(); onChanged(false, 'render'); onChanged(true);
  };
  $('wl-bandwidth-number')?.addEventListener('blur', event => changeWindow(event, true));
  $('wl-bandwidth-slider')?.addEventListener('input', event => changeWindow(event));
}

export function syncControls() {
  const values = { 'peak-sens': state.peakProminence, 'peak-res': state.peakDistance, 'peak-width': state.peakThreshold, 'wl-custom': state.targetWavelength ?? 540, 'wl-bandwidth-number': state.wavelengthBandwidth, 'wl-bandwidth-slider': state.wavelengthBandwidth };
  Object.entries(values).forEach(([id, value]) => {
    const input = $(id);
    if (input && document.activeElement !== input) input.value = value;
  });
  document.querySelectorAll('.mode-btn').forEach(button => button.classList.toggle('active', button.dataset.mode === state.polarityMode));
  document.querySelectorAll('.mode-item').forEach(button => button.classList.toggle('active', button.dataset.imode === state.integrationMethod));
  document.querySelectorAll('.wl-preset-btn').forEach(button => button.classList.toggle('active', button.dataset.wl === state.wavelengthPreset));
  $('btn-invert-colors')?.classList.toggle('active', state.invertColors);
  syncShoulderControl(state);
  syncLaneWidthControl(state);
}

export function setBusy(action, busy) {
  const area = $('status-area'); if (!area) return;
  if (busy) setStatus(action === 'crop' ? 'Cropping image…' : 'Generating profiles…', 'busy');
}
