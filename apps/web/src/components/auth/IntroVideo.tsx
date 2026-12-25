import { SkipForward } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../Button";

export interface IntroVideoProps {
  src: string;
  onDone: () => void;
  poster?: string;
}

export function IntroVideo({ src, onDone, poster }: IntroVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [canSkip, setCanSkip] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setCanSkip(true), 3000);
    return () => clearTimeout(t);
  }, []);

  const handleDone = useCallback(() => {
    videoRef.current?.pause();
    onDone();
  }, [onDone]);

  if (failed) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center p-6">
        <div className="flex flex-col gap-4 items-center text-center">
          <p className="text-white text-[length:var(--fs-base)]">
            Não foi possível carregar o vídeo de introdução.
          </p>
          <Button onClick={handleDone}>Continuar</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay
        playsInline
        controls={false}
        onEnded={handleDone}
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
      {canSkip && (
        <button
          onClick={handleDone}
          className="absolute top-4 right-4 inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-black/60 text-white backdrop-blur hover:bg-black/80 text-[length:var(--fs-sm)] font-medium"
          aria-label="Saltar introdução"
          style={{ top: "calc(1rem + env(safe-area-inset-top))" }}
        >
          <SkipForward size={16} aria-hidden />
          Saltar
        </button>
      )}
    </div>
  );
}
