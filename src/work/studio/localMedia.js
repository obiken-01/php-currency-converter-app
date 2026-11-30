/** Picked files kept for the session by server file id, so the trim player can play them. */
export function createLocalMedia() {
  const files = new Map();
  return {
    remember: (fileId, file) => {
      if (fileId != null && file) files.set(fileId, file);
    },
    get: (fileId) => files.get(fileId) ?? null,
    forget: (fileId) => {
      files.delete(fileId);
    },
    clear: () => files.clear(),
  };
}

export const localMedia = createLocalMedia();
