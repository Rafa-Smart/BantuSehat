import Image from "next/image";

export type BinoPose =
  | "avatar"
  | "waving"
  | "checklist"
  | "clipboard"
  | "angry"
  | "book"
  | "chat"
  | "check"
  | "doctor"
  | "first-aid"
  | "happy"
  | "heart"
  | "idle"
  | "lab"
  | "laptop"
  | "loading"
  | "phone"
  | "sad"
  | "search"
  | "sleep"
  | "smile"
  | "surprised"
  | "thinking"
  | "water";

const poseFiles: Record<BinoPose, string> = {
  avatar: "bino-melambai-v2",
  waving: "bino-melambai-v2",
  checklist: "bino-mencatat",
  clipboard: "bino-mencatat",
  angry: "bino-bingung",
  book: "bino-mencatat",
  chat: "bino-laptop",
  check: "bino-jempol",
  doctor: "bino-jempol",
  "first-aid": "bino-p3k",
  happy: "bino-jempol",
  heart: "bino-peluk-hati",
  idle: "bino-melambai-v2",
  lab: "bino-kaca-pembesar",
  laptop: "bino-laptop",
  loading: "bino-berpikir",
  phone: "bino-melambai-v2",
  sad: "bino-bingung",
  search: "bino-kaca-pembesar",
  sleep: "bino-blink",
  smile: "bino-jempol",
  surprised: "bino-ide",
  thinking: "bino-berpikir",
  water: "bino-peluk-hati",
};

export interface BinoMascotProps {
  pose?: BinoPose;
  alt?: string;
  className?: string;
  sizes?: string;
  preload?: boolean;
}

export function BinoMascot({
  pose = "waving",
  alt = "",
  className = "",
  sizes = "160px",
  preload = false,
}: BinoMascotProps) {
  return (
    <Image
      src={`/mascot/three-d/${poseFiles[pose]}.png`}
      width={400}
      height={540}
      alt={alt}
      sizes={sizes}
      preload={preload}
      className={`select-none object-contain ${className}`}
      draggable={false}
    />
  );
}
