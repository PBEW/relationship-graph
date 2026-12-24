import {
  Ban,
  Gem,
  Handshake,
  Heart,
  HeartCrack,
  House,
  MicOff,
  Shield,
  Star,
  Swords,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

/**
 * The icons a relationship type can carry, by the name stored in the database,
 * with a Thai name for screen readers. A Map, so a custom name such as
 * "constructor" stays unknown.
 */
export const RELATIONSHIP_ICONS = new Map<string, { Icon: LucideIcon; label: string }>([
  ["users", { Icon: Users, label: "คนสองคน" }],
  ["users-round", { Icon: UsersRound, label: "กลุ่มคน" }],
  ["heart", { Icon: Heart, label: "หัวใจ" }],
  ["heart-crack", { Icon: HeartCrack, label: "หัวใจสลาย" }],
  ["handshake", { Icon: Handshake, label: "จับมือ" }],
  ["gem", { Icon: Gem, label: "เพชร" }],
  ["swords", { Icon: Swords, label: "ดาบไขว้" }],
  ["ban", { Icon: Ban, label: "ห้าม" }],
  ["mic-off", { Icon: MicOff, label: "ปิดไมค์" }],
  ["shield", { Icon: Shield, label: "โล่" }],
  ["home", { Icon: House, label: "บ้าน" }],
  ["star", { Icon: Star, label: "ดาว" }],
]);
