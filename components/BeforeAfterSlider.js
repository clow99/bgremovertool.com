"use client";

import { useState } from "react";
import Image from "next/image";

export default function BeforeAfterSlider({ beforeImage, afterImage, alt }) {
  const [split, setSplit] = useState(48);
  return (
    <div className="cut-compare" style={{ "--split": split + "%" }}>
      <Image src={afterImage} alt={alt + " with its background removed"} fill sizes="(min-width: 850px) 56vw, 100vw" priority />
      <div className="cut-original">
        <Image src={beforeImage} alt={alt + " before removal"} fill sizes="(min-width: 850px) 56vw, 100vw" priority />
      </div>
      <span className="cut-label cut-label-left">Original</span>
      <span className="cut-label cut-label-right">Cutout</span>
      <span className="cut-divider" aria-hidden="true"><b>↔</b></span>
      <input type="range" min="0" max="100" value={split}
        aria-label={"Compare original and cutout for " + alt}
        aria-valuetext={split + " percent original"}
        onChange={(event) => setSplit(Number(event.target.value))} />
    </div>
  );
}
