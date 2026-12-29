import { bindFullscreen } from "../fullscreen";

export function bindDisplayControls() {
  const fullscreenButton =
    document.querySelector<HTMLButtonElement>("#toggle-fullscreen")!;
  const fullscreenStatus =
    document.querySelector<HTMLElement>("#fullscreen-status")!;
  const toggleFullscreen = bindFullscreen(fullscreenStatus);
  fullscreenButton.addEventListener("click", () => {
    void toggleFullscreen();
  });
  document.addEventListener("fullscreenchange", () => {
    const active = !!document.fullscreenElement;
    fullscreenButton.textContent = active
      ? "Exit fullscreen (F)"
      : "Enter fullscreen (F)";
    fullscreenButton.setAttribute("aria-pressed", String(active));
  });

  // Keep panel preferences intact while temporarily hiding the entire interface.
  window.addEventListener("keydown", (event) => {
    if (
      event.code !== "KeyH" ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      (event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable="true"]'))
    )
      return;
    event.preventDefault();
    const hidden = document.body.classList.toggle("ui-hidden");
    if (hidden && document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
  });
}
