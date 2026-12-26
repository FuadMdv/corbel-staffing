import Image from "next/image";
import { clientPhoto } from "@/lib/photos";

type ClientPhotoProps = { clientId: string; width: number; height: number };

export const ClientPhoto = ({ clientId, width, height }: ClientPhotoProps) => (
  <Image className="client-photo" src={clientPhoto(clientId, width, height)} alt="" width={width} height={height} unoptimized />
);
