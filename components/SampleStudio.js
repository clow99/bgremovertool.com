"use client";

import { useState } from "react";
import BeforeAfterSlider from "./BeforeAfterSlider";

const examples = [
  { file: "portrait", name: "Portrait", alt: "Woman with a megaphone and sale sign" },
  { file: "truck", name: "Haul truck", alt: "Yellow haul truck" },
];

export default function SampleStudio() {
  const [selected, setSelected] = useState(0);
  const sample = examples[selected];
  return (
    <section className="cut-studio" id="examples" aria-label="Photo comparison">
      <BeforeAfterSlider key={sample.file} beforeImage={"/examples/" + sample.file + "-original.webp"}
        afterImage={"/examples/" + sample.file + "-cutout.webp"} alt={sample.alt} />
      <div className="cut-samples" role="group" aria-label="Example photographs">
        {examples.map((item, index) => (
          <button key={item.file} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.name}</button>
        ))}
      </div>
    </section>
  );
}
