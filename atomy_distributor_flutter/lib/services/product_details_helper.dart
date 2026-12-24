import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;

class ProductDetailsHelper {
  static Map<String, dynamic>? _officialCache;

  static const Map<String, String> _parentMap = {
    'D00354': 'D00351',
    'D00301': 'D00351',
    'D00311': 'D00351',
    'D00321': 'D00351',
    'D00331': 'D00351',
    'D00553': 'D00351',
    'D00282': 'D00281',
    'D00271': 'D00281',
    'D00286': 'D00281',
    'D00266': 'D00281',
    'D00190': 'D00003',
    'D00192': 'D00003',
    'D00196': 'D00003',
    'D00198': 'D00003',
    'D00755': 'D00757',
    'D00756': 'D00757',
    'D07115': 'D00207',
    'D00104': 'D00101',
    'D00102': 'D00101',
    'D00105': 'D00101',
    'D00106': 'D00101',
    'D00107': 'D00101',
    'D00108': 'D00101',
    'D00109': 'D00101',
    'D90501': 'D00501',
    'D00521': 'D00501',
    'D00520': 'D00501',
    'D00511': 'D00510',
    'D00692': 'D00693',
    'D00602': 'D00601',
    'D00603': 'D00601',
    'D00802': 'D00810',
    'D00803': 'D00830',
    'D00901': 'D00975',
    'D00921': 'D00975',
    'D00930': 'D00975',
    'D00940': 'D00975',
    'D00980': 'D00975',
    'D00902': 'D00975',
    'D00915': 'D00975',
    'D00985': 'D00975',
    'D00990': 'D00975',
  };

  static const Map<String, String> _genericNameMap = {
    'D00693': 'Scalp Care Hair Set (2 Pcs)',
    'D00691': 'Hair Care Shampoo',
    'D00681': 'Hair Essential Oil',
    'D00661': 'Hair Care Conditioner',
    'D00631': 'Herbal Body Cleanser',
    'D00620': 'Hair Scalp Tonic',
    'D00611': 'Hair Care Treatment',
    'D00601': 'Hair Care Shampoo',
    'D00602': 'Hair Care Treatment',
    'D00603': 'Herbal Body Cleanser',
    'D00650': 'Body Moisturizing Lotion',
    'D00501': 'Oral Care Toothpaste (Propolis)',
    'D00510': 'Oral Care Toothbrush',
    'D00860': 'Antibacterial Liquid Hand Soap',
    'D00207': 'Cosmetic Skincare Kit (6-Piece Set)',
    'D00217': 'Skin Care Toner',
    'D00227': 'Skin Care Intensive Ampoule',
    'D00237': 'Skin Care Serum',
    'D00247': 'Skin Care Lotion / Emulsion',
    'D00257': 'Eye Care Cream',
    'D00267': 'Skin Nourishing Cream',
    'D01513': 'Facial Night Mask Pack',
    'D01526': 'Skin Tone Brightening Corrector',
    'D00003': 'Cosmetic Skincare Kit (5-Piece Set)',
    'D00351': 'Facial Cleansing Kit (4-Piece Set)',
    'D00354': 'Facial Foam Cleanser',
    'D00757': 'Hydrating Skincare Kit (2-Piece Set)',
    'D00281': 'Sunscreen Cream (SPF50+ PA+++)',
    'D00282': 'Sunscreen Cream (SPF50+ PA+++)',
    'D00396': 'Compact Face Powder',
    'D01440': 'EyeLiner',
    'D04704': 'Concealer',
    'D00101': 'Health Supplement (Botanical-Mix Extract)',
    'D00104': 'Health Supplement (Botanical-Mix Extract)',
    'D00102': 'Health Supplement (Botanical-Mix Extract)',
    'D00105': 'Health Supplement (Botanical-Mix Extract)',
    'D00106': 'Health Supplement (Botanical-Mix Extract)',
    'D00107': 'Health Supplement (Botanical-Mix Extract)',
    'D00108': 'Health Supplement (Botanical-Mix Extract)',
    'D00109': 'Health Supplement (Botanical-Mix Extract)',
    'D00111': 'Health Supplement (Omega-3 Softgels)',
    'D00160': 'Health Supplement (Probiotics Powder Mix)',
  };

