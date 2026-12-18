export type DishPhotoLookup = Record<string, string | null>;

export type DishPhotoRequestOptions = {
  /** Background pass that asks the free LLM for better search phrases. */
  deep?: boolean;
};

async function requestChunk(
  names: string[],
  deep: boolean,
): Promise<DishPhotoLookup> {
  try {
    const response = await fetch("/api/dish-photos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(deep ? { names, deep: true } : { names }),
    });
    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean;
      results?: DishPhotoLookup;
    } | null;
    if (!response.ok || !payload?.ok || !payload.results) return {};
    return payload.results;
  } catch {
    return {};
  }
}

/**
 * Look up dish photos in small chunks, calling onChunk as each chunk lands so
 * the UI can show found photos progressively. Deep lookups (LLM assisted) use
 * smaller chunks because each one can take several seconds.
 */
export async function requestDishPhotos(
  names: string[],
  onChunk?: (results: DishPhotoLookup) => void,
  options: DishPhotoRequestOptions = {},
): Promise<DishPhotoLookup> {
  const deep = options.deep === true;
  const unique = [
    ...new Set(
      names
        .map((name) => name.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ];
  const chunkSize = deep ? 4 : 8;
  const chunks: string[][] = [];
  for (let index = 0; index < unique.length; index += chunkSize) {
    chunks.push(unique.slice(index, index + chunkSize));
  }
  const all: DishPhotoLookup = {};
  let cursor = 0;

  const worker = async () => {
    while (cursor < chunks.length) {
      const chunk = chunks[cursor];
      cursor += 1;
      const part = await requestChunk(chunk, deep);
      Object.assign(all, part);
      onChunk?.(part);
    }
  };

  await Promise.all([worker(), worker()]);
  return all;
}
