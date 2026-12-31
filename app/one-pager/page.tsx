import Link from "next/link";
import { product } from "@/lib/data";

export const metadata = { title: "One-page note: Cowork outreach agent (demo)" };
const fact = (id: string) => product.find((p) => p.id === id)!;
const Fact = ({ id }: { id: string }) => <>{fact(id).fact} <a href={fact(id).source} target="_blank" rel="noreferrer">Source</a></>;

export default function Page() {
  return (
    <>
      <h1>Indus Cowork for disputed case files</h1>
      <p className="lede">A one-page note the agent sends when someone asks for something in writing. It was written for this demo and is not an official Sarvam document.</p>
      <div className="prose">
        <section>
          <h2>What it does with one disputed file</h2>
          <p>Someone gives Cowork the file: the claim or loan record, the policy or product wording, and past letters. It would return four things.</p>
          <ul>
            <li><b>Timeline:</b> what happened and when, with the document behind each entry.</li>
            <li><b>Clause check:</b> each reason compared with the clause it relies on.</li>
            <li><b>Missing evidence:</b> what the file does not contain and who might have it.</li>
            <li><b>Draft decision note:</b> a starting point in plain language, with doubtful points marked.</li>
          </ul>
          <p><Link href="/sample">See a made-up loan complaint</Link> or <Link href="/sample?case=claim">a made-up health claim</Link>.</p>
        </section>
        <section>
          <h2>Where the officer decides</h2>
          <p>Cowork prepares and the officer decides. The officer checks the draft against the file, changes what is wrong, makes the decision and signs it. AI can state things the file does not support, so a pilot would log every statement in a draft that has no source.</p>
        </section>
        <section>
          <h2>Plans, hosting and security</h2>
          <ul>
            <li><b>Price:</b> <Fact id="P3" /></li>
            <li><b>Access and audit:</b> <Fact id="P4" /></li>
            <li><b>Certification:</b> <Fact id="P5" /></li>
            <li><b>Hosting:</b> <Fact id="P6" /></li>
            <li><b>DPDP:</b> <Fact id="P7" /></li>
          </ul>
        </section>
        <section>
          <h2>What is not yet known</h2>
          <ul>
            <li>How much time it would save. There is no measured figure.</li>
            <li>How accurate the drafts are on your own files.</li>
            <li>Which hosting options apply to Cowork.</li>
            <li>What a company-wide licence would cost.</li>
          </ul>
          <p>A first session would use a made-up case built on your published wording, with no customer data.</p>
        </section>
      </div>
    </>
  );
}
