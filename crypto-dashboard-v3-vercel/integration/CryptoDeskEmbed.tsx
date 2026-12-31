"use client";

import { useEffect, useRef } from "react";

export default function CryptoDeskEmbed() {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    function resize(event: MessageEvent) {
      const el = frame.current;
      if (!el || event.origin !== location.origin || event.source !== el.contentWindow) return;
      const value = event.data;
      if (value?.type !== "crypto-desk-height" || !Number.isInteger(value.height)) return;
      if (value.height >= 350 && value.height <= 12000) el.style.height = `${value.height}px`;
    }
    window.addEventListener("message", resize);
    return () => window.removeEventListener("message", resize);
  }, []);
  return (
    <section aria-label="BTC·ETH 상세 대시보드">
      <iframe
        ref={frame}
        src="/crypto.html?embed=1"
        title="BTC·ETH 상세 대시보드 및 비트코인 시나리오"
        loading="lazy"
        style={{ display: "block", width: "100%", height: 960, border: 0, borderRadius: 12, colorScheme: "dark" }}
      />
      <a href="/crypto.html">BTC·ETH 대시보드 전체 화면에서 열기</a>
    </section>
  );
}