  static Future<Map<String, dynamic>> _loadOfficialMap() async {
    if (_officialCache != null) return _officialCache!;
    try {
      final raw = await rootBundle.loadString('assets/officialProductDetails.json');
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) {
        _officialCache = decoded;
        return decoded;
      }
    } catch (_) {}
    _officialCache = {};
    return _officialCache!;
  }

  static String _inferGenericName(String id, String name, String cat) {
    final mapped = _genericNameMap[id.toUpperCase().trim()];
    if (mapped != null) return mapped;
    final n = name.toLowerCase();
    final c = cat.toLowerCase();
    if (n.contains('toothbrush')) return 'Oral Care Toothbrush';
    if (n.contains('toothpaste') || n.contains('oral care')) return 'Oral Care Toothpaste (Propolis)';
    if (n.contains('scalpcare') && n.contains('set')) return 'Scalp Care Hair Set (2 Pcs)';
    if (n.contains('scalpcare') || n.contains('shampoo') || n.contains('vital hair')) return 'Hair Care Shampoo / Scalp Care';
    if (n.contains('conditioner')) return 'Hair Care Conditioner';
    if (n.contains('hair tonic')) return 'Hair Scalp Tonic';
    if (n.contains('hair treatment')) return 'Hair Care Treatment';
    if (n.contains('hair essential oil') || n.contains('hair oil')) return 'Hair Essential Oil';
    if (n.contains('body scrub')) return 'Exfoliating Body Scrub';
    if (n.contains('body cleanser') || n.contains('body wash')) return 'Herbal Body Cleanser';
    if (n.contains('body lotion') || n.contains('body care')) return 'Body Moisturizing Lotion';
    if (n.contains('hand soap')) return 'Antibacterial Liquid Hand Soap';
    if (n.contains('lip glow') || n.contains('lip treatment')) return 'Moisturizing Lip Care';
    if (n.contains('cleansing oil')) return 'Deep Pure Cleansing Oil';
    if (n.contains('daily expert mask') || n.contains('mask')) return 'Facial Sheet Mask';
    if (n.contains('mascara')) return 'Waterproof Eye Mascara';
    if (n.contains('brow pencil')) return 'Eyebrow Pencil';
    if (n.contains('sun stick')) return 'UV Protection Sun Stick (SPF50+ PA++++)';
    if (n.contains('healthy glow')) return 'Illuminating Makeup Base (SPF30 PA++)';
    if (n.contains('homme')) return "Men's All-In-One Skincare";
    if (n.contains('synergy ampoule')) return '4-Week Intensive Ampoule Program';
    if (n.contains('hydra balm')) return 'Absolute Hydra Moisture Balm';
    if (n.contains('travel kit')) return 'Travel Skincare & Cleansing Kit (6 Pcs)';
    if (n.contains('stainless scrubber')) return 'Stainless Steel Kitchen Scrubber (2 Pcs)';
    if (n.contains('scratch free scrubber') || n.contains('scrubber')) return 'Scratch-Free Kitchen Scrubber';
    if (n.contains('t-shirt')) return 'Official Atomy Branded Cotton T-Shirt';
    if (n.contains('shopping bag')) return 'Eco-Friendly Non-Woven Carry Bag';
    if (n.contains('life scenario') || n.contains('pamphlet') || n.contains('atomy dna')) {
      return 'Official Atomy Business Literature';
    }
    if (n.contains('spirulina')) return 'Health Supplement (Spirulina Capsules)';
    if (n.contains('shilajit')) return 'Health Supplement (Shilajit Extract Capsules)';
    if (n.contains('omega')) return 'Health Supplement (Omega-3 Softgels)';
    if (n.contains('noni')) return 'Health Drink (Fermented Noni Extract)';
    if (n.contains('pomegranate')) return 'Health Fruit Jelly Supplement';
    if (n.contains('moringa')) return 'Health Supplement (Moringa Capsules)';
    if (n.contains('coffee') || n.contains('arabica')) return 'Instant Coffee (100% Arabica)';
    if (n.contains('tea')) return "Packaged Tea (Pu'er Tea Extract)";
    if (n.contains('dish detergent')) return 'Dishwashing Liquid Detergent';
    if (n.contains('fabric detergent')) return 'Liquid Laundry Detergent';
    if (n.contains('softener')) return 'Fabric Softener';
    if (c.contains('beauty')) return 'Cosmetic Skincare Product';
    if (c.contains('health') || c.contains('hemohim')) return 'Health Supplement';
    if (c.contains('food')) return 'Packaged Gourmet Food';
    if (c.contains('personal')) return 'Personal Hygiene / Daily Care';
    if (c.contains('home')) return 'Household Cleaning / Living Essential';
    return 'Consumer Lifestyle Essential';
  }

  static String _stripHtml(String html) {
    return html
        .replaceAll(RegExp(r'<li[^>]*>', caseSensitive: false), '\n• ')
        .replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'<[^>]+>'), ' ')
        .replaceAll('&nbsp;', ' ')
        .replaceAll('&amp;', '&')
        .replaceAll(RegExp(r'[ \t]+'), ' ')
        .replaceAll(RegExp(r'\n\s+'), '\n')
        .trim();
  }

  static String? _extractHtmlSection(String html, List<String> headers) {
    final joined = headers.map(RegExp.escape).join('|');
    final match = RegExp(
      '<th[^>]*>(?:$joined)</th>\\s*<td[^>]*>([\\s\\S]*?)</td>',
      caseSensitive: false,
    ).firstMatch(html);
    if (match == null) return null;
    final text = _stripHtml(match.group(1) ?? '');
    return text.isEmpty ? null : text;
  }

  static String _normalizeBrochureUrl(String raw) {
    final s = raw.trim();
    if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('assets/')) {
      return s;
    }
    if (s.startsWith('/images/brochures/')) {
      return 'assets/brochures/${s.substring('/images/brochures/'.length)}';
    }
    return '';
  }

  static List<String> _extractImgUrlsFromHtml(String html) {
    final matches = RegExp(r'''<img[^>]+src=["'](https?://[^"']+)["']''', caseSensitive: false)
        .allMatches(html);
    return matches.map((m) => m.group(1)!).toList();
  }

  static Future<Map<String, dynamic>> resolveInfo(Map<String, dynamic> product) async {
    final officialMap = await _loadOfficialMap();
    final rawId = '${product['id'] ?? product['sku'] ?? ''}'.trim();
    final cleanId = rawId.toUpperCase();
    final name = '${product['name'] ?? ''}'.trim();
    final cat = '${product['category'] ?? product['categoryName'] ?? product['categoryId'] ?? ''}'.trim();

    String targetId = cleanId;
    if (!officialMap.containsKey(targetId) && _parentMap.containsKey(targetId)) {
      targetId = _parentMap[targetId]!;
    }
    if (!officialMap.containsKey(targetId) && officialMap.containsKey(rawId)) {
      targetId = rawId;
    }
    if (!officialMap.containsKey(targetId) && name.isNotEmpty) {
      final pLower = name.toLowerCase();
      for (final entry in officialMap.entries) {
        final dName = '${(entry.value as Map?)?['name'] ?? ''}'.toLowerCase().trim();
        if (dName.isNotEmpty && (pLower.contains(dName) || dName.contains(pLower))) {
          targetId = entry.key;
          break;
        }
      }
    }
    if (!officialMap.containsKey(targetId) && name.isNotEmpty) {
      final pLower = name.toLowerCase();
      if (pLower.contains('evening care')) {
        targetId = 'D00351';
      } else if (pLower.contains('hydra brightening')) {
        targetId = 'D00757';
      } else if (pLower.contains('the fame')) {
        targetId = 'D00003';
      } else if (pLower.contains('sunscreen')) {
        targetId = 'D00281';
      } else if (pLower.contains('hemohim')) {
        targetId = 'D00101';
      }
    }

    final official = officialMap[targetId] is Map<String, dynamic>
        ? officialMap[targetId] as Map<String, dynamic>
        : null;

    final nLower = name.toLowerCase();
    final cLower = cat.toLowerCase();

    String manufacturer;
    if (cLower.contains('health') || nLower.contains('hemohim')) {
      manufacturer =
          'KOLMAR BNH CO., LTD., Sejong-si 22-15, Sandan-gil, Jeonui-myeon, 30003 Sejong-si, Republic of Korea';
    } else if (nLower.contains('toothbrush')) {
      manufacturer =
          'DEOTECH Co., Ltd., 13, Gamasil-gil, Yeongin-myeon, Asan-si, Chungcheongnam-do, Republic of Korea';
    } else if (cLower.contains('beauty') ||
        nLower.contains('skincare') ||
        nLower.contains('sunscreen') ||
        nLower.contains('cream') ||
        cLower.contains('personal')) {
      manufacturer =
          'Kolmar Korea Co., Ltd., 12-11, Deokgogae-gil, Jeonui-myeon, Sejong-si, Republic of Korea';
    } else {
      manufacturer = 'Kolmar Korea Co., Ltd. / Atomy Co., Ltd., Republic of Korea';
    }

    final html = '${official?['goodsDescHtml'] ?? product['description'] ?? ''}';
    final backendDescText =
        '${product['description'] ?? ''}'.trim().isNotEmpty && !'${product['description']}'.contains('<')
            ? '${product['description']}'.trim()
            : _stripHtml('${product['description'] ?? ''}');
    final directions = '${official?['directions'] ?? ''}'.trim().isNotEmpty
        ? '${official!['directions']}'.trim()
        : _extractHtmlSection(html, ['How to use', 'Directions', 'Instructions', 'Usage']);
    final ingredients = '${official?['ingredients'] ?? ''}'.trim().isNotEmpty
        ? '${official!['ingredients']}'.trim()
        : _extractHtmlSection(
            html,
            ['Ingredients', 'Key Ingredients', 'Full Ingredients', 'Ingredients List'],
          );
    final precautionsRaw = '${official?['precautions'] ?? ''}'.trim();
    final volumeDesc = '${official?['volumeDesc'] ?? ''}'.trim();
    final weight = official?['weight'];

    // Category-specific & product-specific fallbacks matching customer productDetailsData.js
    String productType = 'Consumer Lifestyle & Wellness Essential';
    String storage = 'Store in a cool, dry place away from direct sunlight.';
    String expiration = '24 months from date of manufacturing';
    String licenseLabel = 'Registration / License';
    String licenseValue = 'FSSAI / CDSCO Compliant';
    String fallbackVolume = 'Standard Factory Sealed Retail Pack';
    String? fallbackDirections;
    String cautions = precautionsRaw;

    if (cleanId == 'D00101' || nLower.contains('hemohim')) {
      productType = 'Health Supplement (Botanical-Mix Liquid Packets)';
      fallbackVolume = '1,200 ml (20 ml × 60 Liquid Packets)';
      fallbackDirections = 'Take 1 packet (20 ml) twice daily after meals.';
      storage =
          'Store in a cool, dry place away from direct sunlight. Consume immediately after opening.';
      expiration = '24 months from date of manufacturing';
      licenseLabel = 'FSSAI Lic. No.';
      licenseValue = '10019011006760';
      if (cautions.isEmpty) {
        cautions =
            '• Not to exceed the stated recommended daily usage.\n'
            '• Consult medical care practitioner for consumption beyond 4 months.\n'
            '• This product is not intended to diagnose, treat, cure or prevent any disease.\n'
            '• Not to be used by pregnant, nursing or lactating women, infants, children, adolescents or elderly unless medically advised.\n'
            '• Keep out of reach of children.';
      }
    } else if (cLower.contains('health') ||
        nLower.contains('spirulina') ||
        nLower.contains('shilajit') ||
        nLower.contains('moringa') ||
        nLower.contains('omega') ||
        nLower.contains('thistle') ||
        nLower.contains('calcium') ||
        nLower.contains('finezyme') ||
        nLower.contains('noni')) {
      productType = 'Nutraceutical / Dietary Health Supplement';
      storage =
          'Store in a cool, dry place away from direct sunlight, moisture, and high temperature (below 25°C). Keep bottle tightly closed.';
      expiration = '24 months from date of manufacturing';
      licenseLabel = 'FSSAI Lic. No.';
      licenseValue = '10019011006760';
      fallbackDirections = nLower.contains('spirulina')
          ? 'Take 1-2 capsules daily with plenty of water.'
          : nLower.contains('omega')
              ? 'Take 2 softgels daily after meals with water.'
              : nLower.contains('shilajit')
                  ? 'Take 1 capsule daily with lukewarm water or milk.'
                  : nLower.contains('finezyme')
                      ? 'Take 1 packet daily directly or mixed with water.'
                      : 'Take 1 serving daily with water as recommended.';
      if (cautions.isEmpty) {
        cautions =
            '• Not to exceed the stated recommended daily usage.\n'
            '• Health supplement is not a substitute for a varied diet.\n'
            '• Pregnant or lactating women, children, and people on medication should consult a doctor before use.\n'
            '• Keep out of reach of children.';
      }
    } else if (cLower.contains('beauty') ||
        nLower.contains('skincare') ||
        nLower.contains('sunscreen') ||
        nLower.contains('sun stick') ||
        nLower.contains('healthy glow') ||
        nLower.contains('evening care') ||
        nLower.contains('the fame') ||
        nLower.contains('cream') ||
        nLower.contains('cleanser') ||
        nLower.contains('cleansing') ||
        nLower.contains('mask') ||
        nLower.contains('mascara') ||
        nLower.contains('brow') ||
        nLower.contains('homme') ||
        nLower.contains('ampoule') ||
        nLower.contains('hydra')) {
      productType = 'Cosmetics / High-Performance Skincare';
      storage =
          'Store in a cool, dry place away from direct sunlight and extreme temperatures (10°C~30°C).';
      expiration = '30 months from date of manufacturing (12 months after opening)';
      licenseLabel = 'CDSCO Reg. No.';
      licenseValue = 'COS-002148';
      if (nLower.contains('mask')) {
        fallbackDirections =
            'After cleansing and toning, apply sheet mask evenly over face for 10–20 minutes, then gently pat remaining essence.';
      } else if (nLower.contains('sun stick')) {
        fallbackDirections =
            'Apply evenly to face and exposed skin areas 15 minutes before sun exposure. Reapply every 2–3 hours.';
      } else if (nLower.contains('cleansing oil')) {
        fallbackDirections =
            'Pump onto dry hands, massage gently over dry face to dissolve makeup, emulsify with lukewarm water, and rinse thoroughly.';
      } else if (nLower.contains('homme')) {
        fallbackDirections =
            'After cleansing or shaving, dispense an appropriate amount and apply evenly across face and neck.';
      }
      if (cautions.isEmpty) {
        cautions =
            '• For external cosmetic use only.\n'
            '• Discontinue use if redness, swelling, itching, or irritation develops.\n'
            '• Avoid direct contact with eyes; rinse immediately if contact occurs.\n'
            '• Keep cap tightly closed and out of reach of children.';
      }
    } else if (cLower.contains('home') ||
        nLower.contains('detergent') ||
        nLower.contains('scrubber') ||
        nLower.contains('softener')) {
      productType = 'Household Cleaning & Living Essential';
      storage = 'Store in a dry, well-ventilated place away from direct sunlight.';
      expiration = nLower.contains('scrubber') ? 'Non-perishable / Long-life utility' : '36 months from date of manufacturing';
      licenseLabel = 'Quality Standard';
      licenseValue = 'Atomy Global Home & Living Standard';
      if (nLower.contains('fabric detergent')) {
        fallbackVolume = '1 kg Box (Concentrated Powder)';
        fallbackDirections = 'Use 1–2 scoops per standard wash load depending on soil level.';
      } else if (nLower.contains('scrubber')) {
        fallbackVolume = nLower.contains('2n') ? '2 Units per Pack' : '4 Units per Pack';
        fallbackDirections = 'Wet scrubber with dish detergent and gently clean utensils. Rinse after use.';
      }
      if (cautions.isEmpty) {
        cautions =
            '• Keep out of reach of children.\n'
            '• Avoid contact with eyes; rinse thoroughly with water if contact occurs.';
      }
    } else if (cLower.contains('others') ||
        nLower.contains('t-shirt') ||
        nLower.contains('shopping bag') ||
        nLower.contains('life scenario') ||
        nLower.contains('pamphlet') ||
        nLower.contains('atomy dna')) {
      productType = 'Official Atomy Partner Merchandise & Literature';
      storage = 'Store in a clean, dry place away from moisture.';
      expiration = 'Not Applicable';
      licenseLabel = 'Publisher / Supplier';
      licenseValue = 'Atomy Enterprise India Pvt. Ltd.';
      if (cautions.isEmpty) {
        cautions = '• Official Atomy India partner support & branding material.';
      }
    } else if (cLower.contains('food') ||
        nLower.contains('cafe') ||
        nLower.contains('seaweed') ||
        nLower.contains('ramen') ||
        nLower.contains('tea') ||
        nLower.contains('pomegranate')) {
      productType = 'Packaged Gourmet Food & Beverage';
      storage =
          'Store in a cool, dry place away from moisture and direct sunlight. Keep sealed once opened.';
      expiration = '12 to 18 months from date of manufacturing';
      licenseLabel = 'FSSAI Lic. No.';
      licenseValue = '10019011006760';
      if (cautions.isEmpty) {
        cautions =
            '• Store away from direct sunlight, high temperature, and humidity.\n'
            '• Consume promptly after opening or keep sealed in an airtight container.\n'
            '• Check ingredients list if you have known food allergies.';
      }
    } else if (cLower.contains('personal') ||
        nLower.contains('tooth') ||
        nLower.contains('oral') ||
        nLower.contains('shampoo') ||
        nLower.contains('scalp') ||
        nLower.contains('vital hair') ||
        nLower.contains('body') ||
        nLower.contains('hand soap') ||
        nLower.contains('lip ')) {
      productType = 'Personal Hygiene / Natural Daily Care';
      storage = 'Store at room temperature. Avoid direct exposure to sunlight.';
      expiration = (nLower.contains('shampoo') || nLower.contains('scalp') || nLower.contains('hair'))
          ? '24 months from date of manufacturing'
          : '36 months from date of manufacturing';
      licenseLabel = 'CDSCO Reg. No.';
      licenseValue = 'COS-002148';
      if (nLower.contains('shampoo') || nLower.contains('scalp') || nLower.contains('hair')) {
        fallbackDirections =
            'After shampooing, massage gently into scalp and hair, then rinse thoroughly with water.';
      } else if (nLower.contains('scrub')) {
        fallbackDirections =
            'Apply onto damp skin during shower, massage gently in circular motions, and rinse with warm water.';
      } else if (nLower.contains('hand soap')) {
        fallbackDirections =
            'Pump a small amount onto wet hands, lather thoroughly for 20 seconds, and rinse clean.';
      } else if (nLower.contains('lip')) {
        fallbackDirections = 'Apply evenly onto dry lips whenever moisture is needed.';
      }
      if (cautions.isEmpty) {
        cautions =
            '• For external use only.\n'
            '• Avoid getting in eyes; rinse immediately with water if contact occurs.\n'
            '• Keep out of reach of children.';
      }
    }

    final finalDirections =
        (directions != null && directions.isNotEmpty) ? directions : fallbackDirections;
    final finalVolume = volumeDesc.isNotEmpty ? volumeDesc : fallbackVolume;

    final rows = <Map<String, String>>[
      {'label': 'Generic Name', 'value': _inferGenericName(cleanId, name, cat)},
      {'label': 'Product Type', 'value': productType},
      if (backendDescText.isNotEmpty)
        {'label': 'Product Overview', 'value': backendDescText},
      {'label': 'Net Volume / Size', 'value': finalVolume},
      if (weight != null && '$weight'.isNotEmpty)
        {'label': 'Gross Weight', 'value': '$weight kg'},
      if (finalDirections != null && finalDirections.isNotEmpty)
        {'label': 'Directions / Usage', 'value': finalDirections},
      if (ingredients != null && ingredients.isNotEmpty)
        {'label': 'Ingredients', 'value': ingredients},
      {'label': 'Storage', 'value': storage},
      {'label': 'Shelf Life / Expiry', 'value': expiration},
      {'label': licenseLabel, 'value': licenseValue},
      if (cautions.isNotEmpty)
        {'label': 'Precautions', 'value': cautions},
      {'label': 'Country of Origin', 'value': 'Republic of Korea'},
      {'label': 'Manufacturer', 'value': manufacturer},
      {
        'label': 'Brand & Exported By',
        'value':
            'Atomy Co., Ltd., 2148-21, Baekjemunhwa-ro, Gongju-si, Chungcheongnam-do, Republic of Korea',
      },
      {
        'label': 'Imported & Marketed By',
        'value':
            'Atomy Enterprise India Pvt. Ltd., L-19, LGF, Kalkaji, New Delhi - 110019, India',
      },
      {
        'label': 'Consumer Care',
        'value':
            'Atomy Enterprise India Pvt. Ltd., 801-802, 8th Floor, Magnum Tower-2, Sector-58, Gurugram 122011, Haryana | Email: atomy_in@atomypark.com | Tel: +91-124-695-9000',
      },
    ];

    final backendGallery = (product['galleryImages'] is List)
        ? (product['galleryImages'] as List).map((e) => '$e').where((e) => e.startsWith('http')).toList()
        : <String>[];
    final officialGallery = (official?['galleryImages'] is List)
        ? (official!['galleryImages'] as List).map((e) => '$e').where((e) => e.startsWith('http')).toList()
        : <String>[];
    final gallery = <String>{...backendGallery, ...officialGallery}.toList();

    final backendBrochures = (product['brochureImages'] is List)
        ? (product['brochureImages'] as List)
            .map((e) => _normalizeBrochureUrl('$e'))
            .where((e) => e.isNotEmpty)
            .toList()
        : <String>[];
    final officialBrochures = (official?['brochureImages'] is List)
        ? (official!['brochureImages'] as List)
            .map((e) => _normalizeBrochureUrl('$e'))
            .where((e) => e.isNotEmpty)
            .toList()
        : <String>[];
    final htmlImgs = _extractImgUrlsFromHtml(html);
    final brochures = <String>{...backendBrochures, ...officialBrochures, ...htmlImgs}.toList();

    return {
      'rows': rows,
      'gallery': gallery,
      'brochures': brochures,
    };
  }
}
