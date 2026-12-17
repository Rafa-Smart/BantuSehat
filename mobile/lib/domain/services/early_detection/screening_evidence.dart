part 'vision_hearing_evidence.dart';
part 'cognitive_motor_evidence.dart';
part 'measurement_evidence.dart';

enum EvidenceTopic {
  visualAcuity,
  advancedVision,
  radialLines,
  colorVision,
  hearing,
  cognitive,
  motor,
  handTremor,
  pulse,
  bloodPressure,
  glucose,
  anthropometry,
  fetalMovement,
}

class ScreeningSource {
  const ScreeningSource(this.name, this.url, this.finding);

  final String name;
  final String url;
  final String finding;
}

class ScreeningEvidence {
  const ScreeningEvidence({
    required this.title,
    required this.rationale,
    required this.data,
    required this.limitations,
    required this.sources,
  });

  final String title;
  final String rationale;
  final String data;
  final String limitations;
  final List<ScreeningSource> sources;
}

ScreeningEvidence screeningEvidence(EvidenceTopic topic) => switch (topic) {
  EvidenceTopic.visualAcuity => _visualAcuity,
  EvidenceTopic.advancedVision => _advancedVision,
  EvidenceTopic.radialLines => _radialLines,
  EvidenceTopic.colorVision => _colorVision,
  EvidenceTopic.hearing => _hearing,
  EvidenceTopic.cognitive => _cognitive,
  EvidenceTopic.motor => _motor,
  EvidenceTopic.handTremor => _handTremor,
  EvidenceTopic.pulse => _pulse,
  EvidenceTopic.bloodPressure => _bloodPressure,
  EvidenceTopic.glucose => _glucose,
  EvidenceTopic.anthropometry => _anthropometry,
  EvidenceTopic.fetalMovement => _fetalMovement,
};
