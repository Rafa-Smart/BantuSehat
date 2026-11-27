import { describe, expect, it } from 'vitest';
import {
  BINO_ONBOARDING_STEPS,
  BinoOnboardingExperience,
} from '@/presentation/onboarding/bino-onboarding-experience';
import { render } from '../helpers/render';

describe('Web BinoOnboardingExperience', () => {
  it('defines 5 Bino mascot steps covering welcome, triage, scanner, radar, and privacy', () => {
    expect(BINO_ONBOARDING_STEPS).toHaveLength(5);
    expect(BINO_ONBOARDING_STEPS.map((s) => s.pose)).toEqual([
      'waving',
      'doctor',
      'lab',
      'first-aid',
      'clipboard',
    ]);
  });

  it('renders distinct Desktop split-screen and Mobile Web compact containers with SOS 119 and Login CTAs', () => {
    const res = render(<BinoOnboardingExperience />);

    expect(res.html).toContain('data-testid="onboarding-desktop"');
    expect(res.html).toContain('data-testid="onboarding-mobile-web"');
    expect(res.hasText('Halo, aku Bino!')).toBe(true);
    expect(res.html).toContain('/mascot/onboarding-static/wave.svg');
    expect(res.html).toContain('/masuk');
    expect(res.html).toContain('/sos');
  });
});
