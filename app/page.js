import SiteHeader from "@/components/SiteHeader";
import SampleStudio from "@/components/SampleStudio";
import MultiUploadDropzone from "@/components/MultiUploadDropzone";
import SubscribeButton from "@/components/SubscribeButton";

const plans = [
  ["pro-monthly", "Monthly", "250 credits", "$10 / month"],
  ["creator-pack", "Creator pack", "250 credits", "$12 once"],
  ["studio-pack", "Studio pack", "750 credits", "$30 once"],
];

export default function Home() {
  return (
    <div className="cut-page">
      <SiteHeader />
      <main>
        <div className="cut-intro">
          <div className="cut-copy">
            <h1>Background <br />removal<span>.</span></h1>
            <p>Isolate a subject, refine its edges and export it on transparency or white.</p>
            <a className="cut-action" href="#demo">Choose images <span aria-hidden="true">↗</span></a>
          </div>
          <SampleStudio />
        </div>
        <section className="cut-upload" id="demo">
          <div><h2>Start a batch</h2><p>Choose up to ten JPG or PNG files. Set the output for each image before processing.</p></div>
          <MultiUploadDropzone />
        </section>
        <section id="features" className="cut-section">
          <h2>Output controls</h2>
          <dl className="cut-specs">
            <div><dt>Quality</dt><dd>Preview or full resolution</dd></div>
            <div><dt>Background</dt><dd>Transparent or solid white</dd></div>
            <div><dt>Retouch</dt><dd>Erase and restore brush</dd></div>
          </dl>
        </section>
        <section id="how-it-works" className="cut-section">
          <h2>How it works</h2><p>The server segments each subject. Review the mask, touch up an edge and download the finished PNG or JPG.</p>
        </section>
        <section id="pricing" className="cut-section">
          <h2>Credits</h2>
          <div className="cut-price-list">{plans.map(([key, name, credits, price]) => (
            <div key={key}><h3>{name}</h3><span>{credits}</span><SubscribeButton priceKey={key} label={price} variant="outline" /></div>
          ))}</div>
        </section>
        <section id="faq" className="cut-section">
          <h2>Questions</h2>
          <div><details><summary>When do I sign in?</summary><p>Compare the sample photos here. Sign in with Google to process your files and manage your credits.</p></details>
            <details><summary>Which format keeps transparency?</summary><p>Use PNG for transparency. JPG exports use a solid background.</p></details></div>
        </section>
      </main>
    </div>
  );
}
