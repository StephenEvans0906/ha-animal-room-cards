// Loads the species guide (data + rules) into Node for tests 330-349: returns window.SpeciesData.
const path = require("path");
module.exports = () => {
  global.window = global.window || global;
  for (const f of ["app/www/species-data.js", "app/www/species.js"]) require(path.join(__dirname, "..", f));
  return global.window.SpeciesData;
};
