import test from "node:test";
import assert from "node:assert/strict";
import { execute, complete, parse, COMMAND_NAMES, EXAMPLES, SUGGESTED, WELCOME } from "../frontend/src/components/Terminal/commands.js";
import { generate } from "../api/_lib/pipeline.js";

// every { k: "cmd" } segment found in a list of output lines
function clickable(lines) {
  const out = [];
  for (const line of lines) if (Array.isArray(line)) for (const s of line) if (s?.k === "cmd") out.push(s.v.trim());
  return out;
}
const text = (lines) => JSON.stringify(lines);

test("every clickable command, everywhere, actually works (no dead links)", () => {
  const seen = new Set();
  const visit = (result) => {
    for (const c of clickable(result.output)) {
      if (seen.has(c)) continue;
      seen.add(c);
      const r = execute(c);
      assert.ok(!text(r.output).includes("command not found"), `dead link: "${c}"`);
      visit(r);
    }
  };
  visit({ output: WELCOME });
  for (const n of COMMAND_NAMES) visit(execute(n));
  for (const s of SUGGESTED) assert.ok(COMMAND_NAMES.includes(s), `suggestion chip "${s}" is not a command`);
  assert.ok(seen.size > 10, "walked the link graph");
});

test("help lists every visible command", () => {
  const listed = new Set(clickable(execute("help").output).map((c) => c.split(" ")[0]));
  for (const n of COMMAND_NAMES) assert.ok(listed.has(n), `help does not mention "${n}"`);
});

test("every command produces output (or an action) without throwing", () => {
  for (const n of COMMAND_NAMES) {
    const r = execute(n === "try" ? "try docx" : n);
    assert.ok(r.output.length > 0 || r.clear || r.history || r.navigate, `${n} produced nothing`);
  }
});

test("unknown input: error in the reference style, with a hint and a suggestion when close", () => {
  const r = execute("ashdjksd");
  assert.match(text(r.output), /command not found: ashdjksd/);
  assert.ok(clickable(r.output).includes("help"));
  assert.match(text(execute("exampl").output), /did you mean examples/);
  assert.deepEqual(execute("   ").output, []);
});

test("aliases and case-insensitivity", () => {
  assert.equal(text(execute("problem").output), text(execute("why").output));
  assert.equal(text(execute("?").output), text(execute("help").output));
  assert.equal(execute("cls").clear, true);
  assert.equal(text(execute("ABOUT").output), text(execute("about").output));
});

test("navigation commands", () => {
  assert.equal(execute("editor").navigate.to, "/editor");
  assert.equal(execute("samples").navigate.to, "/samples");
  for (const v of ["cd editor", "open samples", "goto /samples/", "cd Editor/"]) assert.ok(execute(v).navigate, v);
  const bad = execute("cd nowhere");
  assert.equal(bad.navigate, undefined);
  assert.match(text(bad.output), /no such page/);
});

test("try <format> opens the editor pre-filled; bad usage explains itself", () => {
  const r = execute("try pdf");
  assert.equal(r.navigate.to, "/editor");
  assert.equal(r.navigate.state.code, EXAMPLES.pdf);
  assert.match(text(execute("try").output), /usage: try/);
  assert.match(text(execute("examples nope").output), /no example for/);
  assert.match(text(execute("examples docx").output), /new Document/);
});

test("tab completion", () => {
  assert.equal(complete("sec"), "security");
  assert.equal(complete("ed"), "editor");
  assert.equal(complete("s"), null, "ambiguous (samples/security) with no longer shared prefix");
  assert.equal(complete("zzz"), null);
  assert.equal(complete("examples d"), null, "only completes the command name");
});

test("hidden easter eggs work but stay out of help/completion", () => {
  assert.ok(execute("sudo rm -rf /").output.length);
  assert.ok(!COMMAND_NAMES.includes("sudo"));
});

test("parse handles odd spacing", () => {
  assert.deepEqual(parse("  Try   docx "), { name: "try", args: ["docx"] });
});

test("the security and limits text matches the real configuration", async () => {
  const { config } = await import("../api/_lib/config.js");
  const limits = text(execute("limits").output);
  assert.ok(limits.includes(`${config.maxCodeBytes / 1024} KB`));
  assert.ok(limits.includes("15"), "documents per hour (production default)");
  assert.ok(limits.includes(`${config.runner.timeoutMs / 1000} s`));
  assert.ok(limits.includes(`${config.runner.memoryMb} MB`));
});

// The examples shown to visitors must really produce files.
for (const [fmt, code] of Object.entries(EXAMPLES)) {
  test(`example "${fmt}" generates a valid file`, async () => {
    const r = await generate({ code });
    assert.equal(r.ok, true, JSON.stringify(r.error));
    assert.equal(r.format, fmt);
    assert.equal(r.buffer.subarray(0, 4).toString("latin1"), fmt === "pdf" ? "%PDF" : "PK\u0003\u0004");
  });
}
