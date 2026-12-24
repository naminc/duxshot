self.onmessage = async (event: MessageEvent<Blob>) => {
  try {
    const bitmap = await createImageBitmap(event.data);
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");
      context.drawImage(bitmap, 0, 0);
      self.postMessage({ blob: await canvas.convertToBlob({ type: "image/png" }) });
    } finally { bitmap.close(); }
  } catch {
    self.postMessage({ error: "Could not decode the image." });
  }
};
