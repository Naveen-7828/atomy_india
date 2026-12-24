import 'package:material_ui/material_ui.dart';
import '../theme/app_theme.dart';

class MenuTab extends StatelessWidget {
  final Map<String, dynamic> session;
  final int inventoryCount;
  final int customersCount;
  final int ticketsCount;
  final VoidCallback onLogout;

  const MenuTab({
    super.key,
    required this.session,
    required this.inventoryCount,
    required this.customersCount,
    required this.ticketsCount,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
    final name = '${session['businessName'] ?? session['contactPerson'] ?? 'Regional Hub'}';
    final email = '${session['email'] ?? ''}';
    final id = '${session['distributorId'] ?? session['id'] ?? ''}';
    final pin = '${session['primaryPincode'] ?? session['pincode'] ?? ''}';

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AppColors.border),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 26,
                backgroundColor: AppColors.primary,
                child: Text(
                  name.isNotEmpty ? name[0].toUpperCase() : 'D',
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 20),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    if (email.isNotEmpty)
                      Text(email, style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted)),
                    Text(
                      'ID: $id • PIN: $pin',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.primary),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _MenuTile(
          icon: Icons.inventory_2_outlined,
          title: 'Hub Inventory',
          subtitle: '$inventoryCount active SKUs in stock',
        ),
        _MenuTile(
          icon: Icons.people_outline_rounded,
          title: 'Territory Customers',
          subtitle: '$customersCount registered customers',
        ),
        _MenuTile(
          icon: Icons.support_agent_rounded,
          title: 'Support Tickets',
          subtitle: '$ticketsCount open / recent tickets',
        ),
        const SizedBox(height: 18),
        SizedBox(
          height: 48,
          child: OutlinedButton.icon(
            onPressed: onLogout,
            icon: const Icon(Icons.logout_rounded, color: AppColors.rose),
            label: const Text(
              'Sign Out',
              style: TextStyle(color: AppColors.rose, fontWeight: FontWeight.w700),
            ),
            style: OutlinedButton.styleFrom(
              side: const BorderSide(color: AppColors.roseBorder),
              backgroundColor: AppColors.roseBg,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
        ),
      ],
    );
  }
}

class _MenuTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;

  const _MenuTile({required this.icon, required this.title, required this.subtitle});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: AppColors.primaryLight,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: AppColors.primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                Text(subtitle, style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
