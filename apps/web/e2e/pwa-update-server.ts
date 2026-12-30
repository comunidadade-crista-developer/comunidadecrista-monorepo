import { createServer, type Server } from "node:http";
import { mkdtemp, readFile, rm, open } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build, normalizePath } from "vite";
import { E2E_API_URL } from "./environment";

async function readRegularFile(path: string): Promise<Buffer | null> {
  const handle = await open(path, "r").catch(() => null);
  if (!handle) return null;
  try {
    return (await handle.stat()).isFile() ? await handle.readFile() : null;
  } finally {
    await handle.close();
  }
}

export const UPDATE_ORIGIN = "http://127.0.0.1:4175";
export const LOCK_PAGE = "/api/e11e-update-lock";
type Version = "A" | "B";
const root = fileURLToPath(new URL("../", import.meta.url));
const entry = normalizePath(resolve(root, "src/main.tsx"));

async function compile(outDir: string, version: Version) {
  // A marca é injectada no bundle durante a compilação, antes de generateSW.
  // Não editar o source nem o SW gerado, nem partilhar dist-e2e.
  await build({
    root,
    configFile: resolve(root, "vite.config.ts"),
    mode: "production",
    plugins: [
      {
        name: "e11e-build-identity",
        enforce: "pre",
        transform(code, id) {
          if (normalizePath(id) !== entry) return;
          return `${code}\ndocument.documentElement.dataset.e11eBuild = ${JSON.stringify(version)};\n`;
        },
      },
    ],
    build: { outDir, emptyOutDir: true },
  });
  return readFile(join(outDir, "sw.js"), "utf8");
}

const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

export async function startUpdateServer() {
  if (process.env.VITE_API_URL !== E2E_API_URL) {
    throw new Error("Build PWA recusado: API não é E2E.");
  }
  const temp = await mkdtemp(join(tmpdir(), "cc-e11e-pwa-"));
  let server: Server | undefined;
  let version: Version = "A";
  try {
    const swA = await compile(join(temp, "A"), "A");
    const swB = await compile(join(temp, "B"), "B");
    if (swA === swB) throw new Error("Os dois SW compilados são iguais.");
    server = createServer(async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      try {
        const pathname = decodeURIComponent(
          new URL(req.url ?? "/", UPDATE_ORIGIN).pathname,
        );
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.writeHead(405).end();
          return;
        }
        // Página sem React nem SyncManager. Fora do fallback de navegação SW.
        if (pathname === LOCK_PAGE) {
          res.writeHead(200, { "Content-Type": mime[".html"]! });
          res.end("<!doctype html><title>Outbox lock E2E</title>");
          return;
        }
        const dir = join(temp, version);
        let file = resolve(dir, `.${pathname}`);
        if (!file.startsWith(dir + sep) && file !== dir) {
          res.writeHead(404).end();
          return;
        }
        // Verificar e ler pelo mesmo descritor, sem janela entre as duas operações.
        let data = await readRegularFile(file);
        if (!data) {
          if (
            pathname.startsWith("/api/") ||
            extname(pathname) ||
            !req.headers.accept?.includes("text/html")
          ) {
            res.writeHead(404).end();
            return;
          }
          file = join(dir, "index.html");
          data = await readFile(file);
        }
        res.writeHead(200, {
          "Content-Type": mime[extname(file)] ?? "application/octet-stream",
        });
        res.end(req.method === "HEAD" ? undefined : data);
      } catch {
        res.writeHead(500).end();
      }
    });
    const listener = server;
    await new Promise<void>((ok, fail) => {
      listener.once("error", fail);
      listener.listen(4175, "127.0.0.1", ok);
    });
    return {
      reset: () => {
        version = "A";
      },
      activateB: () => {
        version = "B";
      },
      swA,
      swB,
      async close() {
        try {
          await new Promise<void>((ok, fail) => {
            listener.close((error) => (error ? fail(error) : ok()));
            listener.closeAllConnections();
          });
        } finally {
          await rm(temp, { recursive: true, force: true });
        }
      },
    };
  } catch (error) {
    if (server?.listening) {
      const listener = server;
      await new Promise<void>((done) => {
        listener.close(() => done());
        listener.closeAllConnections();
      });
    }
    await rm(temp, { recursive: true, force: true });
    throw error;
  }
}
