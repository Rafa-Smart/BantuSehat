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
    return LabTestItemModel(
      testName: json['test_name'] ?? '',
      loincCode: json['loinc_code'] ?? '-',
      extractedValue: (json['extracted_value'] as num?)?.toDouble() ?? 0.0,
      unit: json['unit'] ?? '',
      status: json['status'] ?? 'normal',
      refRange: '${json['ref_min'] ?? '-'} - ${json['ref_max'] ?? '-'} ${json['unit'] ?? ''}',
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
    final rawItems = json['items'] as List<dynamic>? ?? [];
    return LabScanResultModel(
      items: rawItems.map((e) => LabTestItemModel.fromJson(e)).toList(),
      clinicalSummary: json['interpretation'] ?? 'Hasil normal dalam rentang rujukan.',
      citations: List<String>.from(json['citations'] ?? []),
    );
  }
}
