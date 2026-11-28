"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";

export default function Scanner({ onScan }: { onScan: (token: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState(false);

  async function start() {
    setError("");
    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: "environment" } },
        videoRef.current!,
        (result) => {
          if (result) {
            controls.stop();
            setActive(false);
            onScan(result.getText());
          }
        }
      );
      controlsRef.current = controls;
      setActive(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось включить камеру");
    }
  }

  useEffect(() => () => { controlsRef.current?.stop(); }, []);

  return (
    <div>
      <video ref={videoRef} muted playsInline />
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button type="button" onClick={start} disabled={active}>{active ? "Сканирование…" : "Сканировать камерой"}</button>
        <button type="button" className="secondary" onClick={() => { controlsRef.current?.stop(); setActive(false); }}>Остановить</button>
      </div>
      {error ? <p className="err">{error}</p> : null}
      <p className="small muted">Нужен HTTPS и разрешение камеры. Можно ввести данные вручную ниже.</p>
    </div>
  );
}
