// Best-effort hardening of the worker's HOST realm, applied after the libraries
// are loaded and before user code runs. This is defence in depth: the real
// boundary is the OS process (permission model, empty env, limits). There is no
// network switch in Node's permission model yet, so in-process blocking here is
// a speed bump for an attacker who has already escaped the JS sandbox — deploy
// behind a network policy (e.g. a container with --network none) for a hard block.

import net from "node:net";
import dns from "node:dns";
import dgram from "node:dgram";
import http from "node:http";
import https from "node:https";

export function lockdown() {
  const deny = (what) => function () { throw new Error(`${what} is disabled in Flaude's runner.`); };
  const patch = (obj, key, what) => { try { Object.defineProperty(obj, key, { value: deny(what), writable: false, configurable: false }); } catch {} };
  patch(net.Socket.prototype, "connect", "Network access");
  for (const k of ["connect", "createConnection"]) patch(net, k, "Network access");
  patch(dgram, "createSocket", "Network access");
  for (const k of ["request", "get"]) { patch(http, k, "Network access"); patch(https, k, "Network access"); }
  for (const k of ["lookup", "resolve", "resolve4", "resolve6"]) patch(dns, k, "DNS");
  for (const k of ["fetch", "WebSocket", "EventSource", "XMLHttpRequest"]) {
    try { Object.defineProperty(globalThis, k, { value: undefined, writable: false, configurable: false }); } catch {}
  }
  // Stop host-realm Error objects being used to reach callsites (Error.prepareStackTrace trick).
  try { Object.freeze(Error); } catch {}
}
