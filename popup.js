

document.addEventListener('DOMContentLoaded', () => {


  let isActive = false;
  let currentTool = 'spray';
  let currentColor = '#FF3333';
  let brushSize = 20;

  
  async function msg(payload) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) return null;
      
      return await chrome.tabs.sendMessage(tab.id, payload).catch(() => null);
    } catch (e) {
      return null;
    }
  }

  
  const btnToggle   = document.getElementById('btn-toggle');
  const toggleIcon  = document.getElementById('toggle-icon');
  const toggleLabel = document.getElementById('toggle-label');
  const btnReset    = document.getElementById('btn-reset');
  const sizeSlider  = document.getElementById('size-slider');
  const sizeDisplay = document.getElementById('size-display');
  const colorPicker = document.getElementById('color-picker');
  const chaosState  = document.getElementById('chaos-state');

  
  function syncUI() {
    if (isActive) {
      btnToggle.classList.add('is-on');
      toggleIcon.textContent  = '';
      toggleLabel.textContent = 'STOP VANDALIZING';
      chaosState.textContent  = 'ON ';
    } else {
      btnToggle.classList.remove('is-on');
      toggleIcon.textContent  = '';
      toggleLabel.textContent = 'START VANDALIZING';
      chaosState.textContent  = 'OFF';
    }

    document.querySelectorAll('.tool-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tool === currentTool);
    });

    document.querySelectorAll('.swatch[data-color]').forEach(s => {
      s.classList.toggle('active', s.dataset.color === currentColor);
    });

    sizeSlider.value       = brushSize;
    sizeDisplay.textContent = brushSize;
  }

  // ---- init: pull state from the page when popup opens ----
  (async () => {
    const state = await msg({ action: 'getState' });
    if (state) {
      isActive     = state.isVandalizing;
      currentTool  = state.currentTool;
      currentColor = state.currentColor;
      brushSize    = state.brushSize;
    }
    syncUI();
  })();

  // ---- TOGGLE ----
  btnToggle.addEventListener('click', async () => {
    isActive = !isActive;
    await msg({ action: isActive ? 'startVandalizing' : 'stopVandalizing' });
    syncUI();
    // close popup so user can see the page
    if (isActive) window.close();
  });

  // ---- TOOL BUTTONS ----
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      currentTool = btn.dataset.tool;
      await msg({ action: 'setTool', tool: currentTool });
      syncUI();
    });
  });

  // ---- COLOR SWATCHES ----
  document.querySelectorAll('.swatch[data-color]').forEach(swatch => {
    swatch.addEventListener('click', async () => {
      currentColor = swatch.dataset.color;
      colorPicker.value = currentColor;
      // deselect custom swatch
      document.querySelector('.swatch-custom').classList.remove('active');
      await msg({ action: 'setColor', color: currentColor });
      syncUI();
    });
  });

  // custom color picker
  colorPicker.addEventListener('input', async () => {
    currentColor = colorPicker.value;
    document.querySelectorAll('.swatch[data-color]').forEach(s => s.classList.remove('active'));
    document.querySelector('.swatch-custom').classList.add('active');
    await msg({ action: 'setColor', color: currentColor });
  });

  // ---- SIZE SLIDER ----
  sizeSlider.addEventListener('input', async () => {
    brushSize = parseInt(sizeSlider.value, 10);
    sizeDisplay.textContent = brushSize;
    await msg({ action: 'setBrushSize', size: brushSize });
  });

  // ---- RESET ----
  btnReset.addEventListener('click', async () => {
    isActive = false;
    await msg({ action: 'reset' });
    syncUI();
    btnReset.textContent = ' CLEARED!';
    setTimeout(() => { btnReset.textContent = ' RESET PAGE'; }, 1400);
  });

});

