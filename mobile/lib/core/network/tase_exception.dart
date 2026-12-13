class TaseException implements Exception {
  TaseException(this.message, {this.frozen = false, this.password = false});

  final String message;
  final bool frozen;
  final bool password;

  @override
  String toString() => message;
}
