class Money {
  const Money({required this.amount, required this.currencyCode});

  final String amount;
  final String currencyCode;

  String get label {
    final value = double.tryParse(amount);
    if (value == null) return '$amount $currencyCode';
    return '$currencyCode ${value.toStringAsFixed(2)}';
  }

  factory Money.fromJson(Map<String, dynamic>? json) {
    return Money(
      amount: json?['amount'] as String? ?? '0',
      currencyCode: json?['currencyCode'] as String? ?? '',
    );
  }
}
