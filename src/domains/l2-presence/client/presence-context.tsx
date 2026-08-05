"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  CoachSurfaceRef,
  OmnipresentCoachExperience,
  OpenL2CoachRequest,
} from "@/domains/l2-presence/model";

type Registration = {
  order: number;
  experience: OmnipresentCoachExperience;
};

type Activation = OpenL2CoachRequest & { id: number };

type RegistrationHandle = {
  update: (experience: OmnipresentCoachExperience) => void;
  unregister: () => void;
};

type L2PresenceValue = {
  experience: OmnipresentCoachExperience | null;
  surface: CoachSurfaceRef | null;
  activation: Activation | null;
  register: (experience: OmnipresentCoachExperience) => RegistrationHandle;
  open: (request?: OpenL2CoachRequest) => void;
};

const L2PresenceContext = createContext<L2PresenceValue | null>(null);

export function L2PresenceProvider({ children }: { children: ReactNode }) {
  const registrations = useRef(new Map<symbol, Registration>());
  const nextOrder = useRef(0);
  const nextActivationId = useRef(0);
  const [experience, setExperience] = useState<OmnipresentCoachExperience | null>(null);
  const [activation, setActivation] = useState<Activation | null>(null);
  const [surfaceOverride, setSurfaceOverride] = useState<CoachSurfaceRef | null>(null);

  const selectActive = useCallback(() => {
    const active = [...registrations.current.values()]
      .sort((left, right) => right.order - left.order)[0]?.experience ?? null;
    setExperience(active);
    setSurfaceOverride(null);
    setActivation(null);
  }, []);

  const register = useCallback((nextExperience: OmnipresentCoachExperience): RegistrationHandle => {
    const token = Symbol(nextExperience.scopeKey);
    nextOrder.current += 1;
    registrations.current.set(token, { order: nextOrder.current, experience: nextExperience });
    selectActive();
    return {
      update(updatedExperience) {
        const registration = registrations.current.get(token);
        if (!registration) return;
        registration.experience = updatedExperience;
        selectActive();
      },
      unregister() {
        if (!registrations.current.delete(token)) return;
        selectActive();
      },
    };
  }, [selectActive]);

  const open = useCallback((request: OpenL2CoachRequest = {}) => {
    nextActivationId.current += 1;
    if (request.surface) setSurfaceOverride(request.surface);
    setActivation({ ...request, id: nextActivationId.current });
  }, []);

  const value = useMemo<L2PresenceValue>(() => ({
    experience,
    surface: surfaceOverride ?? experience?.surface ?? null,
    activation,
    register,
    open,
  }), [activation, experience, open, register, surfaceOverride]);

  return <L2PresenceContext.Provider value={value}>{children}</L2PresenceContext.Provider>;
}

function usePresenceContext() {
  const context = useContext(L2PresenceContext);
  if (!context) throw new Error("L2 presence must be used inside L2PresenceProvider");
  return context;
}

export function useL2Surface(experience: OmnipresentCoachExperience | null) {
  const { register } = usePresenceContext();
  const registrationRef = useRef<RegistrationHandle | null>(null);

  useEffect(() => {
    if (!experience) {
      registrationRef.current?.unregister();
      registrationRef.current = null;
      return;
    }

    if (registrationRef.current) {
      registrationRef.current.update(experience);
    } else {
      registrationRef.current = register(experience);
    }
  }, [experience, register]);

  useEffect(() => () => {
    registrationRef.current?.unregister();
    registrationRef.current = null;
  }, []);
}

export function useL2Coach() {
  const { open } = usePresenceContext();
  return useMemo(() => ({ open }), [open]);
}

export function useActiveL2Surface() {
  const { experience, surface, activation } = usePresenceContext();
  return { experience, surface, activation };
}
