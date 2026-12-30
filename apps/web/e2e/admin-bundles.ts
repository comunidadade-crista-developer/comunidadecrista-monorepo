import { readFileSync, statSync } from "node:fs";
import assert from "node:assert/strict";

type Chunk = {
  file: string;
  src?: string;
  isEntry?: boolean;
  isDynamicEntry?: boolean;
  imports?: string[];
  dynamicImports?: string[];
};
type Manifest = Record<string, Chunk>;

/** Verificar o grafo real produzido pelo Vite, não o nome presumido de um chunk. */
export function adminBundlePaths(
  dist = new URL("../dist-e2e/", import.meta.url),
): string[] {
  const manifest = JSON.parse(
    readFileSync(new URL(".vite/manifest.json", dist), "utf8"),
  ) as Manifest;
  const entry = manifest["index.html"];
  assert.equal(entry?.isEntry, true, "Entrada HTML ausente do manifesto");

  function closure(includeDynamic: boolean): Set<string> {
    const seen = new Set<string>();
    const pending = ["index.html"];
    while (pending.length) {
      const key = pending.pop()!;
      if (seen.has(key)) continue;
      seen.add(key);
      const chunk = manifest[key];
      if (!chunk) throw new Error(`Import sem chunk no manifesto: ${key}`);
      pending.push(...(chunk.imports ?? []));
      if (includeDynamic) pending.push(...(chunk.dynamicImports ?? []));
    }
    return seen;
  }

  const initial = new Set(
    [...closure(false)].map((key) => manifest[key]!.file),
  );
  const reachable = closure(true);
  const modules = [
    "AdminLayout",
    "AdminReviewPage",
    "AdminPostPage",
    "AdminReportsPage",
    "AdminAuditPage",
  ];
  const files = modules.map((name) => {
    const source = `src/components/admin/${name}.tsx`;
    const found = Object.entries(manifest).filter(
      ([key, chunk]) => key === source || chunk.src === source,
    );
    assert.equal(found.length, 1, `Entrada dinâmica do módulo ${name}`);
    const [key, chunk] = found[0]!;
    assert.equal(
      chunk.isDynamicEntry,
      true,
      `${name} não é uma entrada dinâmica`,
    );
    assert.equal(
      initial.has(chunk.file),
      false,
      `${name} no fecho dos imports estáticos de index.html`,
    );
    assert.equal(
      reachable.has(key),
      true,
      `${name} não alcançável por import dinâmico`,
    );
    assert.ok(
      statSync(new URL(chunk.file, dist)).isFile(),
      `${name} sem ficheiro no build`,
    );
    return `/${chunk.file}`;
  });
  assert.equal(
    new Set(files).size,
    modules.length,
    "Cinco entradas administrativas distintas",
  );
  return files;
}
