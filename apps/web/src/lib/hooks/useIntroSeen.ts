const KEY = "cc:introSeen";
const VIDEO_PATH = "/intro.mp4";

export function hasSeenIntro(): boolean {
  return localStorage.getItem(KEY) === "1";
}

export function markIntroSeen(): void {
  localStorage.setItem(KEY, "1");
}

async function isIntroVideoAvailable(): Promise<boolean> {
  try {
    const res = await fetch(VIDEO_PATH, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Só deve mostrar o intro se (a) o utilizador nunca viu E (b) o ficheiro
 * do vídeo existe. Se o ficheiro ainda não estiver bundled, salta.
 */
export async function shouldShowIntro(): Promise<boolean> {
  if (hasSeenIntro()) return false;
  return isIntroVideoAvailable();
}
