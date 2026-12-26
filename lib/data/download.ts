/** Native bridge exposed by the Android WebView wrapper (see `android/`). */
interface AndroidDownloadBridge {
  saveFile(filename: string, mimeType: string, base64Content: string): void;
}

declare global {
  interface Window {
    RollSaveAndroid?: AndroidDownloadBridge;
  }
}

/** Trigger a client-side file download from text content. */
export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  // Inside the Android app, hand the file to native code so it lands in Downloads.
  const bridge = window.RollSaveAndroid;
  if (bridge) {
    const bytes = new TextEncoder().encode(content);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    bridge.saveFile(filename, mimeType, btoa(binary));
    return;
  }

  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadJson(filename: string, data: unknown): void {
  downloadTextFile(filename, `${JSON.stringify(data, null, 2)}\n`, 'application/json');
}
