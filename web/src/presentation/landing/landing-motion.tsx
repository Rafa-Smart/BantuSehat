"use client";

import { useEffect } from "react";
import { initLanding } from "./landing-interactions";
import { initLandingStory } from "./landing-story";

export function LandingMotion() {
  useEffect(() => {
    const stopLanding = initLanding();
    const stopStory = initLandingStory();
    return () => {
      stopStory();
      stopLanding?.();
    };
  }, []);
  return null;
}
