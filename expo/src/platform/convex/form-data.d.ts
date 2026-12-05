export {};

declare global {
  interface Request {
    formData(): Promise<FormData>;
  }
  interface FormData {
    delete(name: string): void;
    get(name: string): FormDataEntryValue | null;
    has(name: string): boolean;
    set(name: string, value: string | Blob, fileName?: string): void;
    forEach(callback: (value: FormDataEntryValue, key: string, parent: FormData) => void, thisArg?: unknown): void;
  }
}
