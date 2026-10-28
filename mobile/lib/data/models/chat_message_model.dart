class ChatMessageModel {
  final String sender; // 'user' or 'ai'
  final String text;
  final String urgency; // 'green', 'yellow', 'red'
  final bool isEmergency;
  final List<String> citations;
  final DateTime timestamp;

  ChatMessageModel({
    required this.sender,
    required this.text,
    this.urgency = 'green',
    this.isEmergency = false,
    this.citations = const [],
    DateTime? timestamp,
  }) : timestamp = timestamp ?? DateTime.now();

  bool get isUser => sender == 'user';
}
