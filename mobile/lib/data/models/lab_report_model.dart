class LabTestItemModel {
  final String testName;
  final String loincCode;
  final double extractedValue;
  final String unit;
  final String status; // 'low', 'normal', 'high', 'panic'
  final String refRange;

  LabTestItemModel({
    required this.testName,
    required this.loincCode,
    required this.extractedValue,
    required this.unit,
    required this.status,
    required this.refRange,
  });

  factory LabTestItemModel.fromJson(Map<String, dynamic> json) {
    final value = json['extracted_value'];
    final refMin = json['ref_min'];
    final refMax = json['ref_max'];
    final testName = json['test_name'];
    final loincCode = json['loinc_code'];
    final unit = json['unit'];
    final status = json['status'];
    if (testName is! String ||
        testName.trim().isEmpty ||
        loincCode is! String ||
        loincCode.trim().isEmpty ||
        value is! num ||
        !value.toDouble().isFinite ||
        refMin is! num ||
        !refMin.toDouble().isFinite ||
        refMax is! num ||
        !refMax.toDouble().isFinite ||
        refMin > refMax ||
        unit is! String ||
        unit.trim().isEmpty ||
        status is! String ||
        !{'low', 'normal', 'high', 'panic'}.contains(status)) {
      throw const FormatException(
        'Respons LabScan tidak lengkap atau tidak valid.',
      );
    }
    return LabTestItemModel(
      testName: testName,
      loincCode: loincCode,
      extractedValue: value.toDouble(),
      unit: unit,
      status: status,
      refRange: '$refMin - $refMax $unit',
    );
  }
}

class LabScanResultModel {
  final List<LabTestItemModel> items;
  final String clinicalSummary;
  final List<String> citations;

  LabScanResultModel({
    required this.items,
    required this.clinicalSummary,
    this.citations = const [],
  });

  factory LabScanResultModel.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'];
    final summary = json['clinical_summary'];
    if (rawItems is! List || summary is! String || summary.trim().isEmpty) {
      throw const FormatException('Respons LabScan tidak lengkap.');
    }
    return LabScanResultModel(
      items: rawItems.map((e) {
        if (e is! Map<String, dynamic>) {
          throw const FormatException('Item LabScan tidak valid.');
        }
        return LabTestItemModel.fromJson(e);
      }).toList(),
      clinicalSummary: summary,
      citations: List<String>.from(json['citations'] ?? []),
    );
  }
}
