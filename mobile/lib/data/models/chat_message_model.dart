class ChatMessageModel {
  final String sender; // 'user' or 'ai'
  final String text;
  final String urgency; // 'unknown', 'yellow', 'red'
  final bool isEmergency;
  final List<String> citations;
  final DateTime timestamp;

  ChatMessageModel({
    required this.sender,
    required this.text,
    this.urgency = 'unknown',
    this.isEmergency = false,
    this.citations = const [],
    DateTime? timestamp,
  }) : timestamp = timestamp ?? DateTime.now();

  bool get isUser => sender == 'user';
}
