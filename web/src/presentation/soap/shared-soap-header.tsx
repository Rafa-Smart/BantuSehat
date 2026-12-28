import './shared-soap-header.css';

interface SharedSoapHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  chips?: string[];
}

/** Kepala halaman dokumen SOAP yang dibagikan pasien (tautan atau QR). */
export function SharedSoapHeader({ eyebrow, title, description, chips = [] }: SharedSoapHeaderProps) {
  return (
    <header className="soap-share-hero">
      <span className="soap-share-hero__eyebrow"><span aria-hidden="true">✦</span>{eyebrow}</span>
      <h1 className="soap-share-hero__title">{title}</h1>
      <p className="soap-share-hero__desc">{description}</p>
      {chips.length > 0 && (
        <ul className="soap-share-hero__chips">
          {chips.map((chip) => <li key={chip} className="soap-share-hero__chip">{chip}</li>)}
        </ul>
      )}
    </header>
  );
}
