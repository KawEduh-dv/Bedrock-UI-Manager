// DOM rectangles already include viewport scrolling, window scaling and CSS zoom.
// Device pixels belong exclusively to the drawing transform, never to pointer input.
export function previewCoordinates(canvas, width, height) {
  const r = canvas.getBoundingClientRect();
  return {
    fromClient: ({ clientX, clientY }) => ({
      x: ((clientX - r.left) * width) / r.width,
      y: ((clientY - r.top) * height) / r.height,
    }),
    toClient: ({ x, y }) => ({ x: r.left + (x * r.width) / width, y: r.top + (y * r.height) / height }),
    drawing: [canvas.width / width, 0, 0, canvas.height / height, 0, 0],
  };
}
