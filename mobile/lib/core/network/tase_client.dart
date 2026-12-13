import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

import '../config.dart';
import 'tase_exception.dart';

final taseClientProvider = Provider<TaseClient>((ref) => TaseClient());

class TaseClient {
  TaseClient({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;
  String? unlockToken;

  Future<void> unlock(String password) async {
    final json = await post('/api/mobile/v1/unlock', {'password': password});
    final token = json['token'] as String? ?? '';
    unlockToken = token.isEmpty ? null : token;
  }

  Future<Map<String, dynamic>> get(String path) async {
    final response = await _client.get(_uri(path), headers: _headers);
    return _decode(response);
  }

  Future<Map<String, dynamic>> post(String path, Map<String, dynamic> body) async {
    final response = await _client.post(
      _uri(path),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _decode(response);
  }

  Uri _uri(String path) {
    final uri = Uri.parse('$apiBase$path');
    if (shopDomain.isEmpty) return uri;
    return uri.replace(queryParameters: {...uri.queryParameters, 'shop': shopDomain});
  }

  Map<String, String> get _headers {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final token = unlockToken;
    if (token != null && token.isNotEmpty) headers['x-tase-unlock'] = token;
    return headers;
  }

  Map<String, dynamic> _decode(http.Response response) {
    final json = response.body.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400) {
      throw TaseException(
        json['error'] as String? ?? 'Request failed (${response.statusCode})',
        frozen: json['access'] == 'frozen' || response.statusCode == 403,
        password: json['password'] == true,
      );
    }
    return json;
  }
}
