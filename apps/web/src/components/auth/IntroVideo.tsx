import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../Button";
import { AuthorCredit } from "../layout/AuthorCredit";
import { useOnline } from "@/lib/hooks/useOnline";

export interface IntroVideoProps {
  src: string;
  onDone: () => void;
  poster?: string;
}

export function IntroVideo({ src, onDone, poster }: IntroVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const active = useRef(false);
  const lastTime = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [state, setState] = useState<"ready" | "playing" | "failed">("ready");
  const online = useOnline();

  function clearWatchdog() {
    clearTimeout(timer.current);
    timer.current = undefined;
  }

  function stop() {
    active.current = false;
    clearWatchdog();
    const video = videoRef.current;
    if (video?.hasAttribute("src")) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  }

  function fail() {
    if (!active.current) return;
    stop();
    setState("failed");
  }

  function watchProgress() {
    if (!active.current || timer.current !== undefined) return;
    timer.current = setTimeout(fail, 10_000);
  }

  function recordProgress() {
    const video = videoRef.current;
    if (!video || video.paused) return;
    if (video.currentTime !== lastTime.current) {
      lastTime.current = video.currentTime;
      clearWatchdog();
    }
    watchProgress();
  }

  function start() {
    const video = videoRef.current;
    if (!video || !online || active.current) return;
    active.current = true;
    lastTime.current = 0;
    setState("playing");
    video.hidden = false;
    video.src = src;
    watchProgress();
    // play() deve ocorrer dentro do gesto, antes de qualquer await.
    void video.play().catch(fail);
    skipButton.current?.focus();
  }

  function finish() {
    stop();
    onDone();
  }

  useEffect(() => {
    const video = videoRef.current;
    return () => {
      active.current = false;
      clearTimeout(timer.current);
      timer.current = undefined;
      if (video?.hasAttribute("src")) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
    };
  }, []);
  useEffect(() => {
    if (state === "failed") skipButton.current?.focus();
  }, [state]);

  return (
    <main className="auth-layout bg-[color:var(--color-bg)] flex flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <h1 className="font-serif text-[length:var(--fs-2xl)]">
        Comunidade Cristã
      </h1>
      <video
        ref={videoRef}
        poster={poster}
        preload="none"
        playsInline
        controls
        hidden={state !== "playing"}
        aria-label="Vídeo de apresentação da Comunidade Cristã"
        onEnded={finish}
        onError={fail}
        onPlay={watchProgress}
        onWaiting={watchProgress}
        onPlaying={watchProgress}
        onTimeUpdate={recordProgress}
        onPause={clearWatchdog}
        className="w-full max-w-3xl max-h-[60dvh] object-contain rounded-[var(--radius-lg)] bg-black"
      />
      {state === "ready" && (
        <>
          <img src="/favicon.png" alt="" className="h-16 w-16" />
          <p>Conhece o projecto Comunidade Cristã.</p>
          <Button onClick={start} disabled={!online}>
            <Play size={18} aria-hidden /> Ver apresentação
          </Button>
        </>
      )}
      {!online && (
        <p role="status">
          Sem ligação à Internet. Podes continuar sem ver o vídeo.
        </p>
      )}
      {state === "failed" && (
        <p role="status">
          Não foi possível reproduzir o vídeo. Podes continuar para a aplicação.
        </p>
      )}
      <Button ref={skipButton} variant="secondary" onClick={finish}>
        {state === "failed" ? "Continuar" : "Saltar introdução"}
      </Button>
      <footer className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
        <AuthorCredit />
      </footer>
    </main>
  );
}
