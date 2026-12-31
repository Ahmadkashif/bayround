import type { Metadata } from "next";
import { Walk } from "@/client/walk";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Walk" };
export default async function Page() {
  await pageWorkspace();
  return <><div className="stack"><h1>Walk your cards</h1><p>Hold the phone straight above the card so you see all four edges, and fill the frame. Turn a little if light shines back at you from the glue. Then go on to the next card.</p></div><Walk /></>;
}
