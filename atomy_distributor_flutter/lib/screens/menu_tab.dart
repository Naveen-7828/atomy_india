import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/distributor_api.dart';
import '../theme/app_theme.dart';

class MenuTab extends StatefulWidget {
  final Map<String, dynamic> session;
  final int inventoryCount;
  final int customersCount;
  final int ticketsCount;
  final VoidCallback? onProfileUpdated;
  final VoidCallback onLogout;

  const MenuTab({
    super.key,
    required this.session,
    required this.inventoryCount,
    required this.customersCount,
    required this.ticketsCount,
    this.onProfileUpdated,
    required this.onLogout,
  });

  @override
  State<MenuTab> createState() => _MenuTabState();
}

class _MenuTabState extends State<MenuTab> {
  late TextEditingController _contactCtrl;
  late TextEditingController _phoneCtrl;
  late TextEditingController _addressCtrl;
  late TextEditingController _courierCtrl;
  late TextEditingController _durationCtrl;
  late TextEditingController _slaCtrl;
  late TextEditingController _thresholdCtrl;

  bool _doorstepEnabled = true;
  bool _hubPickupEnabled = true;
  bool _savingProfile = false;
  bool _savingLogistics = false;

  // Leave Delegation & Co-Managers
  List<Map<String, dynamic>> _coManagers = [];
  Map<String, dynamic>? _primaryManager;
  String? _selectedDelegateId;
  bool _loadingTeam = false;
  bool _savingLeave = false;

  // Real-Time Strong Audio Alerts (Alert Ring Control)
  bool _orderAlertRing = true;
  bool _supportAlertRing = true;
  bool _continuousChime = true;

  @override
  void initState() {
    super.initState();
    _syncFromSession(widget.session);
    _loadTeam();
    _loadAlertPrefs();
  }

