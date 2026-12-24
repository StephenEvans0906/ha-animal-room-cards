// Dresses the picture scenes (kid-lights-card, home-card's terrarium) for holidays. The dates and the art are in a second
// file, dist/holiday-art.js, loaded from beside this bundle. If it can't load, the scene stays plain and it tries again later.
// A scene marks its places with <g data-h="slot"> and calls SceneHolidays(svg, scene, config, hass) whenever it redraws.
window.SceneHolidays = (() => {
  const base = (/(https?:\/\/[^\s()]+\/)[^\s()/]*\.js/.exec(new Error().stack || "") || [])[1];
  let next = 0, waiting = [];
  return (...args) => {
    const go = () => window.SceneHolidayArt.apply(...args);
    if (window.SceneHolidayArt) go();
    else if (base) {
      waiting.push(go);
      if (Date.now() < next) return;
      next = Date.now() + 60000;
      import(`${base}holiday-art.js`).then(() => waiting.splice(0).forEach((f) => f())).catch(() => { waiting = []; });
    }
  };
})();
