type AppStateListener = (state: string) => void;
const listeners = new Set<AppStateListener>();

export const AppState = {
  currentState: "active",
  addEventListener(_event: string, listener: AppStateListener) {
    listeners.add(listener);
    return { remove: () => { listeners.delete(listener); } };
  },
};

export function changeAppState(state: "active" | "background") {
  AppState.currentState = state;
  for (const listener of [...listeners]) listener(state);
}

export const Platform = { OS: "ios", select: <T>(options: { ios?: T; native?: T; default?: T }) => options.ios ?? options.native ?? options.default };
