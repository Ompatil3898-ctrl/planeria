"use client";
import Image from "next/image";
import { useState } from "react";
export default function ProductPhoto({src,alt,className}:{src:string;alt:string;className:string}){
  const [failed,setFailed]=useState("");
  return <Image width={410} height={410} src={failed===src?"/catalog/group.webp":src} alt={alt}
    onError={()=>setFailed(src)} className={className} unoptimized/>;
}
