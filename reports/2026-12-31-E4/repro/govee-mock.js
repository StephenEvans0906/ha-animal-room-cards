// A pretend phone Bluetooth (Capacitor.Plugins.BluetoothLe, @capacitor-community/bluetooth-le's shape as rgovee.js uses it)
// with Govee thermo-hygrometers that advertise in their own byte formats. env[addr] = { c (°C), h } while in range.
const be3 = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
function advert(s, addr, e) {
  const n = Math.round(e.c * 10) * 1000 + Math.round(e.h * 10);
  let id, data;
  if (s.fmt === "H5075") { id = 0xec88; data = [0, ...be3(n), 88, 0]; }
  else if (s.fmt === "H5110") { id = 1; data = [1, 1, ...be3(n), 90]; }
  else { id = 0x8801; const t = Math.round(e.c * 100), h = Math.round(e.h * 100); data = [1, 1, 1, 1, t & 255, (t >> 8) & 255, h & 255, (h >> 8) & 255, 77]; }
  return { device: { deviceId: addr, name: s.name }, localName: s.name, rssi: -60, manufacturerData: { [String(id)]: data.map((b) => b.toString(16).padStart(2, "0")).join("") } };
}
function bleMock(SENS, env, stats = {}) {
  let listeners = [];
  return (w) => {
    listeners = []; stats.scans = stats.scans || 0;
    w.__goveeScanMs = 4; w.__goveeLoopMs = 8; w.__goveeSaveMs = 15;
    w.Capacitor = w.Capacitor || {};
    w.Capacitor.Plugins = Object.assign(w.Capacitor.Plugins || {}, { BluetoothLe: {
      initialize: async () => ({}), isEnabled: async () => ({ value: true }),
      addListener: async (nm, fn) => { listeners.push(fn); return { remove: () => {} }; },
      requestLEScan: async () => { stats.scans++; for (const a of Object.keys(SENS)) if (env[a]) { const r = advert(SENS[a], a, env[a]); listeners.forEach((f) => f(r)); } },
      stopLEScan: async () => ({}),
    } });
  };
}
module.exports = { bleMock, advert };
