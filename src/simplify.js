// Plainer copies of a mesh, worked out on another thread where the picture cannot feel it.
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import Helper from "./simplify.worker.js?worker&inline";
import { breathe } from "./quiet";

let helper, count = 0;
const asked = new Map();
const here = async (how) => { await MeshoptSimplifier.ready; await breathe(); return MeshoptSimplifier.simplifyWithAttributes(...how)[0]; };
// Without a second thread the work is done here after all.
function give(up) { helper = null; for (const { how, done } of asked.values()) here(how).then(done); asked.clear(); if (up) console.warn("No helper thread", up.message ?? ""); }
export function simplified(...how) {
  if (helper === undefined) {
    try {
      helper = new Helper();
      helper.onmessage = ({ data: [id, index] }) => { const q = asked.get(id); asked.delete(id); q?.done(index); };
      helper.onerror = (e) => { e.preventDefault?.(); give(e); };
    } catch (e) { helper = null; }
  }
  if (!helper) return here(how);
  return new Promise((done) => { asked.set(++count, { how, done }); helper.postMessage([count, ...how]); });
}
