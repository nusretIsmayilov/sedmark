/* eslint-disable @next/next/no-img-element */
import { imageUrl } from "@/lib/format";

export const Avatar = ({ name, path, size = 24, bucket }: { name: string; path?: string | null; size?: number; bucket?: "avatars" }) => (
  <span className="ava" style={{ width: size, height: size, fontSize: size * 0.45 }}>{path ? <img src={imageUrl(path, bucket)} alt="" /> : name.trim().charAt(0).toLocaleUpperCase("az")}</span>
);
