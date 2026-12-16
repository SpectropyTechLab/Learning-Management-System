/* Review-only transition wrapper. Lesson data, controls and navigation stay intact. */
(() => {
  const originalRender = render;
  render = function (...args) {
    const result = originalRender.apply(this, args);
    BODY.classList.remove('soft-scene-enter');
    void BODY.offsetWidth;
    BODY.classList.add('soft-scene-enter');
    return result;
  };
  BODY.classList.add('soft-scene-enter');
})();