  @override
  void didUpdateWidget(covariant MenuTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.session != widget.session) {
      _syncFromSession(widget.session);
    }
  }

  void _syncFromSession(Map<String, dynamic> s) {
    _contactCtrl = TextEditingController(text: '${s['contactPerson'] ?? s['ownerName'] ?? ''}');
    _phoneCtrl = TextEditingController(text: '${s['phone'] ?? s['mobile'] ?? ''}');
    _addressCtrl = TextEditingController(text: '${s['hubAddress'] ?? s['address'] ?? ''}');
    _courierCtrl = TextEditingController(text: '${s['defaultCourierPartner'] ?? 'Blue Dart Express'}');
    _durationCtrl = TextEditingController(text: '${s['deliveryDuration'] ?? '1 – 2 Days'}');
    _slaCtrl = TextEditingController(text: '${s['dispatchSla'] ?? 'Within 24-48 Hours'}');
    _thresholdCtrl = TextEditingController(text: '${s['lowStockThreshold'] ?? 10}');
    _doorstepEnabled = s['doorstepDeliveryEnabled'] != false;
    _hubPickupEnabled = s['hubPickupEnabled'] != false;
  }

  @override
  void dispose() {
    _contactCtrl.dispose();
    _phoneCtrl.dispose();
    _addressCtrl.dispose();
    _courierCtrl.dispose();
    _durationCtrl.dispose();
    _slaCtrl.dispose();
    _thresholdCtrl.dispose();
    super.dispose();
  }

  String get _distId => '${widget.session['distributorId'] ?? widget.session['id'] ?? ''}';

  Future<void> _loadTeam() async {
    if (_distId.isEmpty) return;
    setState(() => _loadingTeam = true);
    try {
      final res = await DistributorApi.fetchHubTeam(_distId);
      if (!mounted) return;
      final subs = res['coManagers'] is List
          ? (res['coManagers'] as List).whereType<Map<String, dynamic>>().toList()
          : <Map<String, dynamic>>[];
      setState(() {
        _primaryManager = res['primaryManager'] is Map<String, dynamic>
            ? res['primaryManager'] as Map<String, dynamic>
            : null;
        _coManagers = subs;
        if (_selectedDelegateId == null && subs.isNotEmpty) {
          _selectedDelegateId = '${subs.first['distributorId'] ?? ''}';
        }
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loadingTeam = false);
    }
  }

  Future<void> _loadAlertPrefs() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      _orderAlertRing = prefs.getBool('atomy_alert_order_ring') ?? true;
      _supportAlertRing = prefs.getBool('atomy_alert_support_ring') ?? true;
      _continuousChime = prefs.getBool('atomy_alert_continuous_chime') ?? true;
    });
  }

  Future<void> _saveAlertPref(String key, bool val) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(key, val);
  }

  Future<void> _toggleLeaveStatus(bool goOnLeave) async {
    if (_savingLeave || _distId.isEmpty) return;
    Map<String, dynamic>? delegate;
    if (goOnLeave) {
      if (_selectedDelegateId == null || _selectedDelegateId!.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Please select a Co-Manager / Standby Delegate first.')),
        );
        return;
      }
      for (final m in _coManagers) {
        if ('${m['distributorId'] ?? ''}' == _selectedDelegateId) {
          delegate = m;
          break;
        }
      }
    }
    setState(() => _savingLeave = true);
    try {
      await DistributorApi.updateHubLeaveStatus(_distId, {
        'onLeave': goOnLeave,
        'delegatedToId': goOnLeave ? _selectedDelegateId : null,
        'delegatedToName': goOnLeave ? '${delegate?['contactPerson'] ?? delegate?['email'] ?? 'Co-Manager'}' : null,
      });
      widget.onProfileUpdated?.call();
      await _loadTeam();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              goOnLeave
                  ? 'Hub delegated to ${delegate?['contactPerson'] ?? 'Co-Manager'}'
                  : 'Resumed Active Duty!',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    } finally {
      if (mounted) setState(() => _savingLeave = false);
    }
  }

  Future<void> _saveProfile() async {
    if (_savingProfile || _distId.isEmpty) return;
    setState(() => _savingProfile = true);
    try {
      await DistributorApi.updateDistributorSettings(_distId, {
        'contactPerson': _contactCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
        'hubAddress': _addressCtrl.text.trim(),
      });
      widget.onProfileUpdated?.call();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Hub profile updated successfully!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    } finally {
      if (mounted) setState(() => _savingProfile = false);
    }
  }

  Future<void> _saveLogistics() async {
    if (_savingLogistics || _distId.isEmpty) return;
    setState(() => _savingLogistics = true);
    try {
      await DistributorApi.updateDistributorSettings(_distId, {
        'defaultCourierPartner': _courierCtrl.text.trim().isEmpty ? 'Blue Dart Express' : _courierCtrl.text.trim(),
        'deliveryDuration': _durationCtrl.text.trim().isEmpty ? '1 – 2 Days' : _durationCtrl.text.trim(),
        'dispatchSla': _slaCtrl.text.trim().isEmpty ? 'Within 24-48 Hours' : _slaCtrl.text.trim(),
        'lowStockThreshold': int.tryParse(_thresholdCtrl.text.trim()) ?? 10,
        'doorstepDeliveryEnabled': _doorstepEnabled,
        'hubPickupEnabled': _hubPickupEnabled,
      });
      widget.onProfileUpdated?.call();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Regional logistics settings saved!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
        );
      }
    } finally {
      if (mounted) setState(() => _savingLogistics = false);
    }
  }

  Future<void> _showInviteSubstituteSheet() async {
    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    var submitting = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            18,
            18,
            18,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Expanded(
                      child: Text(
                        'Invite Your Substitute',
                        style: TextStyle(
                          fontSize: 16.5,
                          fontWeight: FontWeight.w800,
                          color: AppColors.textDark,
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close, color: AppColors.textMuted),
                    ),
                  ],
                ),
                const Text(
                  'Request Super Admin permission to onboard a Substitute / Co-Manager for your hub.',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: nameCtrl,
                  decoration: InputDecoration(
                    labelText: 'Substitute Full Name',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: InputDecoration(
                    labelText: 'Substitute Email Address',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: InputDecoration(
                    labelText: 'Mobile Number',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: passCtrl,
                  decoration: InputDecoration(
                    labelText: 'Login Password (default: Admin@123)',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: submitting
                        ? null
                        : () async {
                            if (nameCtrl.text.trim().isEmpty ||
                                emailCtrl.text.trim().isEmpty ||
                                phoneCtrl.text.trim().isEmpty) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Please enter Name, Email, and Mobile Number.'),
                                ),
                              );
                              return;
                            }
                            var popped = false;
                            setModalState(() => submitting = true);
                            try {
                              await DistributorApi.inviteHubSubstitute(_distId, {
                                'contactPerson': nameCtrl.text.trim(),
                                'email': emailCtrl.text.trim(),
                                'phone': phoneCtrl.text.trim(),
                                'password': passCtrl.text.trim().isNotEmpty
                                    ? passCtrl.text.trim()
                                    : 'Admin@123',
                              });
                              FocusManager.instance.primaryFocus?.unfocus();
                              if (ctx.mounted) {
                                popped = true;
                                Navigator.of(ctx).pop();
                              }
                              await _loadTeam();
                              if (mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    backgroundColor: Color(0xFF059669),
                                    content: Text('Substitute invite sent for Super Admin approval!'),
                                  ),
                                );
                              }
                            } catch (e) {
                              if (mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
                                );
                              }
                            } finally {
                              if (!popped && ctx.mounted) {
                                setModalState(() => submitting = false);
                              }
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    child: Text(
                      submitting ? 'Submitting...' : 'Send for Super Admin Approval',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      nameCtrl.dispose();
      emailCtrl.dispose();
      phoneCtrl.dispose();
      passCtrl.dispose();
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    final hubName = '${s['businessName'] ?? s['contactPerson'] ?? 'Regional Hub'}';
    final email = '${s['email'] ?? ''}';
    final pin = '${s['primaryPincode'] ?? s['pincode'] ?? ''}';
    final assignedPins = s['assignedPincodes'] is List
        ? (s['assignedPincodes'] as List).join(', ')
        : pin;
    final onLeave = s['onLeave'] == true;
    final role = '${s['distributorRole'] ?? 'PRIMARY'}'.toUpperCase();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
      children: [
        // 1. Hub Identity Banner Card (matching website Hub Settings header)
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
                radius: 28,
                backgroundColor: AppColors.primary,
                child: Text(
                  hubName.isNotEmpty ? hubName[0].toUpperCase() : 'D',
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 22),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            hubName,
                            style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: onLeave ? const Color(0xFFFEF3C7) : const Color(0xFFECFDF5),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            onLeave ? 'ON LEAVE' : 'ACTIVE DUTY',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: onLeave ? const Color(0xFFB45309) : const Color(0xFF047857),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    if (email.isNotEmpty)
                      Text(email, style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted)),
                    const SizedBox(height: 4),
                    Text(
                      'ID: $_distId • PIN: $pin ($role)',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.primary),
                    ),
                    if (assignedPins.isNotEmpty)
                      Text(
                        'Territory PINs: $assignedPins',
                        style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Hub Quick Stats Strip
        Row(
          children: [
            Expanded(child: _MiniStatCard(label: 'Inventory SKUs', value: '${widget.inventoryCount}')),
            const SizedBox(width: 8),
            Expanded(child: _MiniStatCard(label: 'Customers', value: '${widget.customersCount}')),
            const SizedBox(width: 8),
            Expanded(child: _MiniStatCard(label: 'Tickets', value: '${widget.ticketsCount}')),
          ],
        ),
        const SizedBox(height: 14),

        // 3. Hub Profile & Contact Information (matching website DistributorSettingsPage)
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.store_mall_directory_outlined, color: AppColors.primary, size: 19),
                  SizedBox(width: 8),
                  Text(
                    'Hub Profile & Contact Info',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.textDark),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _FieldLabel('Contact Person'),
              TextField(
                controller: _contactCtrl,
                decoration: _inputDec('Enter contact person name'),
              ),
              const SizedBox(height: 10),
              _FieldLabel('Phone Number'),
              TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: _inputDec('Enter 10-digit mobile number'),
              ),
              const SizedBox(height: 10),
              _FieldLabel('Hub Address'),
              TextField(
                controller: _addressCtrl,
                maxLines: 2,
                decoration: _inputDec('Enter full regional hub address'),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                height: 44,
                child: ElevatedButton.icon(
                  onPressed: _savingProfile ? null : _saveProfile,
                  icon: const Icon(Icons.save_outlined, size: 18),
                  label: Text(_savingProfile ? 'Saving...' : 'Save Hub Profile'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 4. Regional Logistics & Delivery Settings (matching website DistributorSettingsPage)
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.local_shipping_outlined, color: AppColors.primary, size: 19),
                  SizedBox(width: 8),
                  Text(
                    'Regional Logistics & Delivery',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.textDark),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _FieldLabel('Default Courier Partner'),
              TextField(
                controller: _courierCtrl,
                decoration: _inputDec('e.g. Blue Dart Express'),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _FieldLabel('Delivery Duration'),
                        TextField(
                          controller: _durationCtrl,
                          decoration: _inputDec('1 – 2 Days'),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _FieldLabel('Low Stock Alert'),
                        TextField(
                          controller: _thresholdCtrl,
                          keyboardType: TextInputType.number,
                          decoration: _inputDec('10'),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              _FieldLabel('Dispatch SLA'),
              TextField(
                controller: _slaCtrl,
                decoration: _inputDec('Within 24-48 Hours'),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Doorstep Delivery Enabled', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                value: _doorstepEnabled,
                onChanged: (v) => setState(() => _doorstepEnabled = v),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Hub Pickup Enabled', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                value: _hubPickupEnabled,
                onChanged: (v) => setState(() => _hubPickupEnabled = v),
              ),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                height: 44,
                child: ElevatedButton.icon(
                  onPressed: _savingLogistics ? null : _saveLogistics,
                  icon: const Icon(Icons.check_circle_outline, size: 18),
                  label: Text(_savingLogistics ? 'Saving...' : 'Save Logistics Settings'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 5. Real-Time Strong Audio Alerts (Alert Ring Control)
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.notifications_active_outlined, color: AppColors.primary, size: 19),
                  SizedBox(width: 8),
                  Text(
                    'Real-Time Strong Audio Alerts',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.textDark),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              const Text(
                'Control ring chimes when new customer orders or support tickets arrive.',
                style: TextStyle(fontSize: 12, color: AppColors.textMuted),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('New Order Alert Ring', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                value: _orderAlertRing,
                onChanged: (v) {
                  setState(() => _orderAlertRing = v);
                  _saveAlertPref('atomy_alert_order_ring', v);
                },
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Support Ticket Alert Ring', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                value: _supportAlertRing,
                onChanged: (v) {
                  setState(() => _supportAlertRing = v);
                  _saveAlertPref('atomy_alert_support_ring', v);
                },
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Continuous Alert Chime', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                value: _continuousChime,
                onChanged: (v) {
                  setState(() => _continuousChime = v);
                  _saveAlertPref('atomy_alert_continuous_chime', v);
                },
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 6. Operational Status & Leave Delegation
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: onLeave ? const Color(0xFFF59E0B) : const Color(0xFF10B981),
              width: 1.5,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Row(
                      children: [
                        Icon(Icons.event_available_outlined, color: AppColors.primary, size: 19),
                        SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Operational Status & Leave Delegation',
                            style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: onLeave ? const Color(0xFFFEF3C7) : const Color(0xFFECFDF5),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      onLeave ? 'ON LEAVE' : 'ACTIVE DUTY',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: onLeave ? const Color(0xFFB45309) : const Color(0xFF047857),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                onLeave
                    ? 'Hub operations are delegated to ${s['delegatedToName'] ?? 'Co-Manager'}.'
                    : 'Primary manager is on active duty. Dispatches and pickups are running normally under SLA.',
                style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
              ),
              if (role != 'SUB_DISTRIBUTOR') ...[
                const SizedBox(height: 12),
                if (!onLeave) ...[
                  const _FieldLabel('Designated Co-Manager / Standby Delegate'),
                  DropdownButtonFormField<String>(
                    initialValue: _coManagers.any((m) => '${m['distributorId'] ?? ''}' == _selectedDelegateId)
                        ? _selectedDelegateId
                        : null,
                    hint: Text(_loadingTeam ? 'Loading Co-Managers...' : 'Select Co-Manager / Standby Delegate'),
                    decoration: _inputDec('Select Co-Manager'),
                    items: _coManagers
                        .map((m) => DropdownMenuItem<String>(
                              value: '${m['distributorId'] ?? ''}',
                              child: Text('${m['contactPerson'] ?? m['email'] ?? 'Co-Manager'} (${m['distributorId'] ?? ''})'),
                            ))
                        .toList(),
                    onChanged: (val) => setState(() => _selectedDelegateId = val),
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    height: 44,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFD97706),
                        foregroundColor: Colors.white,
                      ),
                      onPressed: _savingLeave ? null : () => _toggleLeaveStatus(true),
                      icon: const Icon(Icons.event_busy_outlined, size: 18),
                      label: Text(_savingLeave ? 'Updating...' : 'Take Leave & Delegate Hub to Co-Manager'),
                    ),
                  ),
                ] else
                  SizedBox(
                    width: double.infinity,
                    height: 44,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF059669),
                        foregroundColor: Colors.white,
                      ),
                      onPressed: _savingLeave ? null : () => _toggleLeaveStatus(false),
                      icon: const Icon(Icons.check_circle_outline, size: 18),
                      label: Text(_savingLeave ? 'Resuming...' : 'Resume Active Duty'),
                    ),
                  ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 7. Hub Co-Managers (Model 1: Shared Hub)
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.groups_outlined, color: AppColors.primary, size: 19),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Hub Co-Managers (Model 1: Shared Hub)',
                      style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.textDark),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                'Authorized managers sharing physical inventory, customers & orders for PIN $pin:',
                style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
              ),
              const SizedBox(height: 10),
              if (_primaryManager != null)
                _TeamMemberTile(
                  name: '${_primaryManager!['contactPerson'] ?? _primaryManager!['businessName'] ?? hubName}',
                  roleBadge: 'PRIMARY FRANCHISE',
                  subtitle: '${_primaryManager!['email'] ?? ''}',
                  trailing: 'Hub Owner',
                  isPrimary: true,
                ),
              if (_coManagers.isEmpty && !_loadingTeam) ...[
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: Text(
                    'No Substitute / Co-Manager assigned yet. Invite 1 substitute below (requires Super Admin approval before dashboard access).',
                    style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                  ),
                ),
              ] else
                ..._coManagers.map((m) {
                  final st = '${m['status'] ?? ''}'.toUpperCase();
                  final isPending = st == 'PENDING_APPROVAL';
                  final isRejected = st == 'REJECTED';
                  return _TeamMemberTile(
                    name: '${m['contactPerson'] ?? m['businessName'] ?? 'Co-Manager'}',
                    roleBadge: isPending
                        ? 'PENDING APPROVAL'
                        : (isRejected ? 'DECLINED' : 'CO-MANAGER'),
                    subtitle: '${m['email'] ?? ''} • ${m['phone'] ?? ''}',
                    trailing: isPending
                        ? 'Awaiting Admin'
                        : (isRejected ? 'Denied' : 'Shared Stock'),
                    isPrimary: isPending || isRejected,
                  );
                }),
              if (role != 'SUB_DISTRIBUTOR' &&
                  !_loadingTeam &&
                  !_coManagers.any(
                    (m) => '${m['status'] ?? ''}'.toUpperCase() != 'REJECTED',
                  )) ...[
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final url =
                              'https://atomy-india-admin.vercel.app/?subInvite=1&hubId=${Uri.encodeComponent(_distId)}&hubName=${Uri.encodeComponent(hubName)}&pin=${Uri.encodeComponent(pin)}';
                          final msg =
                              'You are invited to join $hubName (PIN: $pin) as Co-Manager / Substitute on Forge India Connect.\nFill out the form to request Super Admin access:\n$url';
                          await launchUrl(
                            Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'),
                            mode: LaunchMode.externalApplication,
                          );
                        },
                        icon: const Icon(Icons.chat_rounded, size: 15, color: Color(0xFF16A34A)),
                        label: const Text('WhatsApp Link', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF16A34A))),
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Color(0xFF86EFAC)),
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final url =
                              'https://atomy-india-admin.vercel.app/?subInvite=1&hubId=${Uri.encodeComponent(_distId)}&hubName=${Uri.encodeComponent(hubName)}&pin=${Uri.encodeComponent(pin)}';
                          final msg =
                              'You are invited to join $hubName (PIN: $pin) as Co-Manager / Substitute on Forge India Connect.\nFill out the form to request Super Admin access:\n$url';
                          await launchUrl(
                            Uri.parse(
                              'mailto:?subject=${Uri.encodeComponent('Co-Manager Invite — $hubName')}&body=${Uri.encodeComponent(msg)}',
                            ),
                          );
                        },
                        icon: const Icon(Icons.email_outlined, size: 15, color: Color(0xFF0284C7)),
                        label: const Text('Email Link', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0284C7))),
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Color(0xFF7DD3FC)),
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    IconButton(
                      tooltip: 'Copy Invite Link',
                      onPressed: () async {
                        final messenger = ScaffoldMessenger.of(context);
                        final url =
                            'https://atomy-india-admin.vercel.app/?subInvite=1&hubId=${Uri.encodeComponent(_distId)}&hubName=${Uri.encodeComponent(hubName)}&pin=${Uri.encodeComponent(pin)}';
                        await Clipboard.setData(ClipboardData(text: url));
                        messenger.showSnackBar(
                          const SnackBar(content: Text('Substitute invite link copied!')),
                        );
                      },
                      icon: const Icon(Icons.copy_rounded, size: 18, color: AppColors.primary),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: _showInviteSubstituteSheet,
                    icon: const Icon(Icons.person_add_alt_1_rounded, size: 17),
                    label: const Text(
                      'Invite Your Substitute',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ),
              ] else if (role != 'SUB_DISTRIBUTOR' && _coManagers.isNotEmpty)
                const Padding(
                  padding: EdgeInsets.only(top: 6),
                  child: Text(
                    'Only 1 Co-Distributor / Substitute is allowed per hub.',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textMuted,
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 18),

        // 8. Sign Out
        SizedBox(
          height: 48,
          child: OutlinedButton.icon(
            onPressed: widget.onLogout,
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

  InputDecoration _inputDec(String hint) => InputDecoration(
        hintText: hint,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
      );
}

class _FieldLabel extends StatelessWidget {
  final String text;
  const _FieldLabel(this.text);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Text(
        text,
        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.textMuted),
      ),
    );
  }
}

class _MiniStatCard extends StatelessWidget {
  final String label;
  final String value;
  const _MiniStatCard({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          Text(value, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.primary)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: AppColors.textMuted)),
        ],
      ),
    );
  }
}

class _TeamMemberTile extends StatelessWidget {
  final String name;
  final String roleBadge;
  final String subtitle;
  final String trailing;
  final bool isPrimary;

  const _TeamMemberTile({
    required this.name,
    required this.roleBadge,
    required this.subtitle,
    required this.trailing,
    required this.isPrimary,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isPrimary ? const Color(0xFFF8FAFC) : const Color(0xFFECFDF5),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isPrimary ? AppColors.border : const Color(0xFFA7F3D0),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        name,
                        style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppColors.textDark),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: isPrimary ? const Color(0xFFEFF6FF) : const Color(0xFFD1FAE5),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        roleBadge,
                        style: TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          color: isPrimary ? AppColors.primary : const Color(0xFF047857),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                Text(subtitle, style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted)),
              ],
            ),
          ),
          Text(
            trailing,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: isPrimary ? AppColors.primary : const Color(0xFF047857),
            ),
          ),
        ],
      ),
    );
  }
}
