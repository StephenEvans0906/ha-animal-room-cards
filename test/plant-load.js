// Loads the plant guide (data + rules) into Node for tests 450-469: returns window.PlantData.
const path = require("path");
module.exports = () => {
  global.window = global.window || global;
  for (const f of ["app/www/plant-data.js", "app/www/plants.js"]) require(path.join(__dirname, "..", f));
  return global.window.PlantData;
};
