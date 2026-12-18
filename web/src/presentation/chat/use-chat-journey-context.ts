'use client';

import { useState } from 'react';
import { buildScreeningContextForChat } from '@/domain/entities/clinical-journey-views';
import { useActiveJourney } from '@/presentation/journey/use-active-journey';

export function useChatJourneyContext() {
  const activeJourney = useActiveJourney();
  const [useJourneyContext, setUseJourneyContext] = useState(true);
  const activeScreeningContext = useJourneyContext
    ? buildScreeningContextForChat(activeJourney)
    : undefined;
  const activeSoapRecordId = useJourneyContext ? activeJourney?.soapRecordId : undefined;

  return {
    activeJourney,
    activeScreeningContext,
    activeSoapRecordId,
    releaseJourneyContext: () => setUseJourneyContext(false),
  };
}
