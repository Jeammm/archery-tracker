import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { Face } from "@/types/session";

let cache: Promise<Face[]> | null = null;

const loadFaces = () => {
  cache ??= api.get<Face[]>("/faces").then((res) => res.data);
  cache.catch(() => (cache = null));
  return cache;
};

/** The built-in target faces; fetched once per page load. */
export const useFaces = () => {
  const [faces, setFaces] = useState<Face[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let active = true;
    loadFaces()
      .then((data) => active && setFaces(data))
      .catch((e) => active && setError(e));
    return () => {
      active = false;
    };
  }, []);
  return { faces, error };
};

export const useFace = (faceId: string | undefined) => {
  const { faces, error } = useFaces();
  return { face: faces?.find((f) => f.id === faceId) ?? null, faces, error };
};
