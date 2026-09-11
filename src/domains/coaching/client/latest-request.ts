export function createLatestRequestGate() {
  let latest = 0;

  return {
    start() {
      const id = ++latest;
      return {
        isCurrent() {
          return id === latest;
        },
      };
    },
    invalidate() {
      latest += 1;
    },
  };
}
