"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Preview = { phase: "loading" } | { phase: "ready"; html: string } | { phase: "error"; message: string };

export function useOrderPrintPreview() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const generation = useRef(0);
  function openPreview() {
    const request = ++generation.current;
    setPreview({ phase: "loading" });
    return {
      show: (html: string) => {
        if (generation.current === request) setPreview({ phase: "ready", html });
      },
      fail: (message: string) => {
        if (generation.current === request) setPreview({ phase: "error", message });
      },
    };
  }
  function closePreview() {
    ++generation.current;
    setPreview(null);
  }
  return { openPreview, preview, closePreview };
}

export function OrderPrintPreview({ preview, close }: { preview: Preview; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [frameReady, setFrameReady] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);
  return createPortal(
    <dialog ref={dialog} aria-label="Visualização da ficha de produção"
      onCancel={event => { event.preventDefault(); close(); }}
      className="m-auto h-[100dvh] max-h-none w-full max-w-none overflow-hidden border-0 bg-white p-0 text-[#202416] backdrop:bg-black/70 sm:h-[92dvh] sm:max-w-4xl sm:rounded-xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9ddcb] bg-[#f0f2e7] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button type="button" autoFocus onClick={close} className="min-h-11 rounded-lg border border-[#6c722d] px-3 font-semibold text-[#4c5324]">← Voltar ao pedido</button>
          <button type="button" disabled={!frameReady || preview.phase !== "ready"} onClick={() => frame.current?.contentWindow?.print()}
            className="min-h-11 rounded-lg bg-[#fa5a0d] px-3 font-semibold text-black disabled:opacity-40">Imprimir ficha</button>
        </div>
        {preview.phase === "loading" && <p role="status" className="p-4">Preparando ficha de produção…</p>}
        {preview.phase === "error" && <p role="alert" className="p-4">{preview.message}</p>}
        {preview.phase === "ready" && <iframe ref={frame} title="Ficha de produção" srcDoc={preview.html}
          onLoad={() => setFrameReady(true)} className="min-h-0 w-full flex-1 border-0" />}
      </div>
    </dialog>,
    document.body,
  );
}
