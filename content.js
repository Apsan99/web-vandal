

(function () {
  // Don't inject twice if the script somehow runs again
  if (window.__webVandalInitialized) return;
  window.__webVandalInitialized = true;

  // ---- State ----
  let isVandalizing = false;    // drawing mode on/off
  let currentTool = 'spray';   // spray | marker | sticker
  let currentColor = '#FF3333';
  let brushSize = 20;
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let chaosApplied = false;

  // sticker list — just emojis for now
  const STICKERS = ['🔥', '💀', '⚡', '🤙', '🚨', '💣', '🎭', '👁️', '🤡', '🏴‍☠️'];
  let stickerIndex = 0; // cycles through stickers on each click

  // ---- Canvas Setup ----
  const canvas = document.createElement('canvas');
  canvas.id = '__web-vandal-canvas__';

  // max z-index so we're always on top of everything. modals, sticky headers, all of it.
  Object.assign(canvas.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '100vw',
    height: '100vh',
    zIndex: '2147483647',
    pointerEvents: 'none', // click-through by default
    imageRendering: 'pixelated',
  });

  document.documentElement.appendChild(canvas);

  const ctx = canvas.getContext('2d');

  // ---- Resize Handling ----
  // We need to save the drawing before resize then redraw it.
  // This is a bit hacky but it works.
  let savedImageData = null;

  function resizeCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Grab current drawing before we wipe it
    if (canvas.width > 0 && canvas.height > 0) {
      savedImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }

    canvas.width = w;
    canvas.height = h;

    // Restore the saved drawing after resize
    if (savedImageData) {
      ctx.putImageData(savedImageData, 0, 0);
    }
  }

  resizeCanvas();

  // Debounce resize so we're not thrashing the canvas on every pixel
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 150);
  });

  // ---- The "Chaos" Effect ----
  // Applies a CSS filter + subtle transform to the page body to make it feel "broken"
  function applyChaos() {
    if (chaosApplied) return;
    chaosApplied = true;

    const chaosStyles = [
      'blur(1.5px) grayscale(40%)',
      'blur(0px) grayscale(60%) hue-rotate(15deg)',
      'blur(1px) saturate(180%) contrast(110%)',
    ];
    const transforms = [
      'rotate(0.4deg)',
      'rotate(-0.3deg) scale(1.003)',
      'skewX(0.3deg)',
    ];

    const randomFilter = chaosStyles[Math.floor(Math.random() * chaosStyles.length)];
    const randomTransform = transforms[Math.floor(Math.random() * transforms.length)];

    // Only touch body, not our canvas
    document.body.style.transition = 'filter 0.6s ease, transform 0.6s ease';
    document.body.style.filter = randomFilter;
    document.body.style.transform = randomTransform;
    document.body.style.transformOrigin = 'center center';
  }

  function removeChaos() {
    chaosApplied = false;
    document.body.style.filter = '';
    document.body.style.transform = '';
    document.body.style.transition = 'filter 0.4s ease, transform 0.4s ease';
  }

  // ---- Spray Paint Tool ----
  // The real magic. Random particle distribution inside a circle.
  // More particles = denser coverage near center, sparser at edges. Feels real.
  function sprayPaint(x, y) {
    const density = 35; // number of dots per spray burst
    const radius = brushSize;

    ctx.save();
    ctx.fillStyle = currentColor;

    for (let i = 0; i < density; i++) {
      // Gaussian-ish distribution: pick a random angle and distance
      const angle = Math.random() * Math.PI * 2;
      // Squared random gives us more particles near center
      const dist = Math.pow(Math.random(), 0.6) * radius;

      const px = x + Math.cos(angle) * dist;
      const py = y + Math.sin(angle) * dist;

      // Vary opacity slightly for texture
      ctx.globalAlpha = Math.random() * 0.6 + 0.2;

      // Tiny dots — average 1.5px radius
      const dotSize = Math.random() * 1.5 + 0.5;
      ctx.beginPath();
      ctx.arc(px, py, dotSize, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ---- Marker Tool ----
  // Smooth continuous line. Works like a felt-tip pen.
  function markerDraw(x, y) {
    ctx.save();
    ctx.strokeStyle = currentColor;
    ctx.lineWidth = brushSize * 0.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.85;

    ctx.beginPath();
    // Mid-point smoothing between last pos and current
    const midX = (lastX + x) / 2;
    const midY = (lastY + y) / 2;
    ctx.moveTo(lastX, lastY);
    ctx.quadraticCurveTo(lastX, lastY, midX, midY);
    ctx.stroke();

    ctx.restore();
  }

  // ---- Sticker Tool ----
  // Places an emoji at the exact cursor position.
  // Cycles through the sticker array on each click.
  function placeSticker(x, y) {
    const sticker = STICKERS[stickerIndex % STICKERS.length];
    stickerIndex++;

    const fontSize = brushSize * 2.2;
    ctx.save();
    ctx.font = `${fontSize}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Slight random tilt — stickers shouldn't be perfectly upright
    const tiltAngle = (Math.random() - 0.5) * 0.5;
    ctx.translate(x, y);
    ctx.rotate(tiltAngle);
    ctx.globalAlpha = 0.95;
    ctx.fillText(sticker, 0, 0);

    ctx.restore();
  }

  // ---- Event Handlers ----

  function getPos(e) {
    // Works for both mouse and touch events
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  function handleStart(e) {
    if (!isVandalizing) return;
    e.preventDefault();
    e.stopPropagation();

    const { x, y } = getPos(e);
    isDrawing = true;
    lastX = x;
    lastY = y;

    applyChaos();

    if (currentTool === 'sticker') {
      placeSticker(x, y);
    } else if (currentTool === 'spray') {
      sprayPaint(x, y);
    } else if (currentTool === 'marker') {
      markerDraw(x, y);
    }
  }

  function handleMove(e) {
    if (!isVandalizing || !isDrawing) return;
    e.preventDefault();

    const { x, y } = getPos(e);

    if (currentTool === 'spray') {
      sprayPaint(x, y);
    } else if (currentTool === 'marker') {
      markerDraw(x, y);
      lastX = x;
      lastY = y;
    }
    // sticker only fires on click, not drag
  }

  function handleEnd(e) {
    if (!isDrawing) return;
    isDrawing = false;
    const { x, y } = getPos(e);
    lastX = x;
    lastY = y;
  }

  canvas.addEventListener('mousedown', handleStart, { passive: false });
  canvas.addEventListener('mousemove', handleMove, { passive: false });
  canvas.addEventListener('mouseup', handleEnd);
  canvas.addEventListener('mouseleave', handleEnd);
  canvas.addEventListener('touchstart', handleStart, { passive: false });
  canvas.addEventListener('touchmove', handleMove, { passive: false });
  canvas.addEventListener('touchend', handleEnd);

  // ---- ALT Key Toggle ----
  // Hold ALT to enter vandalize mode without opening the popup.
  // fix this later maybe? feels good enough for now
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Alt') {
      e.preventDefault();
      setVandalizing(true);
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.key === 'Alt') {
      setVandalizing(false);
    }
  });

  // ---- Activation Logic ----
  function setVandalizing(state) {
    isVandalizing = state;
    canvas.style.pointerEvents = state ? 'auto' : 'none';
    canvas.style.cursor = state ? getCursorForTool() : 'default';
  }

  function getCursorForTool() {
    if (currentTool === 'spray') return 'crosshair';
    if (currentTool === 'marker') return 'crosshair';
    if (currentTool === 'sticker') return 'copy';
    return 'crosshair';
  }

  // ---- Reset ----
  function resetCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    savedImageData = null;
    removeChaos();
    stickerIndex = 0;
  }

  // ---- Message Bridge ----
  // The popup talks to us via chrome.tabs.sendMessage
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    switch (msg.action) {
      case 'startVandalizing':
        setVandalizing(true);
        sendResponse({ ok: true });
        break;

      case 'stopVandalizing':
        setVandalizing(false);
        sendResponse({ ok: true });
        break;

      case 'setTool':
        currentTool = msg.tool;
        if (isVandalizing) {
          canvas.style.cursor = getCursorForTool();
        }
        sendResponse({ ok: true });
        break;

      case 'setColor':
        currentColor = msg.color;
        sendResponse({ ok: true });
        break;

      case 'setBrushSize':
        brushSize = msg.size;
        sendResponse({ ok: true });
        break;

      case 'reset':
        resetCanvas();
        setVandalizing(false);
        sendResponse({ ok: true });
        break;

      case 'getState':
        // Popup asks for current state on open
        sendResponse({ isVandalizing, currentTool, currentColor, brushSize });
        break;

      default:
        sendResponse({ ok: false, error: 'unknown action' });
    }

    return true; // keep message channel open for async responses
  });

})();