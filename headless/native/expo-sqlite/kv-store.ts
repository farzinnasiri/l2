const saved = new Map<string, string>();

const Storage = {
  getItemSync: (key: string) => saved.get(key) ?? null,
  setItemSync: (key: string, value: string) => { saved.set(key, value); },
  removeItemSync: (key: string) => { saved.delete(key); },
};
export default Storage;

export const eraseDevice = () => { saved.clear(); };
