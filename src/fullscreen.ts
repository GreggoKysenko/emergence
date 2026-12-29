export function bindFullscreen(status?: HTMLElement) {
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      if (status) status.textContent = "";
    } catch {
      if (!status) return;
      status.textContent =
        "Fullscreen unavailable. Try your browser’s fullscreen command.";
    }
  }
  window.addEventListener("keydown", (event) => {
    if (
      event.code !== "KeyF" ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      (event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable="true"]'))
    )
      return;
    event.preventDefault();
    void toggleFullscreen();
  });
  return toggleFullscreen;
}
