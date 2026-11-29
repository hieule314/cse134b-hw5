"use strict";

(() => {
  const image = document.querySelector(".lofi-scene img");
  if (!image || !("IntersectionObserver" in window)) return;

  const artwork = { width: 1920, height: 1080 };
  const area = { x: 510, y: 754, width: 350, height: 298 };
  const penTop = { x: 713, y: 795 };
  const penTip = { x: 565, y: 1005 };

  // Each point specifies elapsed milliseconds and movement in source pixels.
  const strokes = [
    [0, 0, 0], [800, 0, 0],
    [1010, 2, 1], [1230, 5, -1], [1480, 9, 1], [1720, 12, 0], [1940, 14, 1],
    [2270, 14, 1], [2430, 14, -4], [2690, 3, -5], [2910, 3, 0],
    [3430, 3, 0], [3650, 6, 1], [3880, 8, -1], [4120, 11, 2], [4370, 14, 0], [4650, 15, 1],
    [5090, 15, 1], [5270, 14, -5], [5600, 0, -6], [5860, 0, 0], [7000, 0, 0],
  ];

  const mix = (start, end, amount) => start + (end - start) * amount;

  function ease(amount) {
    const t = Math.min(1, Math.max(0, amount));
    return t * t * (3 - 2 * t);
  }

  function displacementAt(elapsed) {
    const time = elapsed % strokes.at(-1)[0];
    const endIndex = strokes.findIndex(([at]) => at > time);
    const [startTime, startX, startY] = strokes[endIndex - 1];
    const [endTime, endX, endY] = strokes[endIndex];
    const progress = ease((time - startTime) / (endTime - startTime));
    return [mix(startX, endX, progress), mix(startY, endY, progress)];
  }

  function writingWeights() {
    const { width, height } = area;
    const weights = new Float32Array(width * height);
    const penX = penTip.x - penTop.x;
    const penY = penTip.y - penTop.y;
    const penLengthSquared = penX * penX + penY * penY;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const px = x + area.x;
        const py = y + area.y;
        const projection = ((px - penTop.x) * penX + (py - penTop.y) * penY) / penLengthSquared;
        const alongPen = Math.min(1, Math.max(0, projection));
        const penDistance = Math.hypot(px - (penTop.x + alongPen * penX), py - (penTop.y + alongPen * penY));
        const penWeight = 1 - ease((penDistance - 14) / 27);
        const handDistance = Math.hypot((px - 649) / 108, (py - 947) / 66);
        const handWeight = 1 - ease((handDistance - 0.55) / 0.6);
        const edge = Math.min(x, y, width - 1 - x, height - 1 - y);
        weights[y * width + x] = Math.max(penWeight, handWeight) * ease(edge / 24);
      }
    }
    return weights;
  }

  function paintWriting(context, source, frame, weights, moveX, moveY) {
    const { width, height } = area;
    const pixels = source.data;
    const output = frame.data;
    output.set(pixels);

    // Sample the same pixels through a smooth deformation, with the wrist and borders fixed.
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const weight = weights[index];
        if (!weight) continue;

        const sampleX = x - moveX * weight;
        const sampleY = y - moveY * weight;
        const left = Math.floor(sampleX);
        const top = Math.floor(sampleY);
        const across = sampleX - left;
        const down = sampleY - top;
        const upper = (top * width + left) * 4;
        const lower = upper + width * 4;

        for (let channel = 0; channel < 4; channel++) {
          const firstRow = mix(pixels[upper + channel], pixels[upper + channel + 4], across);
          const nextRow = mix(pixels[lower + channel], pixels[lower + channel + 4], across);
          output[index * 4 + channel] = mix(firstRow, nextRow, down);
        }
      }
    }
    context.putImageData(frame, 0, 0);
  }

  function startScene() {
    if (!image.naturalWidth) return;

    const scene = image.closest(".lofi-scene");
    const canvas = document.createElement("canvas");
    canvas.className = "lofi-writing-layer";
    canvas.setAttribute("aria-hidden", "true");
    canvas.hidden = true;
    canvas.width = area.width;
    canvas.height = area.height;
    canvas.style.left = `${area.x / artwork.width * 100}%`;
    canvas.style.top = `${area.y / artwork.height * 100}%`;
    canvas.style.width = `${area.width / artwork.width * 100}%`;
    canvas.style.height = `${area.height / artwork.height * 100}%`;

    const context = canvas.getContext("2d");
    if (!context) return;
    const scaleX = image.naturalWidth / artwork.width;
    const scaleY = image.naturalHeight / artwork.height;
    let source;
    try {
      context.drawImage(image, area.x * scaleX, area.y * scaleY, area.width * scaleX, area.height * scaleY, 0, 0, area.width, area.height);
      source = context.getImageData(0, 0, area.width, area.height);
    } catch {
      return;
    }

    scene.append(canvas);
    const frame = context.createImageData(area.width, area.height);
    const weights = writingWeights();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    let animation = null;
    let startTime = null;
    let lastPaint = -Infinity;
    let lastX;
    let lastY;

    function animate(now) {
      startTime ??= now;
      if (now - lastPaint >= 40) {
        const [moveX, moveY] = displacementAt(now - startTime);
        canvas.hidden = moveX === 0 && moveY === 0;
        if (!canvas.hidden && (moveX !== lastX || moveY !== lastY)) {
          paintWriting(context, source, frame, weights, moveX, moveY);
        }
        lastX = moveX;
        lastY = moveY;
        lastPaint = now;
      }
      animation = requestAnimationFrame(animate);
    }

    function updateMotion() {
      if (inView && !reducedMotion.matches && !document.hidden) {
        animation ??= requestAnimationFrame(animate);
        return;
      }
      cancelAnimationFrame(animation);
      animation = null;
      startTime = null;
      lastPaint = -Infinity;
      canvas.hidden = true;
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= 0.15;
      updateMotion();
    }, { threshold: 0.15 });
    observer.observe(scene);
    reducedMotion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateMotion);
  }

  if (image.complete) startScene();
  else image.addEventListener("load", startScene, { once: true });
})();
