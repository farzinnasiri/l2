import { useEffect } from "react";

export const useFocusEffect = (effect: () => void | (() => void)) => useEffect(effect, [effect]);
