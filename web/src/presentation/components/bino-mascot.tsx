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
  avatar: "smile",
  waving: "wave",
  checklist: "clipboard",
  clipboard: "clipboard",
  angry: "angry",
  book: "book",
  chat: "chat",
  check: "check",
  doctor: "doctor",
  "first-aid": "first-aid",
  happy: "happy",
  heart: "heart",
  idle: "idle",
  lab: "lab",
  laptop: "laptop",
  loading: "loading",
  phone: "phone",
  sad: "sad",
  search: "search",
  sleep: "sleep",
  smile: "smile",
  surprised: "surprised",
  thinking: "thinking",
  water: "water",
};

export interface BinoMascotProps {
  pose?: BinoPose;
  alt?: string;
  className?: string;
  sizes?: string;
  preload?: boolean;
  staticPose?: boolean;
}

export function BinoMascot({
  pose = "waving",
  alt = "",
  className = "",
  sizes = "160px",
  preload = false,
  staticPose = false,
}: BinoMascotProps) {
  return (
    <Image
      src={
        staticPose
          ? `/mascot/onboarding-static/${poseFiles[pose]}.svg`
          : `/mascot/animated/${poseFiles[pose]}.svg`
      }
      width={320}
      height={330}
      alt={alt}
      sizes={sizes}
      preload={preload}
      unoptimized
      className={`select-none object-contain ${className}`}
      draggable={false}
    />
  );
}
