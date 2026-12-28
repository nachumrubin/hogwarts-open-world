import { MeshoptSimplifier } from "meshoptimizer/simplifier";
onmessage = async ({ data: [id, ...how] }) => {
  await MeshoptSimplifier.ready;
  const [index] = MeshoptSimplifier.simplifyWithAttributes(...how), own = index.slice();
  postMessage([id, own], [own.buffer]);
};
