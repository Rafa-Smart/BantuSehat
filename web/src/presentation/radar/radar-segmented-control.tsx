import {
  GlassSegmentedControl,
  type SegmentItem,
} from '@/presentation/components/glass-segmented-control';

export interface RadarSegmentedControlProps {
  selectedIndex: number;
  onChanged: (index: number) => void;
  facilitiesCount?: number;
  medicinesCount?: number;
  className?: string;
}

export function RadarSegmentedControl({
  selectedIndex,
  onChanged,
  facilitiesCount,
  medicinesCount,
  className = '',
}: RadarSegmentedControlProps) {
  const items: SegmentItem[] = [
    {
      label:
        typeof facilitiesCount === 'number'
          ? `Radar Faskes (${facilitiesCount})`
          : 'Radar Faskes',
    },
    {
      label:
        typeof medicinesCount === 'number'
          ? `Direktori Obat BPOM (${medicinesCount})`
          : 'Direktori Obat BPOM',
    },
  ];

  return (
    <div className={`w-full max-w-md mx-auto mb-6 ${className}`}>
      <GlassSegmentedControl
        items={items}
        selectedIndex={selectedIndex}
        onChanged={onChanged}
      />
    </div>
  );
}
