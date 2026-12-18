export type DishPhotoLookup = Record<string, string | null>;

const CHUNK_SIZE = 8;

async function requestChunk(names: string[]): Promise<DishPhotoLookup> {
  try {
    const response = await fetch("/api/dish-photos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names }),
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
 * the UI can show found photos progressively.
 */
export async function requestDishPhotos(
  names: string[],
  onChunk?: (results: DishPhotoLookup) => void,
): Promise<DishPhotoLookup> {
  const unique = [
    ...new Set(
      names
        .map((name) => name.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ];
  const chunks: string[][] = [];
  for (let index = 0; index < unique.length; index += CHUNK_SIZE) {
    chunks.push(unique.slice(index, index + CHUNK_SIZE));
  }
  const all: DishPhotoLookup = {};
  let cursor = 0;

  const worker = async () => {
    while (cursor < chunks.length) {
      const chunk = chunks[cursor];
      cursor += 1;
      const part = await requestChunk(chunk);
      Object.assign(all, part);
      onChunk?.(part);
    }
  };

  await Promise.all([worker(), worker()]);
  return all;
}
