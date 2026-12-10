/* ============================================================
   Halfframe — comparison canvas
   No dependencies. Everything runs in the browser.
   ============================================================ */

(() => {
  "use strict";

  /* ------------------------------------------------------------
     Constants & state
     ------------------------------------------------------------ */

  const RATIOS = {
    "16:9": 16 / 9,
    "3:2": 3 / 2,
    "4:3": 4 / 3,
    "1:1": 1,
    "4:5": 4 / 5,
    "9:16": 9 / 16,
  };

  const FONTS = {
    serif: '"Instrument Serif", "Noto Serif CJK SC", "Songti SC", "STSong", serif',
    sans: '"Space Grotesk", "Sarasa Gothic SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    mono: '"IBM Plex Mono", "Sarasa Mono SC", "Noto Sans Mono CJK SC", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  };

  const BASE_LABEL_STYLE = {
    font: "serif",
    size: 52,
    weight: 400,
    color: "#f4f1e8",
    align: "left",
    bg: false,
    bgColor: "#0c0f0b",
    bgOpacity: 55,
    shadow: true,
  };

  const DEFAULT_LABELS = {
    A: {
      visible: true,
      kicker: "A / NATURAL",
      title: "Manhattan\nNoon",
      subtitle: "午后的第五大道 · 冷调",
      ...BASE_LABEL_STYLE,
      anchor: "tl",
    },
    B: {
      visible: true,
      kicker: "B / CINEMA",
      title: "Manhattan\nNoon",
      subtitle: "午后的第五大道 · 暖调",
      ...BASE_LABEL_STYLE,
      anchor: "br",
    },
  };

  const DEMO_IMAGES = {
    A: { src: "assets/demo-a.jpg", name: "demo-a.jpg", isDemo: true },
    B: { src: "assets/demo-b.jpg", name: "demo-b.jpg", isDemo: true },
  };

  const SAFE_GAP_PX = 34;
  const MIN_SPLIT_PERCENT = 5;
  const MAX_SPLIT_PERCENT = 18;
  const OVERLAY_DPR_CAP = 2;
  const EXPORT_PREVIEW_EDGE = 1000;

  const exportOptions = {
    longEdge: 2560,
    format: "image/png",
    quality: 92,
    includeHandle: true,
  };

  const state = {
    orientation: "vertical",
    split: 50,
    ratioKey: "16:9",
    stageW: 0,
    stageH: 0,
    minPct: MIN_SPLIT_PERCENT,
    activeTextSide: "A",
    labels: createDefaultLabels(),
    images: {
      A: createEmptyImage("A"),
      B: createEmptyImage("B"),
    },
    dividerHover: false,
    dividerFocus: false,
    isDragging: false,
  };

  const loadTokens = { A: 0, B: 0 };
  let pendingUploadSide = "A";
  let overlayRaf = 0;
  let layoutRaf = 0;
  let dragDepth = 0;
  let splitDrag = null;
  let isExporting = false;
  let toastSequence = 0;

  const els = {};

  /* ------------------------------------------------------------
     Boot
     ------------------------------------------------------------ */

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  function init() {
    cacheElements();
    bindEvents();
    observeSize();
    resetToDemo({ silent: true, initial: true });
    updateExportControls();

    document.fonts.ready.then(() => {
      scheduleOverlay();
      if (els.exportDialog.open) renderExportPreview();
    });

    requestAnimationFrame(() => {
      layoutStage();
      setTimeout(layoutStage, 80);
    });
  }

  function cacheElements() {
    els.stageFrame = byId("stageFrame");
    els.stage = byId("stage");
    els.captionLayer = byId("captionLayer");
    els.dividerHit = byId("dividerHit");
    els.splitRange = byId("splitRange");
    els.splitValue = byId("splitValue");
    els.sideAShare = byId("sideAShare");
    els.sideBShare = byId("sideBShare");
    els.splitReadout = byId("splitReadout");
    els.ratioSelect = byId("ratioSelect");
    els.fileInput = byId("fileInput");
    els.exportDialog = byId("exportDialog");
    els.exportPreview = byId("exportPreview");
    els.previewFormatTag = byId("previewFormatTag");
    els.exportDims = byId("exportDims");
    els.exportQuality = byId("exportQuality");
    els.exportQualityValue = byId("exportQualityValue");
    els.qualityOption = byId("qualityOption");
    els.includeHandle = byId("includeHandle");
    els.downloadBtn = byId("downloadBtn");
    els.downloadLabel = document.querySelector(".download-label");
    els.downloadMeta = byId("downloadMeta");
    els.toastStack = byId("toastStack");
    els.inspectorScroll = byId("inspectorScroll");
    els.footRatio = document.querySelector(".foot-meta b");

    els.photo = {
      A: byId("photoA"),
      B: byId("photoB"),
    };

    els.side = {
      A: byId("sideA"),
      B: byId("sideB"),
    };

    els.thumb = {
      A: byId("thumbA"),
      B: byId("thumbB"),
    };

    els.fileName = {
      A: byId("fileNameA"),
      B: byId("fileNameB"),
    };

    els.fileSize = {
      A: byId("fileSizeA"),
      B: byId("fileSizeB"),
    };

    els.slotLabel = {
      A: byId("slotLabelA"),
      B: byId("slotLabelB"),
    };

    els.textSideLabel = {
      A: byId("textSideLabelA"),
      B: byId("textSideLabelB"),
    };

    els.textThumb = {
      A: byId("textThumbA"),
      B: byId("textThumbB"),
    };

    els.zoom = {
      A: byId("zoomA"),
      B: byId("zoomB"),
    };

    els.zoomValue = {
      A: byId("zoomAValue"),
      B: byId("zoomBValue"),
    };

    els.panX = {
      A: byId("offsetXA"),
      B: byId("offsetXB"),
    };

    els.panXValue = {
      A: byId("offsetXAValue"),
      B: byId("offsetXBValue"),
    };

    els.panY = {
      A: byId("offsetYA"),
      B: byId("offsetYB"),
    };

    els.panYValue = {
      A: byId("offsetYAValue"),
      B: byId("offsetYBValue"),
    };

    els.orientationButtons = Array.from(document.querySelectorAll("[data-orientation]"));
    els.tabs = Array.from(document.querySelectorAll("[data-tab]"));
    els.tabPanels = {
      image: byId("panelImage"),
      text: byId("panelText"),
    };
    els.sideOptions = Array.from(document.querySelectorAll("[data-text-side]"));
    els.uploadButtons = Array.from(document.querySelectorAll("[data-upload]"));
    els.adjustInputs = Array.from(document.querySelectorAll("[data-adjust]"));
    els.resetSideButtons = Array.from(document.querySelectorAll("[data-reset-side]"));
    els.fontButtons = Array.from(document.querySelectorAll("[data-font]"));
    els.weightButtons = Array.from(document.querySelectorAll("[data-weight]"));
    els.alignButtons = Array.from(document.querySelectorAll("[data-align]"));
    els.anchorButtons = Array.from(document.querySelectorAll("[data-anchor]"));
    els.swatches = Array.from(document.querySelectorAll("[data-color]"));
    els.sizeOptions = Array.from(document.querySelectorAll("[data-size]"));
    els.formatOptions = Array.from(document.querySelectorAll("[data-format]"));

    els.labelEditor = {
      visible: byId("labelVisible"),
      kicker: byId("labelKicker"),
      title: byId("labelTitle"),
      subtitle: byId("labelSubtitle"),
      size: byId("labelSize"),
      sizeValue: byId("labelSizeValue"),
      color: byId("labelColor"),
      colorHex: byId("labelColorHex"),
      bg: byId("labelBg"),
      bgColor: byId("labelBgColor"),
      bgOpacity: byId("labelBgOpacity"),
      bgOpacityValue: byId("labelBgOpacityValue"),
      bgOptions: byId("bgOptions"),
      shadow: byId("labelShadow"),
    };

    els.captionCtx = els.captionLayer.getContext("2d");
  }

  /* ------------------------------------------------------------
     Default state helpers
     ------------------------------------------------------------ */

  function createDefaultLabels() {
    return {
      A: { ...DEFAULT_LABELS.A },
      B: { ...DEFAULT_LABELS.B },
    };
  }

  function createEmptyImage(side) {
    const demo = DEMO_IMAGES[side];
    return {
      src: demo.src,
      name: demo.name,
      isDemo: true,
      size: 0,
      naturalW: 1,
      naturalH: 1,
      loaded: false,
      objectUrl: null,
      zoom: 1,
      panX: 0,
      panY: 0,
    };
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function setPressed(buttons, activeValue, attr) {
    buttons.forEach((button) => {
      const isActive = button.dataset[attr] === String(activeValue);
      button.classList.toggle("is-active", isActive);
      if (button.hasAttribute("aria-pressed")) {
        button.setAttribute("aria-pressed", String(isActive));
      }
    });
  }

  function setPressedByValue(buttons, activeValue) {
    buttons.forEach((button) => {
      const isActive = button.dataset.font === activeValue
        || button.dataset.weight === String(activeValue)
        || button.dataset.align === activeValue;
      button.classList.toggle("is-active", isActive);
      if (button.hasAttribute("aria-pressed")) {
        button.setAttribute("aria-pressed", String(isActive));
      }
    });
  }

  /* ------------------------------------------------------------
     Event wiring
     ------------------------------------------------------------ */

  function bindEvents() {
    byId("openExport").addEventListener("click", openExportDialog);
    byId("openExportSide").addEventListener("click", openExportDialog);
    byId("closeExport").addEventListener("click", closeExportDialog);
    byId("loadDemoTop").addEventListener("click", requestDemoReset);
    byId("loadDemoSide").addEventListener("click", requestDemoReset);

    els.exportDialog.addEventListener("click", (event) => {
      if (event.target === els.exportDialog) closeExportDialog();
    });
    els.exportDialog.addEventListener("close", () => {
      document.body.classList.remove("dialog-open");
    });

    els.ratioSelect.addEventListener("change", () => {
      if (!(els.ratioSelect.value in RATIOS)) return;
      state.ratioKey = els.ratioSelect.value;
      updateFootRatio();
      layoutStage();
    });

    els.orientationButtons.forEach((button) => {
      button.addEventListener("click", () => {
        setOrientation(button.dataset.orientation);
      });
    });

    byId("swapBtn").addEventListener("click", swapSides);
    byId("centerSplit").addEventListener("click", () => {
      setSplit(50);
      els.dividerHit.focus({ preventScroll: true });
    });

    els.splitRange.addEventListener("input", () => {
      setSplit(parseFloat(els.splitRange.value));
    });

    els.tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => switchTab(tab.dataset.tab));
      tab.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const next = els.tabs[(index + direction + els.tabs.length) % els.tabs.length];
        switchTab(next.dataset.tab);
        next.focus();
      });
    });

    els.uploadButtons.forEach((button) => {
      button.addEventListener("click", () => {
        pendingUploadSide = button.dataset.upload;
        els.fileInput.value = "";
        els.fileInput.click();
      });
    });

    els.fileInput.addEventListener("change", () => {
      const file = els.fileInput.files && els.fileInput.files[0];
      if (file) {
        loadFileToSide(pendingUploadSide, file);
      }
      els.fileInput.value = "";
    });

    els.adjustInputs.forEach((input) => {
      input.addEventListener("input", () => {
        const side = input.dataset.side;
        const adjust = input.dataset.adjust;
        const value = parseFloat(input.value);
        const image = state.images[side];
        if (adjust === "zoom") image.zoom = value;
        if (adjust === "x") image.panX = value;
        if (adjust === "y") image.panY = value;
        updateAdjustmentValues(side);
        paintRange(input);
        updateImageGeometry();
      });
    });

    els.resetSideButtons.forEach((button) => {
      button.addEventListener("click", () => {
        resetSideAdjustments(button.dataset.resetSide);
      });
    });

    els.sideOptions.forEach((button) => {
      button.addEventListener("click", () => {
        setActiveTextSide(button.dataset.textSide);
      });
    });

    bindLabelField("labelVisible", "visible", "checked", true);
    bindLabelField("labelKicker", "kicker", "value");
    bindLabelField("labelTitle", "title", "value");
    bindLabelField("labelSubtitle", "subtitle", "value");
    bindLabelField("labelSize", "size", "value", false, () => {
      const value = parseFloat(els.labelEditor.size.value);
      const label = activeLabel();
      label.size = value;
      els.labelEditor.sizeValue.textContent = String(Math.round(value));
      paintRange(els.labelEditor.size);
      scheduleOverlay();
    });

    els.labelEditor.color.addEventListener("input", () => {
      activeLabel().color = els.labelEditor.color.value;
      syncColorUI();
      scheduleOverlay();
    });

    els.swatches.forEach((swatch) => {
      swatch.addEventListener("click", () => {
        activeLabel().color = swatch.dataset.color;
        syncColorUI();
        scheduleOverlay();
      });
    });

    els.fontButtons.forEach((button) => {
      button.addEventListener("click", () => {
        activeLabel().font = button.dataset.font;
        syncStyleUI();
        scheduleOverlay();
      });
    });

    els.weightButtons.forEach((button) => {
      button.addEventListener("click", () => {
        activeLabel().weight = parseInt(button.dataset.weight, 10);
        syncStyleUI();
        scheduleOverlay();
      });
    });

    els.alignButtons.forEach((button) => {
      button.addEventListener("click", () => {
        activeLabel().align = button.dataset.align;
        syncStyleUI();
        scheduleOverlay();
      });
    });

    els.anchorButtons.forEach((button) => {
      button.addEventListener("click", () => {
        activeLabel().anchor = button.dataset.anchor;
        syncStyleUI();
        scheduleOverlay();
      });
    });

    els.labelEditor.bg.addEventListener("change", () => {
      activeLabel().bg = els.labelEditor.bg.checked;
      syncBackgroundUI();
      scheduleOverlay();
    });

    els.labelEditor.bgColor.addEventListener("input", () => {
      activeLabel().bgColor = els.labelEditor.bgColor.value;
      syncBackgroundUI();
      scheduleOverlay();
    });

    els.labelEditor.bgOpacity.addEventListener("input", () => {
      activeLabel().bgOpacity = parseInt(els.labelEditor.bgOpacity.value, 10);
      syncBackgroundUI();
      paintRange(els.labelEditor.bgOpacity);
      scheduleOverlay();
    });

    els.labelEditor.shadow.addEventListener("change", () => {
      activeLabel().shadow = els.labelEditor.shadow.checked;
      scheduleOverlay();
    });

    byId("resetLabelStyle").addEventListener("click", resetActiveLabelStyle);

    els.dividerHit.addEventListener("pointerdown", startSplitDrag);
    els.dividerHit.addEventListener("pointerenter", () => {
      state.dividerHover = true;
      scheduleOverlay();
    });
    els.dividerHit.addEventListener("pointerleave", () => {
      state.dividerHover = false;
      scheduleOverlay();
    });
    els.dividerHit.addEventListener("dblclick", () => {
      setSplit(50);
      scheduleGuidesPulse();
    });
    els.dividerHit.addEventListener("keydown", handleDividerKeydown);
    els.dividerHit.addEventListener("focus", () => {
      state.dividerFocus = true;
      els.stage.classList.add("is-divider-focused");
      scheduleOverlay();
    });
    els.dividerHit.addEventListener("blur", () => {
      state.dividerFocus = false;
      els.stage.classList.remove("is-divider-focused");
      scheduleOverlay();
    });

    bindStageDropEvents();
    bindExportEvents();

    window.addEventListener("resize", scheduleLayout);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && els.exportDialog.open) {
        closeExportDialog();
      }
    });

    document.fonts.ready.then(() => scheduleOverlay());
  }

  function bindLabelField(elementId, labelKey, property, isCheckbox = false) {
    const element = byId(elementId);
    const eventName = isCheckbox ? "change" : "input";
    element.addEventListener(eventName, () => {
      const label = activeLabel();
      label[labelKey] = isCheckbox ? element.checked : element.value;
      scheduleOverlay();
    });
  }

  function bindExportEvents() {
    els.sizeOptions.forEach((button) => {
      button.addEventListener("click", () => {
        exportOptions.longEdge = parseInt(button.dataset.size, 10);
        updateExportControls();
      });
    });

    els.formatOptions.forEach((button) => {
      button.addEventListener("click", () => {
        exportOptions.format = button.dataset.format;
        updateExportControls();
      });
    });

    els.exportQuality.addEventListener("input", () => {
      exportOptions.quality = parseInt(els.exportQuality.value, 10);
      updateExportQualityUI();
    });

    els.includeHandle.addEventListener("change", () => {
      exportOptions.includeHandle = els.includeHandle.checked;
      renderExportPreview();
    });

    els.downloadBtn.addEventListener("click", downloadFinalImage);
  }

  function observeSize() {
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => scheduleLayout());
      observer.observe(els.stageFrame);
      observer.observe(document.documentElement);
    }
    window.addEventListener("load", layoutStage);
  }

  function scheduleLayout() {
    if (layoutRaf) return;
    layoutRaf = requestAnimationFrame(() => {
      layoutRaf = 0;
      layoutStage();
    });
  }

  /* ------------------------------------------------------------
     Stage layout
     ------------------------------------------------------------ */

  function layoutStage() {
    const frameRect = els.stageFrame.getBoundingClientRect();
    const availableW = frameRect.width;
    const availableH = frameRect.height;
    if (availableW < 2 || availableH < 2) {
      scheduleOverlay();
      return;
    }

    const ratio = RATIOS[state.ratioKey];
    let width = availableW;
    let height = width / ratio;

    if (height > availableH) {
      height = availableH;
      width = height * ratio;
    }

    width = Math.max(2, width);
    height = Math.max(2, height);

    els.stage.style.width = `${width}px`;
    els.stage.style.height = `${height}px`;

    state.stageW = els.stage.clientWidth;
    state.stageH = els.stage.clientHeight;

    updateSplitBounds();
    state.split = clampSplit(state.split);
    syncSplitUI();
    updateImageGeometry();
    resizeCaptionLayer();
    scheduleOverlay();
  }

  function updateSplitBounds() {
    const currentDimension = state.orientation === "vertical" ? state.stageW : state.stageH;
    if (!currentDimension) {
      state.minPct = MIN_SPLIT_PERCENT;
    } else {
      const pixelsPct = (SAFE_GAP_PX / currentDimension) * 100;
      state.minPct = Math.max(
        MIN_SPLIT_PERCENT,
        Math.min(MAX_SPLIT_PERCENT, pixelsPct)
      );
    }

    const min = state.minPct.toFixed(2);
    const max = (100 - state.minPct).toFixed(2);

    if (els.splitRange.min !== min) els.splitRange.min = min;
    if (els.splitRange.max !== max) els.splitRange.max = max;
    els.stage.style.setProperty("--min-pct", `${state.minPct}%`);
    els.dividerHit.setAttribute("aria-valuemin", min);
    els.dividerHit.setAttribute("aria-valuemax", max);
    paintRange(els.splitRange);
  }

  function clampSplit(value) {
    const min = state.minPct;
    const max = 100 - min;
    return Math.min(max, Math.max(min, value));
  }

  function setSplit(value) {
    if (!Number.isFinite(value)) return;
    state.split = clampSplit(value);
    syncSplitUI();
  }

  function syncSplitUI() {
    const p = state.split;
    const inverse = 100 - p;

    if (state.orientation === "vertical") {
      els.side.A.style.clipPath = `inset(0 ${inverse.toFixed(4)}% 0 0)`;
      els.side.B.style.clipPath = `inset(0 0 0 ${p.toFixed(4)}%)`;
      els.dividerHit.style.left = `${p.toFixed(4)}%`;
      els.dividerHit.style.top = "0";
    } else {
      els.side.A.style.clipPath = `inset(0 0 ${inverse.toFixed(4)}% 0)`;
      els.side.B.style.clipPath = `inset(${p.toFixed(4)}% 0 0 0)`;
      els.dividerHit.style.left = "0";
      els.dividerHit.style.top = `${p.toFixed(4)}%`;
    }

    const pLabel = formatPercent(p);
    const inverseLabel = formatPercent(inverse);

    els.splitValue.textContent = pLabel;
    els.sideAShare.textContent = pLabel;
    els.sideBShare.textContent = inverseLabel;
    els.splitReadout.innerHTML = `A ${pLabel} <span>:</span> ${inverseLabel} B`;

    if (document.activeElement !== els.splitRange) {
      els.splitRange.value = p.toFixed(2);
    }
    paintRange(els.splitRange);

    els.dividerHit.setAttribute("aria-valuenow", p.toFixed(1));
    els.dividerHit.setAttribute(
      "aria-valuetext",
      `A 侧 ${pLabel}，B 侧 ${inverseLabel}`
    );

    scheduleOverlay();
  }

  function setOrientation(orientation) {
    if (orientation !== "vertical" && orientation !== "horizontal") return;
    if (state.orientation === orientation) return;

    state.orientation = orientation;
    els.stage.dataset.orientation = orientation;
    els.orientationButtons.forEach((button) => {
      const active = button.dataset.orientation === orientation;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    els.dividerHit.setAttribute("aria-orientation", orientation);
    els.dividerHit.setAttribute(
      "aria-label",
      orientation === "vertical" ? "左右对照分界线" : "上下对照分界线"
    );

    updateSideLabels();
    updateSplitBounds();
    state.split = clampSplit(state.split);
    syncSplitUI();
    scheduleOverlay();
  }

  function updateSideLabels() {
    const vertical = state.orientation === "vertical";
    els.slotLabel.A.textContent = vertical ? "左图 · A" : "上图 · A";
    els.slotLabel.B.textContent = vertical ? "右图 · B" : "下图 · B";
    els.textSideLabel.A.textContent = vertical ? "左侧画面" : "上方画面";
    els.textSideLabel.B.textContent = vertical ? "右侧画面" : "下方画面";
    els.stage.setAttribute(
      "aria-label",
      vertical ? "左右对照画布" : "上下对照画布"
    );
    updateFootRatio();
  }

  function updateFootRatio() {
    if (els.footRatio) {
      els.footRatio.textContent = state.ratioKey.replace(":", " : ");
    }
  }

  /* ------------------------------------------------------------
     Images
     ------------------------------------------------------------ */

  function updateImageGeometry() {
    if (!state.stageW || !state.stageH) return;

    ["A", "B"].forEach((side) => {
      const image = state.images[side];
      const element = els.photo[side];
      if (!image.loaded) {
        element.classList.remove("is-ready");
        return;
      }

      const geometry = getImageGeometry(image, state.stageW, state.stageH);
      element.style.width = `${geometry.w}px`;
      element.style.height = `${geometry.h}px`;
      element.style.transform = `translate3d(${geometry.x}px, ${geometry.y}px, 0)`;
      element.classList.add("is-ready");
    });
  }

  function getImageGeometry(image, stageW, stageH) {
    const naturalW = Math.max(1, image.naturalW || 1);
    const naturalH = Math.max(1, image.naturalH || 1);
    const coverScale = Math.max(stageW / naturalW, stageH / naturalH);
    const scale = coverScale * Math.max(1, image.zoom || 1);

    const w = naturalW * scale;
    const h = naturalH * scale;
    const slackX = Math.max(0, w - stageW);
    const slackY = Math.max(0, h - stageH);
    const x = (stageW - w) / 2 + ((image.panX || 0) / 100) * (slackX / 2);
    const y = (stageH - h) / 2 + ((image.panY || 0) / 100) * (slackY / 2);

    return { x, y, w, h };
  }

  async function preloadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("图片解码失败"));
      image.src = src;
    });
  }

  async function applySideImage(side, source, options = {}) {
    const token = ++loadTokens[side];
    const objectUrl = source.objectUrl || null;

    try {
      const loaded = await preloadImage(source.src);
      if (token !== loadTokens[side]) {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        return false;
      }

      const previous = state.images[side];
      if (previous.objectUrl && previous.objectUrl !== objectUrl) {
        URL.revokeObjectURL(previous.objectUrl);
      }

      state.images[side] = {
        src: source.src,
        name: source.name || "未命名图片",
        isDemo: Boolean(source.isDemo),
        size: source.size || 0,
        naturalW: loaded.naturalWidth || 1,
        naturalH: loaded.naturalHeight || 1,
        loaded: true,
        objectUrl,
        zoom: 1,
        panX: 0,
        panY: 0,
      };

      const photo = els.photo[side];
      photo.src = source.src;
      photo.alt = `${side} 侧图片 · ${source.name || "未命名图片"}`;
      photo.classList.add("is-ready");

      syncImageCard(side);
      syncAdjustmentControls(side);
      updateTextThumb(side);
      updateImageGeometry();
      scheduleOverlay();

      if (!options.silent) {
        showToast(options.toast || `${side} 侧图片已更新`, "success");
      }
      return true;
    } catch (error) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (!options.silent) {
        showToast(error.message || "无法读取这张图片", "error");
      }
      return false;
    }
  }

  function syncImageCard(side) {
    const image = state.images[side];
    els.fileName[side].textContent = image.name;
    els.fileName[side].title = image.name;
    els.thumb[side].src = image.src;
    els.thumb[side].alt = `${side} 侧当前图片`;

    if (image.isDemo) {
      els.fileSize[side].textContent = "内置示例";
    } else if (image.size) {
      els.fileSize[side].textContent = formatBytes(image.size);
    } else {
      els.fileSize[side].textContent = "本地图片";
    }

    const backgroundUrl = image.src.replace(/"/g, "%22");
    els.textThumb[side].style.backgroundImage = `url("${backgroundUrl}")`;
  }

  function syncAdjustmentControls(side) {
    const image = state.images[side];
    els.zoom[side].value = image.zoom;
    els.panX[side].value = image.panX;
    els.panY[side].value = image.panY;
    updateAdjustmentValues(side);
    [els.zoom[side], els.panX[side], els.panY[side]].forEach(paintRange);
  }

  function updateAdjustmentValues(side) {
    const image = state.images[side];
    els.zoomValue[side].textContent = `${image.zoom.toFixed(2)}×`;
    els.panXValue[side].textContent = formatSigned(image.panX);
    els.panYValue[side].textContent = formatSigned(image.panY);
  }

  function updateTextThumb(side) {
    const image = state.images[side];
    const backgroundUrl = image.src.replace(/"/g, "%22");
    els.textThumb[side].style.backgroundImage = `url("${backgroundUrl}")`;
  }

  function resetSideAdjustments(side) {
    const image = state.images[side];
    image.zoom = 1;
    image.panX = 0;
    image.panY = 0;
    syncAdjustmentControls(side);
    updateImageGeometry();
    showToast(`${side} 侧构图已复位`, "success");
  }

  async function loadFileToSide(side, file, options = {}) {
    if (!isImageFile(file)) {
      if (!options.silent) {
        showToast("请选择图片文件（JPG、PNG、WebP、AVIF 或 GIF）", "error");
      }
      return false;
    }

    const objectUrl = URL.createObjectURL(file);
    return applySideImage(
      side,
      {
        src: objectUrl,
        name: file.name,
        size: file.size,
        isDemo: false,
        objectUrl,
      },
      {
        silent: Boolean(options.silent),
        toast: `${side} 侧图片已替换${file.name ? ` · ${file.name}` : ""}`,
      }
    );
  }

  function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith("image/")) return true;
    return /\.(jpe?g|png|webp|avif|gif|bmp)$/i.test(file.name || "");
  }

  function swapSides() {
    loadTokens.A += 1;
    loadTokens.B += 1;

    const previousA = state.images.A;
    const previousB = state.images.B;
    const previousLabelA = state.labels.A;
    const previousLabelB = state.labels.B;

    state.images.A = { ...previousB };
    state.images.B = { ...previousA };
    state.labels.A = { ...previousLabelB };
    state.labels.B = { ...previousLabelA };

    els.photo.A.src = state.images.A.src;
    els.photo.B.src = state.images.B.src;
    els.photo.A.classList.add("is-ready");
    els.photo.B.classList.add("is-ready");
    els.photo.A.alt = `A 侧图片 · ${state.images.A.name}`;
    els.photo.B.alt = `B 侧图片 · ${state.images.B.name}`;

    syncImageCard("A");
    syncImageCard("B");
    syncAdjustmentControls("A");
    syncAdjustmentControls("B");
    updateImageGeometry();

    syncTextEditor();
    scheduleOverlay();
    showToast("已交换 A / B 两侧图片与标注", "success");
  }

  function requestDemoReset() {
    const customImages = !state.images.A.isDemo || !state.images.B.isDemo;
    const customLabels = JSON.stringify(state.labels) !== JSON.stringify(DEFAULT_LABELS);
    if (
      (customImages || customLabels) &&
      !window.confirm("恢复内置示例会替换当前图片和标注，确定继续吗？")
    ) {
      return;
    }
    resetToDemo();
  }

  function resetToDemo(options = {}) {
    const { silent = false, initial = false } = options;

    loadTokens.A += 1;
    loadTokens.B += 1;

    ["A", "B"].forEach((side) => {
      if (state.images[side].objectUrl) {
        URL.revokeObjectURL(state.images[side].objectUrl);
      }
      els.photo[side].classList.remove("is-ready");
    });

    state.orientation = "vertical";
    state.split = 50;
    state.ratioKey = "16:9";
    state.activeTextSide = "A";
    state.labels = createDefaultLabels();
    state.images = {
      A: createEmptyImage("A"),
      B: createEmptyImage("B"),
    };

    els.stage.dataset.orientation = "vertical";
    els.ratioSelect.value = "16:9";
    els.orientationButtons.forEach((button) => {
      const active = button.dataset.orientation === "vertical";
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    els.dividerHit.setAttribute("aria-orientation", "vertical");
    els.dividerHit.setAttribute("aria-label", "左右对照分界线");

    updateSideLabels();
    updateFootRatio();
    syncSplitUI();
    syncImageCard("A");
    syncImageCard("B");
    syncAdjustmentControls("A");
    syncAdjustmentControls("B");
    syncTextEditor();
    ["A", "B"].forEach((side) => {
      els.fileSize[side].textContent = "内置示例";
    });
    layoutStage();

    Promise.all([
      applySideImage("A", DEMO_IMAGES.A, { silent: true }),
      applySideImage("B", DEMO_IMAGES.B, { silent: true }),
    ]).then((results) => {
      if (!silent && results.every(Boolean)) {
        showToast("已恢复内置示例图片与标注", "success");
      }
      if (results.some((result) => !result)) {
        showToast("示例图片加载失败，请刷新页面重试", "error");
      }
      if (!initial) updateExportControls();
    });
  }

  /* ------------------------------------------------------------
     Text editor
     ------------------------------------------------------------ */

  function activeLabel() {
    return state.labels[state.activeTextSide];
  }

  function setActiveTextSide(side) {
    if (side !== "A" && side !== "B") return;
    state.activeTextSide = side;
    syncTextEditor();
    scheduleOverlay();
  }

  function syncTextEditor() {
    const label = activeLabel();
    const side = state.activeTextSide;

    els.sideOptions.forEach((button) => {
      const active = button.dataset.textSide === side;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    els.labelEditor.visible.checked = Boolean(label.visible);
    els.labelEditor.kicker.value = label.kicker || "";
    els.labelEditor.title.value = label.title || "";
    els.labelEditor.subtitle.value = label.subtitle || "";
    els.labelEditor.size.value = label.size;
    els.labelEditor.sizeValue.textContent = String(Math.round(label.size));
    els.labelEditor.bg.checked = Boolean(label.bg);
    els.labelEditor.bgColor.value = label.bgColor;
    els.labelEditor.bgOpacity.value = label.bgOpacity;
    els.labelEditor.bgOpacityValue.textContent = `${label.bgOpacity}%`;
    els.labelEditor.shadow.checked = Boolean(label.shadow);

    paintRange(els.labelEditor.size);
    paintRange(els.labelEditor.bgOpacity);
    syncStyleUI();
    syncBackgroundUI();
  }

  function syncColorUI() {
    const color = activeLabel().color;
    els.labelEditor.color.value = normalizeHex(color);
    els.labelEditor.colorHex.textContent = color.toUpperCase();
    const customFace = document.querySelector(".color-row .color-custom");
    if (customFace) customFace.style.setProperty("--picked", color);
    els.swatches.forEach((swatch) => {
      swatch.classList.toggle(
        "is-active",
        swatch.dataset.color.toLowerCase() === color.toLowerCase()
      );
    });
  }

  function syncStyleUI() {
    const label = activeLabel();
    setPressedByValue(els.fontButtons, label.font);
    setPressedByValue(els.weightButtons, label.weight);
    setPressedByValue(els.alignButtons, label.align);
    els.anchorButtons.forEach((button) => {
      const active = button.dataset.anchor === label.anchor;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    syncColorUI();
  }

  function syncBackgroundUI() {
    const label = activeLabel();
    els.labelEditor.bgOptions.hidden = !label.bg;
    els.labelEditor.bgColor.value = label.bgColor;
    els.labelEditor.bgOpacity.value = label.bgOpacity;
    els.labelEditor.bgOpacityValue.textContent = `${label.bgOpacity}%`;
    const face = document.querySelector(".color-custom.dark");
    if (face) face.style.setProperty("--bg-color", label.bgColor);
    paintRange(els.labelEditor.bgOpacity);
  }

  function resetActiveLabelStyle() {
    const label = activeLabel();
    Object.assign(label, BASE_LABEL_STYLE);
    syncTextEditor();
    scheduleOverlay();
    showToast(`${state.activeTextSide} 侧文字样式已重置`, "success");
  }

  function switchTab(name) {
    if (name !== "image" && name !== "text") return;
    els.tabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    Object.entries(els.tabPanels).forEach(([key, panel]) => {
      panel.hidden = key !== name;
    });
    els.inspectorScroll.scrollTop = 0;
    if (name === "text") syncTextEditor();
  }

  /* ------------------------------------------------------------
     Divider interaction
     ------------------------------------------------------------ */

  function startSplitDrag(event) {
    if (event.button !== 0) return;
    event.preventDefault();

    const rect = els.stage.getBoundingClientRect();
    const vertical = state.orientation === "vertical";
    const pointer = vertical
      ? event.clientX - rect.left
      : event.clientY - rect.top;
    const reference = vertical ? rect.width : rect.height;
    const splitPosition = (state.split / 100) * reference;

    splitDrag = {
      pointerId: event.pointerId,
      vertical,
      rect,
      grabOffset: pointer - splitPosition,
    };

    state.isDragging = true;
    els.stage.classList.add("is-dragging");
    els.dividerHit.setPointerCapture?.(event.pointerId);

    window.addEventListener("pointermove", onSplitDragMove, { passive: false });
    window.addEventListener("pointerup", stopSplitDrag);
    window.addEventListener("pointercancel", stopSplitDrag);
  }

  function onSplitDragMove(event) {
    if (!splitDrag) return;
    event.preventDefault();

    const rect = els.stage.getBoundingClientRect();
    const vertical = splitDrag.vertical;
    const dimension = vertical ? rect.width : rect.height;
    if (!dimension) return;

    const pointer = vertical
      ? event.clientX - rect.left
      : event.clientY - rect.top;
    const targetPixels = pointer - splitDrag.grabOffset;
    const percent = (targetPixels / dimension) * 100;

    setSplit(percent);
  }

  function stopSplitDrag() {
    if (!splitDrag) return;
    const { pointerId } = splitDrag;
    splitDrag = null;
    state.isDragging = false;
    els.stage.classList.remove("is-dragging");
    if (els.dividerHit.hasPointerCapture?.(pointerId)) {
      els.dividerHit.releasePointerCapture(pointerId);
    }
    window.removeEventListener("pointermove", onSplitDragMove);
    window.removeEventListener("pointerup", stopSplitDrag);
    window.removeEventListener("pointercancel", stopSplitDrag);
    els.dividerHit.focus({ preventScroll: true });
  }

  function handleDividerKeydown(event) {
    const vertical = state.orientation === "vertical";
    const largeStep = event.shiftKey ? 5 : 1;
    let next = state.split;

    if (event.key === "ArrowLeft") {
      if (!vertical) return;
      next -= largeStep;
    } else if (event.key === "ArrowRight") {
      if (!vertical) return;
      next += largeStep;
    } else if (event.key === "ArrowUp") {
      if (vertical) return;
      next -= largeStep;
    } else if (event.key === "ArrowDown") {
      if (vertical) return;
      next += largeStep;
    } else if (event.key === "PageUp") {
      next -= 10;
    } else if (event.key === "PageDown") {
      next += 10;
    } else if (event.key === "Home") {
      next = state.minPct;
    } else if (event.key === "End") {
      next = 100 - state.minPct;
    } else {
      return;
    }

    event.preventDefault();
    setSplit(next);
  }

  function scheduleGuidesPulse() {
    els.stage.classList.add("is-dragging");
    window.setTimeout(() => {
      if (!state.isDragging) els.stage.classList.remove("is-dragging");
    }, 280);
  }

  /* ------------------------------------------------------------
     Drop handling
     ------------------------------------------------------------ */

  function bindStageDropEvents() {
    const stage = els.stage;

    stage.addEventListener("dragenter", (event) => {
      if (!event.dataTransfer?.types) return;
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth += 1;
      stage.classList.add("is-dragover");
    });

    stage.addEventListener("dragover", (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      stage.classList.add("is-dragover");
    });

    stage.addEventListener("dragleave", (event) => {
      if (!hasFiles(event)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) stage.classList.remove("is-dragover");
    });

    stage.addEventListener("drop", (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth = 0;
      stage.classList.remove("is-dragover");
      const files = Array.from(event.dataTransfer.files || []).filter(isImageFile);
      if (!files.length) {
        showToast("没有找到可读取的图片文件", "error");
        return;
      }
      handleDroppedFiles(files, event);
    });

    window.addEventListener("dragend", () => {
      dragDepth = 0;
      stage.classList.remove("is-dragover");
    });

    window.addEventListener("dragover", (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
    });

    window.addEventListener("drop", (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth = 0;
      stage.classList.remove("is-dragover");
      if (!stage.contains(event.target)) {
        showToast("把图片拖到画面上即可替换 A / B 两侧");
      }
    });
  }

  function hasFiles(event) {
    const types = event.dataTransfer?.types;
    if (!types) return false;
    return Array.from(types).includes("Files");
  }

  function handleDroppedFiles(files, event) {
    if (files.length >= 2) {
      Promise.all([
        loadFileToSide("A", files[0], { silent: true }),
        loadFileToSide("B", files[1], { silent: true }),
      ]).then((results) => {
        if (results.every(Boolean)) {
          showToast("已载入 A / B 两张图片", "success");
        } else if (results.some(Boolean)) {
          showToast("只载入了其中一张图片，请检查另一张文件", "error");
        } else {
          showToast("图片载入失败，请检查文件格式", "error");
        }
      });
      return;
    }

    const rect = els.stage.getBoundingClientRect();
    let side = "A";
    if (state.orientation === "vertical") {
      side = event.clientX - rect.left >= (state.split / 100) * rect.width ? "B" : "A";
    } else {
      side = event.clientY - rect.top >= (state.split / 100) * rect.height ? "B" : "A";
    }

    loadFileToSide(side, files[0]);
  }

  /* ------------------------------------------------------------
     Canvas overlay rendering
     ------------------------------------------------------------ */

  function scheduleOverlay() {
    if (overlayRaf) return;
    overlayRaf = requestAnimationFrame(() => {
      overlayRaf = 0;
      drawOverlay();
    });
  }

  function resizeCaptionLayer() {
    const canvas = els.captionLayer;
    if (!state.stageW || !state.stageH) return;
    const dpr = Math.min(window.devicePixelRatio || 1, OVERLAY_DPR_CAP);
    const pixelWidth = Math.max(1, Math.round(state.stageW * dpr));
    const pixelHeight = Math.max(1, Math.round(state.stageH * dpr));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    canvas.style.width = `${state.stageW}px`;
    canvas.style.height = `${state.stageH}px`;
  }

  function drawOverlay() {
    if (!state.stageW || !state.stageH) return;
    resizeCaptionLayer();

    const ctx = els.captionCtx;
    const dpr = Math.min(window.devicePixelRatio || 1, OVERLAY_DPR_CAP);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, state.stageW, state.stageH);

    drawLabels(ctx, state.stageW, state.stageH);
    drawDivider(ctx, state.stageW, state.stageH, {
      includeHandle: true,
      hover: state.dividerHover,
      focus: state.dividerFocus,
    });
  }

  function getSideRects(W, H) {
    const p = state.split / 100;
    if (state.orientation === "vertical") {
      return {
        A: { x: 0, y: 0, w: W * p, h: H },
        B: { x: W * p, y: 0, w: W * (1 - p), h: H },
      };
    }
    return {
      A: { x: 0, y: 0, w: W, h: H * p },
      B: { x: 0, y: H * p, w: W, h: H * (1 - p) },
    };
  }

  function drawLabels(ctx, W, H) {
    const rects = getSideRects(W, H);
    drawLabel(ctx, "A", rects.A, W, H);
    drawLabel(ctx, "B", rects.B, W, H);
  }

  function drawLabel(ctx, side, rect, W, H) {
    const label = state.labels[side];
    if (!label || !label.visible) return;

    const kickerText = String(label.kicker || "").trim();
    const titleText = String(label.title || "").trim();
    const subtitleText = String(label.subtitle || "").trim();
    if (!kickerText && !titleText && !subtitleText) return;

    const shortSide = Math.min(W, H);
    const edgePad = shortSide * 0.05;
    const maxBlockWidth = rect.w - edgePad * 2;
    if (maxBlockWidth < 18) return;

    const titleSize = Math.max(5, label.size * (W / 1200));
    const kickerSize = Math.max(5.2, titleSize * 0.255);
    const subtitleSize = Math.max(6.2, titleSize * 0.335);
    const padX = titleSize * 0.46;
    const padY = titleSize * 0.34;
    let contentLimit = maxBlockWidth - padX * 2;
    contentLimit = Math.max(8, contentLimit);

    const fontStack = FONTS[label.font] || FONTS.sans;
    const titleFont = `${label.weight || 400} ${titleSize}px ${fontStack}`;
    const subtitleFont = `400 ${subtitleSize}px ${FONTS.sans}`;
    const kickerFont = `500 ${kickerSize}px ${FONTS.mono}`;
    const kickerTracking = kickerSize * 0.11;

    ctx.save();
    ctx.textBaseline = "top";

    let kicker = "";
    let kickerWidth = 0;
    if (kickerText) {
      ctx.font = kickerFont;
      const truncated = truncateTrackedText(ctx, kickerText, contentLimit, kickerTracking);
      kicker = truncated.text;
      kickerWidth = truncated.width;
    }

    let titleLines = [];
    let titleLineWidths = [];
    if (titleText) {
      ctx.font = titleFont;
      titleLines = wrapCanvasText(ctx, titleText, contentLimit);
      titleLineWidths = titleLines.map((line) => ctx.measureText(line).width);
    }

    let subtitleLines = [];
    let subtitleLineWidths = [];
    if (subtitleText) {
      ctx.font = subtitleFont;
      subtitleLines = wrapCanvasText(ctx, subtitleText, contentLimit);
      subtitleLineWidths = subtitleLines.map((line) => ctx.measureText(line).width);
    }

    const widths = [
      kickerWidth,
      ...titleLineWidths,
      ...subtitleLineWidths,
    ].filter((value) => Number.isFinite(value));
    if (!widths.length) {
      ctx.restore();
      return;
    }

    const contentWidth = Math.min(contentLimit, Math.max(0, ...widths));
    if (contentWidth < 1) {
      ctx.restore();
      return;
    }

    const blockWidth = Math.min(maxBlockWidth, contentWidth + padX * 2);
    if (blockWidth < 10) {
      ctx.restore();
      return;
    }

    const gapKicker = titleSize * 0.28;
    const gapCaption = titleSize * 0.32;
    const kickerLineHeight = kickerSize * 1.45;
    const titleLineHeight = titleSize * 1.02;
    const subtitleLineHeight = subtitleSize * 1.48;

    let offsetY = 0;
    let kickerTop = 0;
    let titleTop = 0;
    let subtitleTop = 0;

    if (kicker) {
      kickerTop = offsetY;
      offsetY += kickerLineHeight;
      if (titleLines.length || subtitleLines.length) offsetY += gapKicker;
    }
    if (titleLines.length) {
      titleTop = offsetY;
      offsetY += titleLines.length * titleLineHeight;
      if (subtitleLines.length) offsetY += gapCaption;
    }
    if (subtitleLines.length) {
      subtitleTop = offsetY;
      offsetY += subtitleLines.length * subtitleLineHeight;
    }

    const contentHeight = offsetY;
    const blockHeight = contentHeight + padY * 2;

    let blockX;
    if (label.anchor.endsWith("l")) {
      blockX = rect.x + edgePad;
    } else if (label.anchor.endsWith("r")) {
      blockX = rect.x + rect.w - edgePad - blockWidth;
    } else {
      blockX = rect.x + (rect.w - blockWidth) / 2;
    }

    let blockY;
    if (label.anchor.startsWith("t")) {
      blockY = rect.y + edgePad;
    } else if (label.anchor.startsWith("b")) {
      blockY = rect.y + rect.h - edgePad - blockHeight;
    } else {
      blockY = rect.y + (rect.h - blockHeight) / 2;
    }

    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();

    if (label.bg) {
      const opacity = Math.min(95, Math.max(10, Number(label.bgOpacity) || 55)) / 100;
      ctx.save();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = hexToRgba(label.bgColor, opacity);
      roundedRectPath(
        ctx,
        blockX,
        blockY,
        blockWidth,
        blockHeight,
        Math.max(1, titleSize * 0.06)
      );
      ctx.fill();
      ctx.restore();
    }

    if (label.shadow) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = Math.max(1.5, titleSize * 0.2);
      ctx.shadowOffsetY = Math.max(1, titleSize * 0.035);
    } else {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }

    const textX = blockX + padX;
    const align = label.align || "left";
    const textColor = normalizeHex(label.color);

    if (kicker) {
      ctx.font = kickerFont;
      ctx.fillStyle = textColor;
      ctx.globalAlpha = 0.68;
      const y = blockY + padY + kickerTop + kickerSize * 0.18;
      drawTrackedText(
        ctx,
        kicker,
        textX,
        contentWidth,
        y,
        kickerTracking,
        align
      );
      ctx.globalAlpha = 1;
    }

    if (titleLines.length) {
      ctx.font = titleFont;
      ctx.fillStyle = normalizeHex(label.color);
      ctx.textAlign = align;
      ctx.globalAlpha = 1;
      const alignX = getTextAnchorX(textX, contentWidth, align);
      titleLines.forEach((line, index) => {
        const y = blockY + padY + titleTop + index * titleLineHeight + titleSize * 0.08;
        if (line) ctx.fillText(line, alignX, y);
      });
    }

    if (subtitleLines.length) {
      ctx.font = subtitleFont;
      ctx.fillStyle = textColor;
      ctx.textAlign = align;
      ctx.globalAlpha = 0.8;
      const alignX = getTextAnchorX(textX, contentWidth, align);
      subtitleLines.forEach((line, index) => {
        const y = blockY + padY + subtitleTop + index * subtitleLineHeight + subtitleSize * 0.12;
        if (line) ctx.fillText(line, alignX, y);
      });
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function drawDivider(ctx, W, H, options = {}) {
    const vertical = state.orientation === "vertical";
    const p = state.split / 100;
    const x = W * p;
    const y = H * p;
    const shortSide = Math.min(W, H);
    const lineWidth = Math.max(1.25, shortSide * 0.003);
    const handleRadius = Math.max(11, shortSide * 0.029);

    ctx.save();
    ctx.lineCap = "butt";

    if (vertical) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }

    ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
    ctx.lineWidth = lineWidth * 4;
    ctx.stroke();

    ctx.strokeStyle = "rgba(250, 248, 241, 0.92)";
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    if (options.includeHandle !== false) {
      const centerX = vertical ? x : W / 2;
      const centerY = vertical ? H / 2 : y;
      const interactive = Boolean(options.hover || options.focus);

      if (interactive) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, handleRadius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = options.focus
          ? "rgba(216, 255, 87, 0.85)"
          : "rgba(216, 255, 87, 0.38)";
        ctx.lineWidth = Math.max(1, shortSide * 0.0022);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(centerX, centerY, handleRadius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(9, 11, 8, 0.94)";
      ctx.shadowColor = "rgba(0, 0, 0, 0.46)";
      ctx.shadowBlur = Math.max(3, handleRadius * 0.6);
      ctx.shadowOffsetY = Math.max(1, handleRadius * 0.14);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = "rgba(250, 248, 241, 0.86)";
      ctx.lineWidth = Math.max(1, shortSide * 0.0022);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(centerX, centerY, Math.max(2, handleRadius * 0.17), 0, Math.PI * 2);
      ctx.fillStyle = options.focus ? "#e4ff82" : "#d8ff57";
      ctx.fill();
    }

    ctx.restore();
  }

  /* ------------------------------------------------------------
     Canvas text helpers
     ------------------------------------------------------------ */

  function wrapCanvasText(ctx, text, maxWidth) {
    const paragraphs = String(text).replace(/\r/g, "").split("\n");
    const lines = [];

    paragraphs.forEach((paragraph) => {
      if (!paragraph) {
        lines.push("");
        return;
      }

      let current = "";
      for (const character of paragraph) {
        if (character === "\n") {
          lines.push(current.trimEnd());
          current = "";
          continue;
        }

        const candidate = current + character;
        if (
          current &&
          ctx.measureText(candidate).width > maxWidth &&
          candidate.trim() !== ""
        ) {
          lines.push(current.trimEnd());
          current = character === " " ? "" : character;
        } else {
          current = candidate;
        }
      }
      lines.push(current.trimEnd());
    });

    return lines;
  }

  function truncateTrackedText(ctx, text, maxWidth, tracking) {
    const characters = Array.from(text);
    let result = "";
    let width = 0;

    for (let index = 0; index < characters.length; index += 1) {
      const character = characters[index];
      const characterWidth = ctx.measureText(character).width;
      const nextWidth = width + characterWidth + (index > 0 ? tracking : 0);
      if (nextWidth > maxWidth && result) {
        const ellipsis = "…";
        const ellipsisWidth = ctx.measureText(ellipsis).width + tracking;
        if (width + ellipsisWidth > maxWidth && result.length > 1) {
          result = result.slice(0, -1);
          width -= ctx.measureText(result[result.length - 1] || "").width + tracking;
        }
        result += ellipsis;
        width = measureTrackedText(ctx, result, tracking);
        return { text: result, width };
      }
      result += character;
      width = nextWidth;
    }

    return { text: result, width };
  }

  function measureTrackedText(ctx, text, tracking) {
    const characters = Array.from(text);
    if (!characters.length) return 0;
    return ctx.measureText(text).width + tracking * Math.max(0, characters.length - 1);
  }

  function drawTrackedText(ctx, text, left, width, y, tracking, align) {
    const measured = measureTrackedText(ctx, text, tracking);
    let x;

    if (align === "center") x = left + (width - measured) / 2;
    else if (align === "right") x = left + width - measured;
    else x = left;

    for (const character of Array.from(text)) {
      ctx.textAlign = "left";
      ctx.fillText(character, x, y);
      x += ctx.measureText(character).width + tracking;
    }
  }

  function getTextAnchorX(left, width, align) {
    if (align === "center") return left + width / 2;
    if (align === "right") return left + width;
    return left;
  }

  function roundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    if (typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, r);
      return;
    }

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function hexToRgba(hex, alpha) {
    const value = normalizeHex(hex).slice(1);
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function normalizeHex(value) {
    if (typeof value !== "string") return "#f4f1e8";
    const trimmed = value.trim();
    if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed;
    if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
      return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
    }
    return "#f4f1e8";
  }

  /* ------------------------------------------------------------
     Export
     ------------------------------------------------------------ */

  function getExportDimensions() {
    const ratio = RATIOS[state.ratioKey];
    const longEdge = exportOptions.longEdge;

    let width;
    let height;
    if (ratio >= 1) {
      width = longEdge;
      height = Math.round(longEdge / ratio);
    } else {
      height = longEdge;
      width = Math.round(longEdge * ratio);
    }

    return {
      width: makeEven(width),
      height: makeEven(height),
    };
  }

  function makeEven(value) {
    return value % 2 === 0 ? value : value + 1;
  }

  function openExportDialog() {
    if (location.protocol === "file:") {
      showToast(
        "浏览器会限制直接打开本地文件时的画布导出。请用本地服务器打开本页后再试。",
        "error",
        6500
      );
      return;
    }

    if (!state.images.A.loaded || !state.images.B.loaded) {
      showToast("请先等待两侧图片载入完成", "error");
      return;
    }

    updateExportControls();
    els.exportDialog.showModal();
    document.body.classList.add("dialog-open");
    renderExportPreview();
    document.fonts.ready.then(() => {
      if (els.exportDialog.open) renderExportPreview();
    });
  }

  function closeExportDialog() {
    if (els.exportDialog.open) els.exportDialog.close();
  }

  function updateExportControls() {
    els.sizeOptions.forEach((button) => {
      const active = parseInt(button.dataset.size, 10) === exportOptions.longEdge;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    els.formatOptions.forEach((button) => {
      const active = button.dataset.format === exportOptions.format;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    els.includeHandle.checked = exportOptions.includeHandle;
    els.exportQuality.value = String(exportOptions.quality);
    updateExportQualityUI();

    const { width, height } = getExportDimensions();
    const formatName = formatDisplayName(exportOptions.format);

    els.exportDims.textContent = `${width} × ${height} px`;
    els.previewFormatTag.textContent = formatName;
    els.downloadLabel.textContent = `下载 ${formatName}`;
    els.downloadMeta.textContent = `${width} × ${height} · ${exportOptions.format === "image/png" ? "无损" : `质量 ${exportOptions.quality}%`}`;
  }

  function updateExportQualityUI() {
    els.exportQualityValue.textContent = `${exportOptions.quality}%`;
    els.qualityOption.hidden = exportOptions.format !== "image/jpeg";
    paintRange(els.exportQuality);
    if (exportOptions.format === "image/jpeg") {
      const { width, height } = getExportDimensions();
      els.downloadMeta.textContent = `${width} × ${height} · 质量 ${exportOptions.quality}%`;
    }
  }

  function formatDisplayName(format) {
    return format === "image/jpeg" ? "JPG" : "PNG";
  }

  function renderExportPreview() {
    if (!state.images.A.loaded || !state.images.B.loaded) return;

    const ratio = RATIOS[state.ratioKey];
    let width;
    let height;
    if (ratio >= 1) {
      width = EXPORT_PREVIEW_EDGE;
      height = Math.round(EXPORT_PREVIEW_EDGE / ratio);
    } else {
      height = EXPORT_PREVIEW_EDGE;
      width = Math.round(EXPORT_PREVIEW_EDGE * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    drawComposition(ctx, width, height, exportOptions);

    try {
      els.exportPreview.src = canvas.toDataURL("image/png");
    } catch (error) {
      showToast("预览生成失败，请尝试重新打开导出窗口", "error");
    }
  }

  function drawComposition(ctx, W, H, options = {}) {
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#070907";
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const rects = getSideRects(W, H);

    ["A", "B"].forEach((side) => {
      const rect = rects[side];
      const image = state.images[side];
      const element = els.photo[side];

      ctx.save();
      ctx.beginPath();
      ctx.rect(rect.x, rect.y, rect.w, rect.h);
      ctx.clip();

      if (image.loaded && element && element.complete) {
        const geometry = getImageGeometry(image, W, H);
        ctx.drawImage(element, geometry.x, geometry.y, geometry.w, geometry.h);
      } else {
        ctx.fillStyle = "#10130e";
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
      ctx.restore();
    });

    drawLabels(ctx, W, H);
    drawDivider(ctx, W, H, {
      includeHandle: options.includeHandle !== false,
    });

    ctx.restore();
  }

  async function downloadFinalImage() {
    if (isExporting) return;
    isExporting = true;

    const { width, height } = getExportDimensions();
    const formatName = formatDisplayName(exportOptions.format);
    const previousLabel = els.downloadLabel.textContent;
    const previousMeta = els.downloadMeta.textContent;

    els.downloadBtn.disabled = true;
    els.downloadBtn.setAttribute("aria-busy", "true");
    els.downloadLabel.textContent = "正在生成…";
    els.downloadMeta.textContent = `${width} × ${height}`;

    try {
      await document.fonts.ready;

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("浏览器无法创建画布");

      drawComposition(ctx, width, height, exportOptions);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error("图像生成失败"));
          },
          exportOptions.format,
          exportOptions.format === "image/jpeg" ? exportOptions.quality / 100 : undefined
        );
      });

      const extension = exportOptions.format === "image/jpeg" ? "jpg" : "png";
      const filename = buildExportFilename(width, height, extension);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      closeExportDialog();
      showToast(`已导出 ${width} × ${height} ${formatName}`, "success", 4200);
    } catch (error) {
      showToast(error.message || "导出失败，请重试", "error");
    } finally {
      isExporting = false;
      els.downloadBtn.disabled = false;
      els.downloadBtn.removeAttribute("aria-busy");
      els.downloadLabel.textContent = previousLabel || `下载 ${formatName}`;
      els.downloadMeta.textContent = previousMeta || `${width} × ${height}`;
      updateExportControls();
    }
  }

  function buildExportFilename(width, height, extension) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    return `halfframe_${width}x${height}_${year}${month}${day}-${hours}${minutes}.${extension}`;
  }

  /* ------------------------------------------------------------
     UI utility
     ------------------------------------------------------------ */

  function formatPercent(value) {
    const rounded = Math.round(value * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
  }

  function formatSigned(value) {
    const rounded = Math.round(value);
    return rounded > 0 ? `+${rounded}` : String(rounded);
  }

  function formatBytes(bytes) {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function paintRange(input) {
    if (!input) return;
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const value = Number(input.value) || 0;
    const percentage = max === min ? 0 : ((value - min) / (max - min)) * 100;
    input.style.setProperty("--fill", `${Math.max(0, Math.min(100, percentage))}%`);
  }

  function showToast(message, type = "success", duration = 3200) {
    if (!els.toastStack) return;

    while (els.toastStack.children.length >= 3) {
      els.toastStack.firstElementChild?.remove();
    }

    const toast = document.createElement("div");
    toast.className = `toast${type === "error" ? " is-error" : ""}`;
    toast.dataset.toastId = String(++toastSequence);
    toast.textContent = message;
    els.toastStack.appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add("is-out");
      window.setTimeout(() => toast.remove(), 210);
    }, duration);
  }
})();
