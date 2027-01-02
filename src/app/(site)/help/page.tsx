import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Help", description: "How to take a good photo of a sticky card, correct a count, set your lines and work without a signal.", alternates: { canonical: "/help" } };
export default function Page() {
  return (
    <article className="wrap prose">
      <h1>Help</h1>
      <h2 id="photo">Take a photo it can count</h2>
      <ul>
        <li>Hold the phone straight in front of the card, not at an angle.</li>
        <li>Come close, but leave a little space around all four edges. If the card touches the edge of the photo, we can&apos;t tell whether a part is missing.</li>
        <li>Tap the card on the screen so the phone focuses on it. Hold still.</li>
        <li>Turn so the sun or a lamp does not make a white patch on the glue.</li>
        <li>Wipe the lens. Greenhouse phones get dusty.</li>
        <li>Bend the card flat if it curls.</li>
      </ul>
      <h2 id="refused">It refused my photo</h2>
      <p>The message says why. Most often the card is too small in the photo or a part is cut off, so take it again. If the card is really all there, open the photo and drag the four handles to its corners. You can also choose &ldquo;Type the numbers&rdquo;.</p>
      <h2 id="correct">Correct a count</h2>
      <p>Open the count, choose the insect and tap it on the photo. Tap a ring to take it off. Use Zoom in for small ones, and Undo if you slip. With a keyboard, change the number beside each insect instead. If you save after someone else did, you are asked to reload, so no work is lost without you knowing.</p>
      <h2 id="days">Cards that stay up</h2>
      <p>Tick &ldquo;I am leaving the cards up&rdquo; on the walk page. Next time, only new insects count. If you mostly change cards, leave it off.</p>
      <h2 id="lines">Set your lines</h2>
      <p>Under More, then Lines and plan. There is no line that everyone agrees on. A good way to start is to watch the trend for some weeks, then set the line a bit under the level that gave you trouble. A single bay can have its own lines.</p>
      <h2 id="rising">Why is my bay not marked as rising?</h2>
      <p>With only two or three cards in a bay, a jump has to be big before we can tell it from chance. Five or more cards in a bay give a much clearer answer. <Link href="/method#rising">How we decide</Link></p>
      <h2 id="offline">No signal in the greenhouse</h2>
      <p>Open the Walk page once while you have a signal, on the phone you will use. After that it opens without one, and photos wait on the phone. Keep the page open when you are back in range until it says nothing is waiting. Don&apos;t clear your browser data before that.</p>
      <h2 id="labels">Labels to scan</h2>
      <p>Under Cards, choose Print labels. Put them on the post or the wire, not on the card. The phone&apos;s own camera reads them.</p>
      <h2 id="people">Add your team</h2>
      <p>Under More, then Workspace, an owner can invite people. Scouts take photos, check counts and finish tasks. Owners can also change bays, lines, people and the plan.</p>
      <h2 id="leave">Take your data with you</h2>
      <p>An owner can download everything under Workspace, photos included, and can delete the workspace there. That removes it for everyone.</p>
      <p>Still stuck? <Link href="/contact">Write to us</Link></p>
    </article>
  );
}
