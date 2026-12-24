import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

class AppColors {
  static const Color primary = Color(0xFF08267E);
  static const Color primaryDark = Color(0xFF051A57);
  static const Color primaryLight = Color(0xFFEEF2FF);
  static const Color primaryBorder = Color(0xFFC7D2FE);
  static const Color accentGold = Color(0xFFF59E0B);
  static const Color accentOrange = Color(0xFFEA580C);
  static const Color background = Color(0xFFF8FAFC);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color border = Color(0xFFE2E8F0);
  static const Color borderLight = Color(0xFFF1F5F9);
  static const Color textDark = Color(0xFF0F172A);
  static const Color textBody = Color(0xFF334155);
  static const Color textMuted = Color(0xFF64748B);
  static const Color textLight = Color(0xFF94A3B8);
  static const Color emerald = Color(0xFF10B981);
  static const Color emeraldDark = Color(0xFF059669);
  static const Color emeraldBg = Color(0xFFECFDF5);
  static const Color emeraldBorder = Color(0xFFA7F3D0);
  static const Color amber = Color(0xFFD97706);
  static const Color amberBg = Color(0xFFFFFBEB);
  static const Color amberBorder = Color(0xFFFDE68A);
  static const Color rose = Color(0xFFDC2626);
  static const Color roseBg = Color(0xFFFEF2F2);
  static const Color roseBorder = Color(0xFFFECACA);
}

String formatInr(num? amount, {int decimals = 2}) {
  final value = (amount ?? 0).toDouble();
  final pattern = decimals > 0 ? '#,##,##0.${'0' * decimals}' : '#,##,##0';
  final formatter = NumberFormat(pattern, 'en_IN');
  return '₹${formatter.format(value)}';
}
