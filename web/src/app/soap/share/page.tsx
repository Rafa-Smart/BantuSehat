import type { Metadata } from 'next';
import { SharedSoapScreen } from '@/presentation/soap/shared-soap-screen';

export const metadata: Metadata = { title: 'SOAP yang dibagikan | BantuSehat', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function SharedSoapPage() { return <SharedSoapScreen />; }
