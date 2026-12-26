const KEY = "cc:introSeen";
const VIDEO_PATH = "/intro.mp4";

export function hasSeenIntro(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function markIntroSeen(): void {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // A indisponibilidade do armazenamento não deve impedir a entrada.
  }
}

/** Apenas verifica a disponibilidade; nunca descarrega o vídeo nesta etapa. */
export async function shouldShowIntro(): Promise<boolean> {
  if (hasSeenIntro() || !navigator.onLine) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    return false;
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  if (connection?.saveData) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(VIDEO_PATH, {
      method: "HEAD",
      signal: controller.signal,
    });
    // Vite/SPA pode devolver index.html com 200 quando o vídeo não existe.
    return (
      res.ok && (res.headers.get("content-type") ?? "").startsWith("video/")
    );
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
