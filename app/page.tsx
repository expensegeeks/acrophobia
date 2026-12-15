import { permanentRedirect as redirect } from "next/navigation";

type Params = Record<string, string | string[] | undefined>;

export default async function Home({ searchParams }: { searchParams: Promise<Params> }) {
  const { room, multiplayer } = await searchParams;
  if (typeof room === "string" && /^[a-z2-9]{6}$/i.test(room)) {
    redirect("/arcade/?room=" + room.toUpperCase());
  }
  redirect(multiplayer === "1" ? "/arcade/?multiplayer=1" : "/arcade/");
}
