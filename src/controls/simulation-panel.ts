export function createSimulationPanel() {
  const particleCount = document.querySelector<HTMLElement>('#particle-count')!;
  const showVortex = document.querySelector<HTMLInputElement>('#show-vortex')!;
  const opticalStatus = document.querySelector<HTMLElement>('#optical-status')!;

  return {
    get showVortex() {
      return showVortex.checked;
    },
    updateParticleCount(count: number, limit: number) {
      const text = `Particles: ${count} / ${limit}`;
      if (particleCount.textContent !== text) particleCount.textContent = text;
    },
    updateOpticalStatus(available: boolean) {
      const text = available
        ? ''
        : 'Optical distortions require WebGL; showing the original scene.';
      if (opticalStatus.textContent !== text) opticalStatus.textContent = text;
    },
  };
}
