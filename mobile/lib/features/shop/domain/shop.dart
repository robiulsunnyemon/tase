class Bootstrap {
  const Bootstrap({
    required this.name,
    required this.primaryColor,
    required this.logoUrl,
    required this.access,
    required this.configured,
    this.passwordRequired = false,
    this.passwordSet = false,
    this.font = 'Inter',
  });

  final String name;
  final String primaryColor;
  final String logoUrl;
  final String font;
  final String access;
  final bool configured;
  final bool passwordRequired;
  final bool passwordSet;

  bool get isFrozen => access == 'frozen';

  factory Bootstrap.fromJson(Map<String, dynamic> json) {
    return Bootstrap(
      name: json['name'] as String? ?? 'Tase',
      primaryColor: json['primaryColor'] as String? ?? '#111111',
      logoUrl: json['logoUrl'] as String? ?? '',
      access: json['access'] as String? ?? 'active',
      configured: json['configured'] as bool? ?? false,
      passwordRequired: json['passwordRequired'] as bool? ?? false,
      passwordSet: json['passwordSet'] as bool? ?? false,
      font: json['font'] as String? ?? 'Inter',
    );
  }
}
